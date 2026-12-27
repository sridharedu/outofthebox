"""Master stitcher for EP03 Apache Kafka 4.0.0 ("QuickBite") — 16 chunks -> 1080p30 H.264/AAC master.

Implements SPEC.md Section 6.2:
1. Verifies all 16 chunk MP4s via engine.render.verify_delivery (56,118 cumulative frames).
2. Pre-demuxes video-only intermediate (chunks_video_only.mp4) so AAC priming never shifts video.start_time.
3. Trims & concatenates all 16 audio streams sample-accurately (`atrim=duration=<dur>,asetpts=PTS-STARTPTS`),
   pads/trims to 1870.600000s, and muxes with `-c:v copy -c:a aac -b:a 192k -ar 48000 -ac 2 -frames:v 56118`.
4. Runs strict ffprobe assertions and extracts a 4x4 contact sheet (`-update 1`) for visual QA.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[2]
ENGINE_DIR = PROJECT_ROOT / "engine"
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

import render as engine_render  # noqa: E402

EP_DIR = PROJECT_ROOT / "episodes" / "ep03_kafka"
CHUNK_OUTPUT_DIR = EP_DIR / "output"
KAFKA_OUTPUT_DIR = PROJECT_ROOT.parent / "KAFKA" / "output"
MASTER_OUT = KAFKA_OUTPUT_DIR / "EP03_Apache_Kafka_4_0_QuickBite_1080p30.mp4"
MASTER_SHEET = KAFKA_OUTPUT_DIR / "EP03_master_sheet.jpg"

MASTER_WAV_DUR = 1870.590
TARGET_VIDEO_DUR = 1870.600
TARGET_FRAMES = 56_118
FPS = 30
WIDTH = 1920
HEIGHT = 1080

# Exact 16-chunk video durations & frame counts from SPEC.md Section 3
CHUNKS: list[tuple[str, float, int]] = [
    ("kafka_ch01.mp4", 59.0, 1770),
    ("kafka_ch02.mp4", 119.4, 3582),
    ("kafka_ch03.mp4", 131.6, 3948),
    ("kafka_ch04.mp4", 143.6, 4308),
    ("kafka_ch05.mp4", 120.2, 3606),
    ("kafka_ch06.mp4", 116.5, 3495),
    ("kafka_ch07.mp4", 116.3, 3489),
    ("kafka_ch08.mp4", 106.0, 3180),
    ("kafka_ch09.mp4", 117.4, 3522),
    ("kafka_ch10.mp4", 126.2, 3786),
    ("kafka_ch11.mp4", 116.1, 3483),
    ("kafka_ch12.mp4", 112.5, 3375),
    ("kafka_ch13.mp4", 114.6, 3438),
    ("kafka_ch14.mp4", 145.8, 4374),
    ("kafka_ch15.mp4", 119.0, 3570),
    ("kafka_ch16.mp4", 106.4, 3192),
]

assert sum(frames for _, _, frames in CHUNKS) == TARGET_FRAMES


def verify_all_chunks(chunk_dir: Path = CHUNK_OUTPUT_DIR, ffprobe: str | None = None) -> list[Path]:
    paths: list[Path] = []
    total_frames = 0
    for name, dur, expected_frames in CHUNKS:
        p = chunk_dir / name
        if not p.is_file():
            raise FileNotFoundError(f"Missing chunk MP4: {p}")
        probe = engine_render.verify_delivery(p, WIDTH, HEIGHT, FPS, dur, ffprobe=ffprobe)
        nb_frames = int(probe["video"].get("nb_read_frames", 0))
        if nb_frames != expected_frames:
            raise RuntimeError(f"{name}: expected {expected_frames} frames, got {nb_frames}")
        total_frames += nb_frames
        paths.append(p)
        print(f"VERIFIED chunk: {name} -> {nb_frames} frames, {probe['duration']:.3f}s")
    if total_frames != TARGET_FRAMES:
        raise RuntimeError(f"Cumulative frames mismatch: {total_frames} != {TARGET_FRAMES}")
    return paths


def write_video_concat_list(chunk_paths: list[Path], concat_txt: Path) -> Path:
    concat_txt.parent.mkdir(parents=True, exist_ok=True)
    lines = []
    for p in chunk_paths:
        escaped = p.resolve().as_posix().replace("'", "'\\''")
        lines.append(f"file '{escaped}'")
    concat_txt.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return concat_txt


def build_demux_command(ffmpeg: str, concat_txt: Path, video_only_mp4: Path) -> list[str]:
    return [
        ffmpeg, "-y", "-hide_banner", "-loglevel", "warning",
        "-f", "concat", "-safe", "0", "-i", str(concat_txt),
        "-an", "-c:v", "copy", str(video_only_mp4),
    ]


def build_master_mux_command(
    ffmpeg: str,
    video_only_mp4: Path,
    chunk_paths: list[Path],
    output_mp4: Path,
) -> list[str]:
    cmd = [ffmpeg, "-y", "-hide_banner", "-loglevel", "warning", "-i", str(video_only_mp4)]
    for p in chunk_paths:
        cmd += ["-i", str(p)]

    filters: list[str] = []
    a_labels: list[str] = []
    for idx, (_name, dur, _frames) in enumerate(CHUNKS, start=1):
        lbl = f"a{idx}"
        filters.append(
            f"[{idx}:a]aformat=sample_rates=48000:channel_layouts=stereo,"
            f"atrim=duration={dur:.6f},asetpts=PTS-STARTPTS[{lbl}]"
        )
        a_labels.append(f"[{lbl}]")

    filters.append(
        f"{''.join(a_labels)}concat=n={len(CHUNKS)}:v=0:a=1,"
        f"apad=pad_dur={TARGET_VIDEO_DUR:.6f},atrim=duration={TARGET_VIDEO_DUR:.6f}[aout]"
    )

    cmd += [
        "-filter_complex", ";".join(filters),
        "-map", "0:v:0",
        "-map", "[aout]",
        "-c:v", "copy",
        "-c:a", "aac",
        "-b:a", "192k",
        "-ar", "48000",
        "-ac", "2",
        "-frames:v", str(TARGET_FRAMES),
        "-movflags", "+faststart",
        str(output_mp4),
    ]
    return cmd


def verify_master_ffprobe(master_mp4: Path, ffprobe: str | None = None) -> dict[str, Any]:
    probe = ffprobe or shutil.which("ffprobe")
    if not probe:
        raise FileNotFoundError("ffprobe missing from PATH")
    res = subprocess.run(
        [
            probe, "-v", "error", "-count_frames",
            "-show_entries",
            "stream=codec_type,codec_name,width,height,pix_fmt,avg_frame_rate,nb_read_frames,sample_rate,channels,start_time,duration",
            "-show_entries", "format=duration",
            "-of", "json", str(master_mp4),
        ],
        capture_output=True, text=True, check=True,
    )
    meta = json.loads(res.stdout)
    video = next((s for s in meta.get("streams", []) if s.get("codec_type") == "video"), None)
    audio = next((s for s in meta.get("streams", []) if s.get("codec_type") == "audio"), None)
    if video is None or audio is None:
        raise RuntimeError("Master MP4 must have both video and audio streams")

    v_start = float(video.get("start_time", -1))
    a_start = float(audio.get("start_time", -1))
    if abs(v_start - 0.0) > 0.001:
        raise RuntimeError(f"video.start_time expected 0.000, got {v_start}")
    if abs(a_start - 0.0) > 0.001:
        raise RuntimeError(f"audio.start_time expected 0.000, got {a_start}")
    if int(video.get("width", 0)) != WIDTH or int(video.get("height", 0)) != HEIGHT:
        raise RuntimeError(f"Unexpected resolution: {video.get('width')}x{video.get('height')}")
    if video.get("avg_frame_rate") != f"{FPS}/1":
        raise RuntimeError(f"Unexpected avg_frame_rate: {video.get('avg_frame_rate')}")
    if video.get("codec_name") != "h264" or video.get("pix_fmt") != "yuv420p":
        raise RuntimeError(f"Unexpected video codec/pix_fmt: {video.get('codec_name')}/{video.get('pix_fmt')}")
    if audio.get("codec_name") != "aac" or int(audio.get("sample_rate", 0)) != 48_000 or int(audio.get("channels", 0)) != 2:
        raise RuntimeError(
            f"Unexpected audio: {audio.get('codec_name')} {audio.get('sample_rate')}Hz {audio.get('channels')}ch"
        )
    nb_frames = int(video.get("nb_read_frames", 0))
    if nb_frames != TARGET_FRAMES:
        raise RuntimeError(f"Unexpected nb_read_frames: {nb_frames} != {TARGET_FRAMES}")

    fmt_dur = float(meta.get("format", {}).get("duration", 0))
    v_dur = float(video.get("duration", fmt_dur))
    a_dur = float(audio.get("duration", fmt_dur))
    if abs(v_dur - a_dur) > 0.03:
        raise RuntimeError(f"A/V drift exceeded 0.03s: video={v_dur:.3f}s, audio={a_dur:.3f}s")
    if abs(fmt_dur - MASTER_WAV_DUR) > 0.03:
        raise RuntimeError(f"Master duration {fmt_dur:.3f}s drifted > 0.03s from {MASTER_WAV_DUR:.3f}s")

    return {
        "video": video,
        "audio": audio,
        "format_duration": fmt_dur,
        "video_duration": v_dur,
        "audio_duration": a_dur,
    }


def extract_contact_sheet(ffmpeg: str, master_mp4: Path, sheet_jpg: Path) -> Path:
    sheet_jpg.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        ffmpeg, "-y", "-hide_banner", "-loglevel", "warning",
        "-i", str(master_mp4),
        "-vf", f"fps=16/{TARGET_VIDEO_DUR:.3f},scale=320:180,tile=4x4",
        "-frames:v", "1", "-q:v", "3", "-update", "1",
        str(sheet_jpg),
    ]
    subprocess.run(cmd, check=True)
    if not sheet_jpg.is_file():
        raise RuntimeError(f"Contact sheet not created: {sheet_jpg}")
    return sheet_jpg


def stitch_master(
    chunk_dir: Path = CHUNK_OUTPUT_DIR,
    master_out: Path = MASTER_OUT,
    sheet_out: Path = MASTER_SHEET,
) -> dict[str, Any]:
    ffmpeg = shutil.which("ffmpeg")
    ffprobe = shutil.which("ffprobe")
    if not ffmpeg or not ffprobe:
        raise FileNotFoundError("ffmpeg and ffprobe are required on PATH")

    chunk_paths = verify_all_chunks(chunk_dir, ffprobe=ffprobe)
    concat_txt = chunk_dir / "chunks_video_concat.txt"
    video_only_mp4 = chunk_dir / "chunks_video_only.mp4"
    write_video_concat_list(chunk_paths, concat_txt)

    print(f"Pre-demuxing video-only intermediate -> {video_only_mp4}")
    subprocess.run(build_demux_command(ffmpeg, concat_txt, video_only_mp4), check=True)

    master_out.parent.mkdir(parents=True, exist_ok=True)
    partial_out = master_out.with_name(master_out.stem + ".partial" + master_out.suffix)
    try:
        mux_cmd = build_master_mux_command(ffmpeg, video_only_mp4, chunk_paths, partial_out)
        print(f"Muxing 16 chunks -> {master_out}")
        subprocess.run(mux_cmd, check=True)
        probe = verify_master_ffprobe(partial_out, ffprobe=ffprobe)
        os.replace(partial_out, master_out)
    except Exception:
        partial_out.unlink(missing_ok=True)
        raise

    extract_contact_sheet(ffmpeg, master_out, sheet_out)
    print(
        f"MASTER READY: {master_out} ({master_out.stat().st_size:,} bytes) | "
        f"dur={probe['format_duration']:.3f}s | frames={probe['video']['nb_read_frames']} | "
        f"sheet={sheet_out}"
    )
    return probe


def main() -> None:
    parser = argparse.ArgumentParser(description="Stitch 16 EP03 Kafka chunks into final 1080p30 master.")
    parser.add_argument("--chunk-dir", type=Path, default=CHUNK_OUTPUT_DIR)
    parser.add_argument("--out", type=Path, default=MASTER_OUT)
    parser.add_argument("--sheet", type=Path, default=MASTER_SHEET)
    args = parser.parse_args()
    stitch_master(chunk_dir=args.chunk_dir, master_out=args.out, sheet_out=args.sheet)


if __name__ == "__main__":
    main()
