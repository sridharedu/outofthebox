"""Serialized Render Supervisor & Live Dashboard for EP03 Apache Kafka 4.0.0.

Enforces single-process Windows locking on `.ep03_global_render.lock`, runs
`engine/render.py` strictly one chunk at a time (`--workers 1 --segment-seconds 10`),
extracts a 4x4 FFmpeg QA contact sheet after each chunk finishes, and updates
`RENDER_PROGRESS.md` (atomic `.tmp` replace) + `render_status.log` in real time.
"""

from __future__ import annotations

import argparse
import contextlib
import math
import os
import re
import shutil
import subprocess
import sys
import time
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any

EP_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = EP_DIR.parents[1]
ENGINE_DIR = PROJECT_ROOT / "engine"
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

import render as engine_render  # noqa: E402

LOCK_PATH = EP_DIR / ".ep03_global_render.lock"
PROGRESS_MD_PATH = EP_DIR / "RENDER_PROGRESS.md"
STATUS_LOG_PATH = EP_DIR / "render_status.log"
OUTPUT_DIR = EP_DIR / "output"
QA_DIR = OUTPUT_DIR / "qa"
AUDIO_DIR = EP_DIR / "media" / "audio"
AUDIO_ROOT_REL = "episodes/ep01_agentic_shift/audio_lib"

FPS = 30
WIDTH = 1920
HEIGHT = 1080
TOTAL_EPISODE_FRAMES = 56118
DEFAULT_SEGMENT_SECONDS = 10
DEFAULT_PRESET = "medium"

CHUNKS: list[dict[str, Any]] = [
    {"id": "ch01", "json": "episode_kafka_ch01_v4_max.json", "wav": "kafka_ch01.wav", "dur": 59.0,  "frames": 1770, "stickers": "001-005"},
    {"id": "ch02", "json": "episode_kafka_ch02.json",        "wav": "kafka_ch02.wav", "dur": 119.4, "frames": 3582, "stickers": "006-020"},
    {"id": "ch03", "json": "episode_kafka_ch03.json",        "wav": "kafka_ch03.wav", "dur": 131.6, "frames": 3948, "stickers": "021-040"},
    {"id": "ch04", "json": "episode_kafka_ch04.json",        "wav": "kafka_ch04.wav", "dur": 143.6, "frames": 4308, "stickers": "041-060"},
    {"id": "ch05", "json": "episode_kafka_ch05.json",        "wav": "kafka_ch05.wav", "dur": 120.2, "frames": 3606, "stickers": "061-080"},
    {"id": "ch06", "json": "episode_kafka_ch06.json",        "wav": "kafka_ch06.wav", "dur": 116.5, "frames": 3495, "stickers": "081-100"},
    {"id": "ch07", "json": "episode_kafka_ch07.json",        "wav": "kafka_ch07.wav", "dur": 116.3, "frames": 3489, "stickers": "101-120"},
    {"id": "ch08", "json": "episode_kafka_ch08.json",        "wav": "kafka_ch08.wav", "dur": 106.0, "frames": 3180, "stickers": "121-140"},
    {"id": "ch09", "json": "episode_kafka_ch09.json",        "wav": "kafka_ch09.wav", "dur": 117.4, "frames": 3522, "stickers": "141-160"},
    {"id": "ch10", "json": "episode_kafka_ch10.json",        "wav": "kafka_ch10.wav", "dur": 126.2, "frames": 3786, "stickers": "161-180"},
    {"id": "ch11", "json": "episode_kafka_ch11.json",        "wav": "kafka_ch11.wav", "dur": 116.1, "frames": 3483, "stickers": "181-200"},
    {"id": "ch12", "json": "episode_kafka_ch12.json",        "wav": "kafka_ch12.wav", "dur": 112.5, "frames": 3375, "stickers": "201-220"},
    {"id": "ch13", "json": "episode_kafka_ch13.json",        "wav": "kafka_ch13.wav", "dur": 114.6, "frames": 3438, "stickers": "221-240"},
    {"id": "ch14", "json": "episode_kafka_ch14.json",        "wav": "kafka_ch14.wav", "dur": 145.8, "frames": 4374, "stickers": "241-264"},
    {"id": "ch15", "json": "episode_kafka_ch15.json",        "wav": "kafka_ch15.wav", "dur": 119.0, "frames": 3570, "stickers": "265-284"},
    {"id": "ch16", "json": "episode_kafka_ch16.json",        "wav": "kafka_ch16.wav", "dur": 106.4, "frames": 3192, "stickers": "285-300"},
]

CHUNK_MAP: dict[str, dict[str, Any]] = {c["id"]: c for c in CHUNKS}

RE_CACHE = re.compile(r"Cache:\s+(\d+)\s+verified segment\(s\) reusable;\s+(\d+)\s+need rendering\.")
RE_CAPTURE = re.compile(r"Capture frame\s+(\d+)\s+\(([0-9.]+)s\)")
RE_SEGMENT_DONE = re.compile(r"Segment\s+(\d+)\s+complete\s+\((\d+)\s+frames,\s+([0-9.]+)s")
RE_VERIFIED = re.compile(r"Verified\s+(\d+)\s+frames\s+at\s+(\d+)\s+fps")


@dataclass
class ChunkState:
    id: str
    json_name: str
    wav_name: str
    dur: float
    frames: int
    stickers: str
    total_segs: int
    status: str = "QUEUED"
    completed_segs: int = 0
    completed_frames: int = 0
    cached_segs: int = 0
    newly_done_segs: int = 0
    current_frame: int = 0
    last_note: str = "Waiting"
    sheet_path: str = ""


@dataclass
class SupervisorStats:
    started_at: float = field(default_factory=time.perf_counter)
    active_chunk: str = "NONE"
    active_seg_label: str = "0 / 0"
    active_frame_label: str = "0 / 0"
    session_frames_rendered: int = 0
    session_segs_rendered: int = 0
    session_render_seconds: float = 0.0
    last_capture_time: float | None = None
    last_capture_frame: int | None = None
    live_sec_per_frame: float | None = None
    state_label: str = "INITIALIZED"


@contextlib.contextmanager
def global_render_lock(lock_path: Path = LOCK_PATH):
    """Acquire exclusive non-blocking Windows/POSIX lock matching engine/render.py:923-952."""
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    handle = lock_path.open("a+b")
    try:
        if lock_path.stat().st_size == 0:
            handle.write(b"0")
            handle.flush()
        handle.seek(0)
        try:
            if os.name == "nt":
                import msvcrt
                msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except (OSError, BlockingIOError) as exc:
            raise RuntimeError(f"Another EP03 render supervisor owns {lock_path}") from exc
        yield
    finally:
        with contextlib.suppress(OSError):
            handle.seek(0)
            if os.name == "nt":
                import msvcrt
                msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                import fcntl
                fcntl.flock(handle.fileno(), fcntl.LOCK_UN)
        handle.close()


def format_duration(seconds: float | None) -> str:
    if seconds is None or not math.isfinite(seconds) or seconds < 0:
        return "N/A"
    total = int(round(seconds))
    h, rem = divmod(total, 3600)
    m, s = divmod(rem, 60)
    if h > 0:
        return f"{h:02d}h {m:02d}m {s:02d}s"
    return f"{m:02d}m {s:02d}s"


def total_completed_frames(states: dict[str, ChunkState]) -> int:
    return sum(st.completed_frames for st in states.values())


def overall_pct(states: dict[str, ChunkState]) -> float:
    return min(100.0, (total_completed_frames(states) / float(TOTAL_EPISODE_FRAMES)) * 100.0)


def append_status_log(states: dict[str, ChunkState], chunk_id: str, message: str, log_path: Path = STATUS_LOG_PATH) -> None:
    log_path.parent.mkdir(parents=True, exist_ok=True)
    ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    pct = overall_pct(states)
    line = f"[{ts}] [{pct:6.2f}%] [{chunk_id}] {message}\n"
    with log_path.open("a", encoding="utf-8") as fh:
        fh.write(line)


def measured_rates(
    stats: SupervisorStats,
    segment_seconds: int = DEFAULT_SEGMENT_SECONDS,
) -> tuple[float | None, float | None]:
    sec_per_frame: float | None = None
    sec_per_seg: float | None = None
    if stats.session_frames_rendered > 0 and stats.session_render_seconds > 0:
        sec_per_frame = stats.session_render_seconds / float(stats.session_frames_rendered)
    elif stats.live_sec_per_frame is not None and stats.live_sec_per_frame > 0:
        sec_per_frame = stats.live_sec_per_frame
    if stats.session_segs_rendered > 0 and stats.session_render_seconds > 0:
        sec_per_seg = stats.session_render_seconds / float(stats.session_segs_rendered)
    elif sec_per_frame is not None:
        sec_per_seg = sec_per_frame * (segment_seconds * FPS)
    return sec_per_frame, sec_per_seg


def format_progress_markdown(
    states: dict[str, ChunkState],
    stats: SupervisorStats,
    target_chunks: list[str] | None = None,
    segment_seconds: int = DEFAULT_SEGMENT_SECONDS,
) -> str:
    done_frames = total_completed_frames(states)
    pct = overall_pct(states)
    elapsed = time.perf_counter() - stats.started_at
    sec_per_frame, sec_per_seg = measured_rates(stats, segment_seconds=segment_seconds)

    if target_chunks:
        rem_frames = sum(
            max(0, states[cid].frames - states[cid].completed_frames)
            for cid in target_chunks
            if cid in states
        )
    else:
        rem_frames = max(0, TOTAL_EPISODE_FRAMES - done_frames)

    if rem_frames == 0:
        eta_str = "00m 00s"
    elif sec_per_frame is not None:
        eta_str = format_duration(rem_frames * sec_per_frame)
    else:
        eta_str = "N/A (pending first frames)"

    spf_str = f"{sec_per_frame:.3f} s/frame" if sec_per_frame is not None else "N/A"
    sps_str = f"{sec_per_seg:.1f} s/seg" if sec_per_seg is not None else "N/A"
    updated_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    scope_str = ", ".join(target_chunks) if target_chunks else "ch01..ch16 (all 16 chunks)"

    lines = [
        "# EP03 Apache Kafka 4.0.0 — Render Progress Dashboard",
        "",
        f"- **Status**: `{stats.state_label}`",
        f"- **Last Updated**: `{updated_at}`",
        f"- **Scope**: `{scope_str}`",
        f"- **Overall Progress**: **{pct:.2f}%** (`{done_frames:,} / {TOTAL_EPISODE_FRAMES:,}` frames)",
        f"- **Active Chunk / Segment**: `{stats.active_chunk}` | Segment `{stats.active_seg_label}` | Frame `{stats.active_frame_label}`",
        f"- **Elapsed Time**: `{format_duration(elapsed)}`",
        f"- **Measured Speed**: `{spf_str}` | `{sps_str}`",
        f"- **ETA**: `{eta_str}` (`{rem_frames:,}` remaining frames in scope)",
        "",
        "## Chunk Status (16 Chunks, 300 Stickers, 56,118 Frames)",
        "",
        "| Chunk | Stickers | Duration | Frames | Segments | Progress | Status | QA Sheet | Notes |",
        "|---|---|---|---|---|---|---|---|---|",
    ]
    for c in CHUNKS:
        st = states[c["id"]]
        cpct = min(100.0, (st.completed_frames / float(st.frames)) * 100.0) if st.frames else 0.0
        sheet_disp = st.sheet_path if st.sheet_path else "—"
        lines.append(
            f"| `{st.id}` | `{st.stickers}` | `{st.dur:.1f}s` | `{st.completed_frames}/{st.frames}` | "
            f"`{st.completed_segs}/{st.total_segs}` | `{cpct:.1f}%` | `{st.status}` | `{sheet_disp}` | {st.last_note} |"
        )
    lines.append("")
    return "\n".join(lines)


def write_progress_markdown(
    states: dict[str, ChunkState],
    stats: SupervisorStats,
    target_chunks: list[str] | None = None,
    md_path: Path = PROGRESS_MD_PATH,
    segment_seconds: int = DEFAULT_SEGMENT_SECONDS,
) -> None:
    md_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = md_path.with_name(md_path.name + ".tmp")
    content = format_progress_markdown(states, stats, target_chunks=target_chunks, segment_seconds=segment_seconds)
    tmp_path.write_text(content, encoding="utf-8")
    os.replace(tmp_path, md_path)


def build_initial_states(segment_seconds: int = DEFAULT_SEGMENT_SECONDS) -> dict[str, ChunkState]:
    seg_frames = max(1, int(round(segment_seconds * FPS)))
    states: dict[str, ChunkState] = {}
    for c in CHUNKS:
        cid = c["id"]
        frames = int(c["frames"])
        total_segs = math.ceil(frames / seg_frames)
        st = ChunkState(
            id=cid,
            json_name=c["json"],
            wav_name=c["wav"],
            dur=float(c["dur"]),
            frames=frames,
            stickers=c["stickers"],
            total_segs=total_segs,
        )
        out_mp4 = OUTPUT_DIR / f"kafka_{cid}.mp4"
        sheet_jpg = QA_DIR / f"kafka_{cid}_sheet.jpg"
        if out_mp4.is_file():
            try:
                engine_render.verify_delivery(out_mp4, WIDTH, HEIGHT, FPS, st.dur)
                st.completed_segs = st.total_segs
                st.completed_frames = st.frames
                if sheet_jpg.is_file() and sheet_jpg.stat().st_size > 0:
                    st.status = "QA_SHEET_READY"
                    st.sheet_path = f"output/qa/{sheet_jpg.name}"
                    st.last_note = "Verified MP4 + 4x4 QA sheet present"
                else:
                    st.status = "RENDERED"
                    st.last_note = "Verified MP4 present (QA sheet pending)"
            except Exception:
                st.status = "QUEUED"
                st.last_note = "Existing MP4 failed verify_delivery; queued"
        states[cid] = st
    return states


def parse_render_line(
    line: str,
    st: ChunkState,
    stats: SupervisorStats,
    segment_seconds: int = DEFAULT_SEGMENT_SECONDS,
) -> str | None:
    """Update ChunkState and SupervisorStats from one render.py log line.

    Returns a short event tag if the dashboard should refresh immediately.
    """
    seg_frames = max(1, int(round(segment_seconds * FPS)))

    m_cache = RE_CACHE.search(line)
    if m_cache:
        cached = int(m_cache.group(1))
        need = int(m_cache.group(2))
        st.cached_segs = cached
        st.newly_done_segs = 0
        st.completed_segs = min(st.total_segs, cached)
        st.completed_frames = min(st.frames, cached * seg_frames)
        st.last_note = f"Resuming: {cached} cached, {need} pending"
        stats.active_seg_label = f"{st.completed_segs} / {st.total_segs}"
        stats.active_frame_label = f"{st.completed_frames} / {st.frames}"
        return f"Cache initialized ({cached} cached, {need} need rendering)"

    m_cap = RE_CAPTURE.search(line)
    if m_cap:
        frame_num = int(m_cap.group(1))
        now = time.perf_counter()
        if stats.last_capture_time is not None and stats.last_capture_frame is not None:
            df = frame_num - stats.last_capture_frame
            dt = now - stats.last_capture_time
            if df > 0 and dt > 0:
                stats.live_sec_per_frame = dt / float(df)
        stats.last_capture_time = now
        stats.last_capture_frame = frame_num

        st.current_frame = frame_num
        local_offset = ((frame_num - 1) % seg_frames) + 1
        est_done = (st.cached_segs + st.newly_done_segs) * seg_frames + local_offset
        st.completed_frames = max(st.completed_frames, min(st.frames, est_done))
        active_seg_idx = min(st.total_segs, st.cached_segs + st.newly_done_segs + 1)
        stats.active_seg_label = f"{active_seg_idx} / {st.total_segs}"
        stats.active_frame_label = f"{frame_num} / {st.frames}"
        st.last_note = f"Capturing frame {frame_num}/{st.frames}"
        return "capture"

    m_seg = RE_SEGMENT_DONE.search(line)
    if m_seg:
        seg_num = int(m_seg.group(1))
        seg_cnt = int(m_seg.group(2))
        seg_elapsed = float(m_seg.group(3))
        st.newly_done_segs += 1
        st.completed_segs = min(st.total_segs, st.cached_segs + st.newly_done_segs)
        st.completed_frames = max(st.completed_frames, min(st.frames, st.completed_segs * seg_frames))
        stats.session_frames_rendered += seg_cnt
        stats.session_segs_rendered += 1
        stats.session_render_seconds += seg_elapsed
        stats.active_seg_label = f"{st.completed_segs} / {st.total_segs}"
        stats.active_frame_label = f"{st.completed_frames} / {st.frames}"
        st.last_note = f"Segment {seg_num} complete ({seg_elapsed:.1f}s)"
        return f"Segment {seg_num} complete ({seg_cnt} frames in {seg_elapsed:.1f}s)"

    m_ver = RE_VERIFIED.search(line)
    if m_ver:
        st.status = "RENDERED"
        st.completed_segs = st.total_segs
        st.completed_frames = st.frames
        stats.active_seg_label = f"{st.total_segs} / {st.total_segs}"
        stats.active_frame_label = f"{st.frames} / {st.frames}"
        st.last_note = "MP4 verified; extracting QA sheet"
        return f"Verified {m_ver.group(1)} frames"

    return None


def extract_contact_sheet(mp4_path: Path, sheet_path: Path, duration: float) -> None:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise FileNotFoundError("FFmpeg is missing from PATH; cannot extract QA contact sheet.")
    sheet_path.parent.mkdir(parents=True, exist_ok=True)
    vf = f"fps=16/{duration:.6f},scale=320:180,tile=4x4"
    cmd = [
        ffmpeg, "-y", "-hide_banner", "-loglevel", "warning",
        "-i", str(mp4_path),
        "-vf", vf,
        "-frames:v", "1", "-q:v", "3", "-update", "1",
        str(sheet_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0 or not sheet_path.is_file() or sheet_path.stat().st_size == 0:
        raise RuntimeError(f"FFmpeg contact sheet failed for {mp4_path.name}: {res.stderr.strip()}")


def run_chunk(
    chunk: dict[str, Any],
    states: dict[str, ChunkState],
    stats: SupervisorStats,
    target_chunks: list[str],
    segment_seconds: int,
    preset: str,
    force: bool,
    no_resume: bool,
    workers: int = 1,
) -> None:
    cid = chunk["id"]
    st = states[cid]
    json_path = EP_DIR / chunk["json"]
    wav_path = AUDIO_DIR / chunk["wav"]
    out_mp4 = OUTPUT_DIR / f"kafka_{cid}.mp4"
    sheet_jpg = QA_DIR / f"kafka_{cid}_sheet.jpg"

    if not json_path.is_file():
        raise FileNotFoundError(f"Missing storyboard JSON for {cid}: {json_path}")
    if not wav_path.is_file():
        raise FileNotFoundError(f"Missing voiceover WAV for {cid}: {wav_path}")

    if out_mp4.is_file() and not force:
        try:
            engine_render.verify_delivery(out_mp4, WIDTH, HEIGHT, FPS, st.dur)
            st.completed_segs = st.total_segs
            st.completed_frames = st.frames
            if not (sheet_jpg.is_file() and sheet_jpg.stat().st_size > 0):
                extract_contact_sheet(out_mp4, sheet_jpg, st.dur)
            st.status = "QA_SHEET_READY"
            st.sheet_path = f"output/qa/{sheet_jpg.name}"
            st.last_note = "Verified MP4 + QA sheet (cached)"
            write_progress_markdown(states, stats, target_chunks=target_chunks)
            append_status_log(states, cid, f"Skipped (already verified) -> {st.sheet_path}")
            return
        except Exception:
            pass

    stats.active_chunk = cid
    stats.active_seg_label = f"0 / {st.total_segs}"
    stats.active_frame_label = f"0 / {st.frames}"
    stats.last_capture_time = None
    stats.last_capture_frame = None
    stats.state_label = f"RENDERING {cid}"
    st.status = "RENDERING"
    st.completed_segs = 0
    st.completed_frames = 0
    st.cached_segs = 0
    st.newly_done_segs = 0
    st.last_note = "Starting engine/render.py"
    write_progress_markdown(states, stats, target_chunks=target_chunks)
    append_status_log(states, cid, f"Starting render ({chunk['json']}, {st.frames} frames, {st.dur:.1f}s)")

    cmd = [
        sys.executable, "-u", str(ENGINE_DIR / "render.py"),
        "--storyboard", str(json_path),
        "--out", str(out_mp4),
        "--voiceover", str(wav_path),
        "--audio-root", AUDIO_ROOT_REL,
        "--workers", str(max(1, int(workers))),
        "--segment-seconds", str(segment_seconds),
        "--preset", preset,
        "--strict",
    ]
    if no_resume:
        cmd.append("--no-resume")

    env = dict(os.environ)
    env["PYTHONUNBUFFERED"] = "1"

    proc = subprocess.Popen(
        cmd,
        cwd=str(PROJECT_ROOT),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
        bufsize=1,
        env=env,
    )
    assert proc.stdout is not None
    tail_lines: list[str] = []
    for raw_line in proc.stdout:
        line = raw_line.rstrip("\r\n")
        if line:
            tail_lines.append(line)
            if len(tail_lines) > 30:
                tail_lines.pop(0)
            print(f"[{cid}] {line}", flush=True)
        event = parse_render_line(line, st, stats, segment_seconds=segment_seconds)
        if event:
            write_progress_markdown(states, stats, target_chunks=target_chunks)
            if event != "capture":
                append_status_log(states, cid, event)

    rc = proc.wait()
    if rc != 0:
        st.status = "FAILED"
        st.last_note = f"render.py exited with code {rc}"
        stats.state_label = f"FAILED on {cid}"
        write_progress_markdown(states, stats, target_chunks=target_chunks)
        append_status_log(states, cid, f"FAILED with exit code {rc}")
        tail = "\n".join(tail_lines[-10:])
        raise RuntimeError(f"render.py failed for {cid} (exit {rc}). Tail:\n{tail}")

    engine_render.verify_delivery(out_mp4, WIDTH, HEIGHT, FPS, st.dur)
    st.status = "RENDERED"
    st.completed_segs = st.total_segs
    st.completed_frames = st.frames
    write_progress_markdown(states, stats, target_chunks=target_chunks)

    extract_contact_sheet(out_mp4, sheet_jpg, st.dur)
    st.status = "QA_SHEET_READY"
    st.sheet_path = f"output/qa/{sheet_jpg.name}"
    st.last_note = "Rendered + verified + 4x4 QA sheet ready"
    write_progress_markdown(states, stats, target_chunks=target_chunks)
    append_status_log(states, cid, f"QA_SHEET_READY -> {st.sheet_path}")


def resolve_target_chunks(raw: str | None) -> list[str]:
    if not raw:
        return [c["id"] for c in CHUNKS]
    requested = [tok.strip().lower() for tok in raw.split(",") if tok.strip()]
    unknown = [cid for cid in requested if cid not in CHUNK_MAP]
    if unknown:
        raise ValueError(f"Unknown chunk ID(s): {unknown}. Expected subset of {[c['id'] for c in CHUNKS]}")
    return requested


def main() -> None:
    parser = argparse.ArgumentParser(description="EP03 Serialized Render Supervisor & Live Dashboard")
    parser.add_argument("--init-only", action="store_true", help="Initialize RENDER_PROGRESS.md and render_status.log without rendering.")
    parser.add_argument("--chunks", type=str, default=None, help="Comma-separated chunk IDs to render (e.g. ch01,ch02).")
    parser.add_argument("--force", action="store_true", help="Re-render chunks even if output MP4 already passes verify_delivery.")
    parser.add_argument("--no-resume", action="store_true", help="Pass --no-resume to engine/render.py.")
    parser.add_argument("--preset", type=str, default=DEFAULT_PRESET, help="x264 preset (default: medium).")
    parser.add_argument("--workers", type=int, default=1, help="Parallel Playwright/FFmpeg workers (default: 1; use 2-3 on 16GB cloud hosts).")
    parser.add_argument("--segment-seconds", type=int, default=DEFAULT_SEGMENT_SECONDS, help="Segment length in seconds (default: 10).")
    args = parser.parse_args()

    target_chunks = resolve_target_chunks(args.chunks)
    with global_render_lock(LOCK_PATH):
        states = build_initial_states(segment_seconds=args.segment_seconds)
        stats = SupervisorStats(state_label="INITIALIZED (WAITING FOR RENDER GATE)" if args.init_only else "RUNNING")
        write_progress_markdown(states, stats, target_chunks=None if args.init_only else target_chunks, segment_seconds=args.segment_seconds)

        if args.init_only:
            append_status_log(states, "INIT", "Supervisor initialized (all 16 chunks registered; --init-only).")
            print(f"Initialized {PROGRESS_MD_PATH} and {STATUS_LOG_PATH}", flush=True)
            return

        append_status_log(states, "START", f"Supervisor started for chunks: {','.join(target_chunks)} (workers={args.workers}, seg={args.segment_seconds}s)")
        for cid in target_chunks:
            run_chunk(
                CHUNK_MAP[cid],
                states,
                stats,
                target_chunks=target_chunks,
                segment_seconds=args.segment_seconds,
                preset=args.preset,
                force=args.force,
                no_resume=args.no_resume,
                workers=args.workers,
            )

        stats.active_chunk = "NONE"
        stats.active_seg_label = "DONE"
        stats.active_frame_label = "DONE"
        stats.state_label = "COMPLETED"
        write_progress_markdown(states, stats, target_chunks=target_chunks, segment_seconds=args.segment_seconds)
        append_status_log(states, "DONE", f"Completed {len(target_chunks)} chunk(s) in {format_duration(time.perf_counter() - stats.started_at)}.")


if __name__ == "__main__":
    main()
