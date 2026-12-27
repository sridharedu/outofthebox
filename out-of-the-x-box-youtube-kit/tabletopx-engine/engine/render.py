"""CLI for deterministic Playwright frame capture and FFmpeg delivery."""

from __future__ import annotations

import argparse
import base64
import concurrent.futures
import contextlib
import functools
import hashlib
import http.server
import json
import math
import os
import shutil
import subprocess
import threading
import time
import wave
from pathlib import Path
from typing import Any
from urllib.parse import quote

import numpy as np
from playwright.sync_api import Browser, Page, sync_playwright

from foley_synth import SPECS, ensure_library


PROJECT_ROOT = Path(__file__).resolve().parents[1]
RENDERER_URL_PATH = "/engine/renderer.html"
MOTION_PRESETS = {
    "throw": 1.55, "slam": 1.05, "place": 2.00, "slide": 1.85, "coin": 1.35, "pop": 1.20,
    "z_drop": 5.30, "slow_drop": 5.80, "air_glide": 5.10, "slide_in": 1.95, "tape_down": 1.80, "stamp": 1.10, "unroll": 1.75,
    "map_unfold": 1.65, "popup_hinge": 1.35, "tear_extract": 1.45, "paper_riffle": 1.10, "pin_anchor": 0.90, "ticker_feed": 1.25, "ex1_tag_drop": 0.68, "feather_camera_drop": 3.60, "feather_drop": 3.60,
}
BGM_EXTS = (".wav", ".mp3", ".m4a", ".ogg", ".flac")


def load_valid_plugin_types() -> set[str]:
    catalog_path = PROJECT_ROOT / "engine" / "plugins" / "catalog.json"
    if catalog_path.is_file():
        try:
            data = json.loads(catalog_path.read_text(encoding="utf-8"))
            types = set(data.get("validTypes", []))
            if types:
                return types
        except (OSError, ValueError):
            pass
    from catalog import build_catalog
    return set(build_catalog().get("validTypes", []))


def motion_duration(item: dict[str, Any]) -> float:
    """Mirror TabletopMotion's default style and duration for audio scheduling."""
    enter = item.get("enter") or {}
    style = str(enter.get("style") or "z_drop")
    return float(enter.get("duration", MOTION_PRESETS.get(style, 0.42)))


def landing_time(item: dict[str, Any]) -> float:
    return float(item.get("enter_at", 0)) + motion_duration(item)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    """Serve project files over loopback with RFC 7233 byte-range support for <video> seeking."""

    def log_message(self, _format: str, *_args: Any) -> None:
        return

    def send_head(self):
        path = self.translate_path(self.path)
        if os.path.isdir(path):
            return super().send_head()
        ctype = self.guess_type(path)
        try:
            f = open(path, "rb")
        except OSError:
            self.send_error(404, "File not found")
            return None
        try:
            fs = os.fstat(f.fileno())
            size = fs.st_size
            range_hdr = self.headers.get("Range")
            if range_hdr and range_hdr.startswith("bytes="):
                spec = range_hdr[6:].split(",", 1)[0].strip()
                start_s, _, end_s = spec.partition("-")
                if start_s == "":
                    length = int(end_s) if end_s else 0
                    start = max(0, size - length)
                    end = size - 1
                else:
                    start = int(start_s)
                    end = int(end_s) if end_s else size - 1
                end = min(end, size - 1)
                if start < 0 or start >= size or start > end:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.send_header("Accept-Ranges", "bytes")
                    self.end_headers()
                    f.close()
                    return None
                self.send_response(206)
                self.send_header("Content-Type", ctype)
                self.send_header("Accept-Ranges", "bytes")
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
                self.send_header("Content-Length", str(end - start + 1))
                self.send_header("Last-Modified", self.date_time_string(fs.st_mtime))
                self.end_headers()
                f.seek(start)
                self._range_remaining = end - start + 1
                return f
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(size))
            self.send_header("Last-Modified", self.date_time_string(fs.st_mtime))
            self.end_headers()
            self._range_remaining = None
            return f
        except Exception:
            f.close()
            raise

    def copyfile(self, source, outputfile):
        remaining = getattr(self, "_range_remaining", None)
        if remaining is None:
            return super().copyfile(source, outputfile)
        bufsize = 64 * 1024
        while remaining > 0:
            chunk = source.read(min(bufsize, remaining))
            if not chunk:
                break
            try:
                outputfile.write(chunk)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                break
            remaining -= len(chunk)


def compile_chaptered_for_render(raw: dict[str, Any]) -> dict[str, Any]:
    """Flatten chaptered episode.json into a global timeline for validation and audio scheduling."""
    chapters = raw.get("chapters")
    if not isinstance(chapters, list) or not chapters:
        return raw
    meta = dict(raw.get("meta") or {})
    cursor = 0.0
    compiled_chapters, items, camera, coin_piles, transfers, actions, cutaways = [], [], [], [], [], [], []
    for idx, ch in enumerate(chapters):
        dur = max(0.5, float(ch.get("duration", 8.0)))
        start = cursor
        compiled_chapters.append({
            "id": ch.get("id") or f"ch_{idx + 1:02d}",
            "title": ch.get("title") or f"Chapter {idx + 1}",
            "mood": str(ch.get("mood") or "analytical").lower(),
            "stinger": ch.get("stinger"),
            "start": start,
            "end": start + dur,
            "duration": dur,
        })
        for kf in ch.get("camera", []):
            camera.append({**kf, "t": start + float(kf.get("t", 0))})
        for it in ch.get("items", []):
            cloned = {**it, "enter_at": start + float(it.get("enter_at", 0))}
            if isinstance(it.get("cursor_path"), list):
                cloned["cursor_path"] = [{**pt, "t": start + float(pt.get("t", 0))} for pt in it["cursor_path"]]
            if isinstance(it.get("moves"), list):
                cloned["moves"] = [{**m, "at": start + float(m.get("at", 0))} for m in it["moves"]]
            items.append(cloned)
        for pile in ch.get("coin_piles", []):
            coin_piles.append({**pile, "enter_at": start + float(pile.get("enter_at", 0))})
        for tr in ch.get("transfers", []):
            transfers.append({**tr, "at": start + float(tr.get("at", 0))})
        for act in ch.get("actions", []):
            actions.append({**act, "enter_at": start + float(act.get("enter_at", 0))})
        for cw in ch.get("cutaways", []):
            cutaways.append({**cw, "start_at": start + float(cw.get("start_at", 0)), "end_at": start + float(cw.get("end_at", dur))})
        cursor += dur
    meta["duration"] = cursor
    camera.sort(key=lambda k: float(k.get("t", 0)))
    return {
        "meta": meta,
        "theme": raw.get("theme") or {},
        "chapters": compiled_chapters,
        "camera": camera,
        "items": items,
        "coin_piles": coin_piles,
        "transfers": transfers,
        "actions": actions,
        "cutaways": cutaways,
    }


def is_remote_url(value: str) -> bool:
    return str(value).strip().lower().startswith(("http://", "https://", "ftp://"))


def validate_media_ref(storyboard_path: Path, raw_src: str, item_id: str) -> Path | None:
    src = str(raw_src).strip()
    if not src:
        return None
    if is_remote_url(src):
        raise ValueError(
            f"{item_id}.src uses a remote URL ({src!r}), which is forbidden during offline validation/rendering. "
            "Download it locally first with `python engine/cli.py ingest-media --episode <dir> --fetch-url <url>`."
        )
    if src.lower().startswith("data:"):
        return None
    return validate_local_asset(storyboard_path, src, item_id)


def load_storyboard(path: Path) -> dict[str, Any]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    storyboard = compile_chaptered_for_render(raw)
    meta = storyboard.get("meta") or {}
    for key in ("width", "height", "fps", "duration", "world_width", "world_height"):
        if key not in meta or float(meta[key]) <= 0:
            raise ValueError(f"storyboard.meta.{key} must be a positive number")
    if float(meta["fps"]) != int(float(meta["fps"])):
        raise ValueError("storyboard.meta.fps must be a whole number")
    frame_exact = float(meta["fps"]) * float(meta["duration"])
    if abs(frame_exact - round(frame_exact)) > 1e-3:
        raise ValueError(f"duration × fps must be an integer frame count (got {frame_exact:.6f})")
    meta["duration"] = round(frame_exact) / float(meta["fps"])

    valid_types = load_valid_plugin_types()
    ids: set[str] = set()
    for item in storyboard.get("items", []):
        item_id = str(item.get("id", ""))
        if not item_id or item_id in ids:
            raise ValueError(f"item IDs must be non-empty and unique: {item_id!r}")
        ids.add(item_id)
        if item.get("type") not in valid_types:
            raise ValueError(f"Unsupported plugin type in {item_id}: {item.get('type')!r}")
        if float(item.get("width", 1)) <= 0:
            raise ValueError(f"{item_id}.width must be positive")
        if float(item.get("enter_at", 0)) < 0:
            raise ValueError(f"{item_id}.enter_at cannot be negative")
        if item.get("sfx") and item["sfx"] not in SPECS:
            raise ValueError(f"Unknown SFX {item['sfx']!r} on item {item_id}")
        if item.get("src"):
            validate_media_ref(path, item["src"], item_id)
        enter = item.get("enter") or {}
        if not isinstance(enter, dict):
            raise ValueError(f"{item_id}.enter must be an object")
        style = str(enter.get("style") or "z_drop")
        if style not in MOTION_PRESETS:
            raise ValueError(f"Unsupported entrance style on {item_id}: {style!r}")
        duration = motion_duration(item)
        if not math.isfinite(duration) or duration <= 0:
            raise ValueError(f"{item_id}.enter.duration must be a positive number")
        if "from" in enter and (not isinstance(enter["from"], list) or len(enter["from"]) != 2 or any(not math.isfinite(float(value)) for value in enter["from"])):
            raise ValueError(f"{item_id}.enter.from must contain [dx, dy]")
        moves = item.get("moves", [])
        if any(float(moves[i]["at"]) > float(moves[i + 1]["at"]) for i in range(len(moves) - 1)):
            raise ValueError(f"{item_id}.moves must be sorted by at")
        points = item.get("cursor_path", [])
        if any(float(points[i]["t"]) > float(points[i + 1]["t"]) for i in range(len(points) - 1)):
            raise ValueError(f"{item_id}.cursor_path must be sorted by time")

    camera = storyboard.get("camera", [])
    if any(float(camera[i]["t"]) > float(camera[i + 1]["t"]) for i in range(len(camera) - 1)):
        raise ValueError("camera keyframes must be sorted by t")
    duration = float(meta["duration"])
    if any(float(key.get("t", 0)) < 0 or float(key["t"]) > duration + 1e-6 for key in camera):
        raise ValueError("camera keyframes must stay inside the episode duration")
    for key in camera:
        if key.get("sfx") and key["sfx"] not in SPECS:
            raise ValueError(f"Unknown camera SFX {key['sfx']!r}")
    for cw in storyboard.get("cutaways", []):
        if cw.get("src"):
            validate_media_ref(path, cw["src"], str(cw.get("id", "cutaway")))
    for action in storyboard.get("actions", []):
        if action.get("type") == "highlight" and action.get("sfx") and action["sfx"] not in SPECS:
            raise ValueError(f"Unknown action SFX {action['sfx']!r}")
    generated_ids = set(ids)
    for pile in storyboard.get("coin_piles", []):
        pile_id = str(pile.get("id", ""))
        count = int(pile.get("count", 0))
        if not pile_id or count < 1 or count > 250 or float(pile.get("radius", 0)) <= 0:
            raise ValueError("coin_piles need a unique id, count in 1..250, and positive radius")
        if pile.get("sfx") and pile["sfx"] not in SPECS:
            raise ValueError(f"Unknown SFX {pile['sfx']!r} on coin pile {pile_id}")
        template = pile.get("item") or {}
        if template.get("type", "sticker") not in valid_types:
            raise ValueError(f"Unsupported coin pile item type on {pile_id}")
        if template.get("src"):
            validate_media_ref(path, template["src"], pile_id)
        for index in range(count):
            generated_id = f"{pile_id}_{index}"
            if generated_id in generated_ids:
                raise ValueError(f"Duplicate generated coin item id: {generated_id}")
            generated_ids.add(generated_id)
    return storyboard


def browser_path(executable: str | None) -> str:
    """Discover local browser without leaking a Playwright driver process."""
    if executable:
        path = Path(executable).expanduser()
        if not path.is_file():
            raise FileNotFoundError(f"Browser executable does not exist: {path}")
        return str(path)
    env_path = os.environ.get("TABLETOPX_BROWSER", "").strip()
    if env_path:
        return browser_path(env_path)
    with sync_playwright() as pw:
        bundled = Path(pw.chromium.executable_path)
        if bundled.is_file():
            return str(bundled)
    if os.name == "nt":
        candidates = [
            Path(os.environ.get("PROGRAMFILES", r"C:\Program Files")) / "Google/Chrome/Application/chrome.exe",
            Path(os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)")) / "Google/Chrome/Application/chrome.exe",
            Path(os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)")) / "Microsoft/Edge/Application/msedge.exe",
            Path(os.environ.get("PROGRAMFILES", r"C:\Program Files")) / "Microsoft/Edge/Application/msedge.exe",
        ]
    else:
        candidates = [Path(found) for name in ("google-chrome", "chromium", "chromium-browser", "microsoft-edge") if (found := shutil.which(name))]
    for candidate in candidates:
        if candidate.is_file():
            return str(candidate)
    raise FileNotFoundError("No Chromium, Chrome, or Edge found. Install Chrome/Edge or run `python -m playwright install chromium`.")


def collect_audio_events(storyboard: dict[str, Any]) -> list[dict[str, Any]]:
    meta = storyboard.get("meta") or {}
    sfx_mode = str(meta.get("sfx_mode", "full")).lower()
    if sfx_mode == "off":
        return []
    events: list[dict[str, Any]] = []
    for item in storyboard.get("items", []):
        if item.get("sfx"):
            events.append({"at": landing_time(item), "name": item["sfx"], "source": item["id"], "force": bool(item.get("sfx_force"))})
        for point in item.get("cursor_path", []):
            if point.get("click"):
                events.append({"at": float(point["t"]), "name": "mouse_click", "source": f"{item['id']}.cursor"})
    for pile in storyboard.get("coin_piles", []):
        template = pile.get("item") or {}
        sound = template.get("sfx", pile.get("sfx"))
        if sound:
            enter = {"style": "coin", **(template.get("enter") or {})}
            item = {"enter_at": float(pile.get("enter_at", 0)), "enter": enter}
            for index in range(int(pile["count"])):
                item["enter_at"] = float(pile.get("enter_at", 0)) + index * float(pile.get("stagger", 0.06))
                events.append({"at": landing_time(item), "name": sound, "source": f"{pile['id']}_{index}"})
    for tr in storyboard.get("transfers", []):
        if tr.get("sfx"):
            events.append({"at": float(tr.get("at", 0)) + float(tr.get("duration", 0.55)), "name": tr["sfx"], "source": tr.get("id", "transfer")})
    for key in storyboard.get("camera", []):
        if key.get("sfx"):
            events.append({"at": float(key["t"]), "name": key["sfx"], "source": "camera"})
    for ch in storyboard.get("chapters", []):
        stinger = ch.get("stinger")
        if stinger and stinger in SPECS and float(ch.get("start", 0)) >= 0:
            events.append({"at": float(ch.get("start", 0)), "name": stinger, "source": f"{ch.get('id', 'ch')}.stinger", "force": True})
    for cw in storyboard.get("cutaways", []):
        if cw.get("src"):
            validate_media_ref(path, cw["src"], str(cw.get("id", "cutaway")))
    for action in storyboard.get("actions", []):
        if action.get("sfx"):
            events.append({"at": float(action.get("enter_at", 0)), "name": action["sfx"], "source": action.get("target_id", "action")})
    events.sort(key=lambda event: (event["at"], event["name"], event["source"]))
    if sfx_mode == "sparse":
        min_gap = float(meta.get("sfx_min_gap_sec", 4.0))
        filtered: list[dict[str, Any]] = []
        last_at = -1e9
        for ev in events:
            if ev.get("force") or (ev["at"] - last_at) >= min_gap:
                filtered.append(ev)
                last_at = ev["at"]
        return filtered
    return events


def pick_mood_track(mood: str, audio_root: Path | None = None) -> Path | None:
    base = audio_root or (PROJECT_ROOT / "audio")
    folder = base / "bgm" / mood.lower()
    if not folder.is_dir():
        return None
    for p in sorted(folder.iterdir()):
        if p.is_file() and p.suffix.lower() in BGM_EXTS:
            return p
    return None


def pick_room_tone(episode_dir: Path | None = None, audio_root: Path | None = None) -> Path | None:
    base = audio_root or (PROJECT_ROOT / "audio")
    search_dirs = []
    if episode_dir is not None:
        search_dirs.append(episode_dir / "audio")
    search_dirs.append(base / "room_tone")
    for folder in search_dirs:
        if not folder.is_dir():
            continue
        for p in sorted(folder.iterdir()):
            if p.is_file() and p.suffix.lower() in BGM_EXTS and ("room" in p.stem.lower() or "ambience" in p.stem.lower() or folder.name == "room_tone"):
                return p
    return None


def build_bgm_mood_bed(
    ffmpeg: str,
    chapters: list[dict[str, Any]],
    duration: float,
    out_path: Path,
    crossfade_s: float = 2.0,
    audio_root: Path | None = None,
) -> Path | None:
    """Stitch per-chapter mood BGM loops with exact timeline preservation and smooth crossfades.

    Chapters whose mood folder has no track emit an exact-duration silent stereo segment
    so subsequent chapters ALWAYS start at their true timeline timestamp.
    """
    if not chapters:
        return None
    segments: list[tuple[Path | None, float, str]] = []
    missing_moods: list[str] = []
    any_track = False
    for ch in chapters:
        mood = str(ch.get("mood") or "analytical").lower()
        track = pick_mood_track(mood, audio_root=audio_root)
        dur = max(0.5, float(ch.get("duration", 8.0)))
        if track is None:
            if mood not in missing_moods:
                missing_moods.append(mood)
        else:
            any_track = True
        if segments and segments[-1][0] == track:
            segments[-1] = (track, segments[-1][1] + dur, segments[-1][2])
        else:
            segments.append((track, dur, mood))
    if not any_track:
        if missing_moods:
            print(f"WARN: No BGM tracks found for mood(s) {missing_moods}; proceeding without Track 2 BGM.", flush=True)
        return None
    if missing_moods:
        print(
            f"WARN: No BGM track for mood(s) {missing_moods}; inserting timed silence to preserve chapter alignment.",
            flush=True,
        )

    cmd = [ffmpeg, "-y", "-hide_banner", "-loglevel", "warning"]
    parts: list[str] = []
    n = len(segments)
    for i, (track, dur, _mood) in enumerate(segments):
        # Overlap pad only when crossfading into a following segment so total length stays exact.
        pad_out = min(crossfade_s, max(0.1, dur * 0.25)) if (i < n - 1 and segments[i + 1][1] > 0) else 0.0
        seg_len = dur + (min(crossfade_s, max(0.1, segments[i + 1][1] * 0.25)) if i < n - 1 else 0.0)
        if track is None:
            cmd += ["-f", "lavfi", "-t", f"{seg_len:.6f}", "-i", "anullsrc=r=48000:cl=stereo"]
            parts.append(f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo[m{i}]")
        else:
            cmd += ["-stream_loop", "-1", "-t", f"{seg_len:.6f}", "-i", str(track)]
            parts.append(f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo[m{i}]")

    if n == 1:
        parts.append(f"[m0]atrim=duration={duration:.6f}[bgm_final]")
    else:
        prev = "m0"
        for i in range(1, n):
            out_lbl = "bgm" if i == n - 1 else f"x{i}"
            fade = min(crossfade_s, max(0.1, segments[i][1] * 0.25))
            parts.append(f"[{prev}][m{i}]acrossfade=d={fade:.3f}:c1=tri:c2=tri[{out_lbl}]")
            prev = out_lbl
        parts.append(f"[bgm]atrim=duration={duration:.6f}[bgm_final]")

    filt = ";".join(parts)
    cmd += ["-filter_complex", filt, "-map", "[bgm_final]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(out_path)]
    res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        print(f"WARN: BGM mood bed skipped ({res.stderr.strip()})", flush=True)
        return None
    return out_path


def validate_local_asset(storyboard_path: Path, relative_asset: str, item_id: str) -> Path:
    """Keep episode media portable and inside the repository tree."""
    if Path(relative_asset).is_absolute():
        raise ValueError(f"{item_id}.src must be a project-relative asset path: {relative_asset}")
    asset_path = (storyboard_path.parent / relative_asset).resolve()
    try:
        asset_path.relative_to(PROJECT_ROOT.resolve())
    except ValueError as exc:
        raise ValueError(f"{item_id}.src must stay inside the TabletopX project: {relative_asset}") from exc
    if not asset_path.is_file():
        raise FileNotFoundError(f"Storyboard asset not found for {item_id}: {asset_path}")
    return asset_path


def hardware_profile() -> dict[str, int | float]:
    """Return a small, dependency-free snapshot for safe worker sizing."""
    logical_cpus = os.cpu_count() or 1
    total_bytes = available_bytes = 0
    if os.name == "nt":
        import ctypes

        class MemoryStatus(ctypes.Structure):
            _fields_ = [
                ("dwLength", ctypes.c_ulong), ("dwMemoryLoad", ctypes.c_ulong),
                ("ullTotalPhys", ctypes.c_ulonglong), ("ullAvailPhys", ctypes.c_ulonglong),
                ("ullTotalPageFile", ctypes.c_ulonglong), ("ullAvailPageFile", ctypes.c_ulonglong),
                ("ullTotalVirtual", ctypes.c_ulonglong), ("ullAvailVirtual", ctypes.c_ulonglong),
                ("ullAvailExtendedVirtual", ctypes.c_ulonglong),
            ]

        status = MemoryStatus()
        status.dwLength = ctypes.sizeof(status)
        if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status)):
            total_bytes, available_bytes = status.ullTotalPhys, status.ullAvailPhys
    elif hasattr(os, "sysconf"):
        total_bytes = int(os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES"))
        available_bytes = int(os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_AVPHYS_PAGES"))
    return {
        "logical_cpus": logical_cpus,
        "ram_gib": round(total_bytes / 2**30, 2),
        "available_gib": round(available_bytes / 2**30, 2),
        # Chromium and x264 together can be memory hungry. Leave a large
        # reserve for the OS and cap concurrency by currently free RAM.
        "worker_limit": min(logical_cpus, max(1, int(available_bytes / (3 * 2**30)))) if available_bytes else 1,
    }


def hash_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def render_fingerprint(storyboard_path: Path, options: dict[str, Any]) -> str:
    """Invalidate segment caches when content, renderer, assets, or settings change."""
    digest = hashlib.sha256()
    inputs = [
        storyboard_path, Path(__file__),
        PROJECT_ROOT / "engine" / "renderer.html",
        PROJECT_ROOT / "engine" / "renderer.js",
        PROJECT_ROOT / "engine" / "motion.js",
        PROJECT_ROOT / "engine" / "styles.css",
        PROJECT_ROOT / "engine" / "themes" / "themes.js",
    ]
    inputs.extend(sorted((PROJECT_ROOT / "engine" / "plugins").glob("*.js")))
    inputs.extend(sorted((PROJECT_ROOT / "engine" / "textures").glob("*")))
    inputs.extend(sorted((PROJECT_ROOT / "engine" / "fonts").glob("*.woff2")))
    storyboard = compile_chaptered_for_render(json.loads(storyboard_path.read_text(encoding="utf-8")))
    sourced_items = list(storyboard.get("items", [])) + list(storyboard.get("cutaways", [])) + [pile.get("item") or {} for pile in storyboard.get("coin_piles", [])]
    for item in sourced_items:
        src = item.get("src")
        if src:
            resolved = validate_media_ref(storyboard_path, src, str(item.get("id", "asset")))
            if resolved is not None:
                inputs.append(resolved)
    for path in inputs:
        if path.is_file():
            digest.update(path.relative_to(PROJECT_ROOT).as_posix().encode("utf-8"))
            digest.update(b"\0")
            digest.update(bytes.fromhex(hash_file(path)))
    digest.update(json.dumps(options, sort_keys=True, separators=(",", ":")).encode("utf-8"))
    return digest.hexdigest()


def build_segment_command(ffmpeg: str, output: Path, fps: int, frame_count: int, draft: bool, preset: str, threads: int) -> list[str]:
    """Encode one independently decodable, video-only MP4 segment."""
    # Draft mode already renders at native 1280x720 in Chromium; no Lanczos rescale needed.
    video_filter = "scale=iw:ih:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p"
    crf = "24" if draft else "18"
    encoder_preset = "ultrafast" if draft else preset
    return [
        ffmpeg, "-y", "-hide_banner", "-loglevel", "warning", "-f", "image2pipe", "-vcodec", "mjpeg",
        "-framerate", str(fps), "-i", "pipe:0", "-an", "-frames:v", str(frame_count), "-vf", video_filter,
        "-c:v", "libx264", "-preset", encoder_preset, "-crf", crf, "-threads", str(threads), "-pix_fmt", "yuv420p",
        "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        # Segments are local intermediates; faststart relocation is only useful
        # for the final delivery, where it is applied once during the mux.
        "-video_track_timescale", "60000", str(output),
    ]


def verify_video_segment(path: Path, expected_frames: int, width: int, height: int, fps: int, ffprobe: str | None = None) -> dict[str, Any]:
    probe = ffprobe or shutil.which("ffprobe")
    if not probe:
        raise FileNotFoundError("FFprobe is missing from PATH; cannot verify a segment.")
    result = subprocess.run(
        [probe, "-v", "error", "-count_frames", "-show_entries", "stream=codec_type,codec_name,width,height,pix_fmt,avg_frame_rate,nb_read_frames", "-of", "json", str(path)],
        capture_output=True, text=True, check=True,
    )
    metadata = json.loads(result.stdout)
    video = next((stream for stream in metadata.get("streams", []) if stream.get("codec_type") == "video"), None)
    if not video or video.get("codec_name") != "h264" or video.get("pix_fmt") != "yuv420p":
        raise RuntimeError(f"Invalid segment video stream: {path}")
    if (int(video.get("width", 0)), int(video.get("height", 0))) != (width, height):
        raise RuntimeError(f"Unexpected segment dimensions in {path}")
    if video.get("avg_frame_rate") != f"{fps}/1" or int(video.get("nb_read_frames", 0)) != expected_frames:
        raise RuntimeError(f"Unexpected segment cadence/frame count in {path}: {video.get('avg_frame_rate')} / {video.get('nb_read_frames')}")
    return video


def write_manifest(path: Path, manifest: dict[str, Any]) -> None:
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    os.replace(temporary, path)


def cache_record_is_valid(record: dict[str, Any] | None, path: Path, segment: dict[str, int], width: int, height: int, fps: int) -> bool:
    if not record or not path.is_file() or path.stat().st_size != int(record.get("size", -1)):
        return False
    try:
        verify_video_segment(path, segment["frames"], width, height, fps)
        return hash_file(path) == record.get("sha256")
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
        return False


def render_segment_batch(
    segments: list[dict[str, int]], cache_dir: Path, manifest: dict[str, Any], manifest_path: Path,
    manifest_lock: threading.Lock, storyboard_path: Path, meta: dict[str, Any], fps: int, draft: bool,
    preset: str, threads: int, ffmpeg: str, browser_executable: str,
) -> None:
    """Render a lane of segments with one browser per worker to cap startup overhead."""
    if not segments:
        return
    server, _thread = make_local_server()
    try:
        with sync_playwright() as pw:
            launch_args = [
                "--disable-dev-shm-usage",
                "--disable-background-timer-throttling",
                "--disable-renderer-backgrounding",
                "--font-render-hinting=none",
            ]
            browser = pw.chromium.launch(headless=True, executable_path=browser_executable, args=launch_args)
            try:
                cap_w = 1280 if draft else int(meta["width"])
                cap_h = 720 if draft else int(meta["height"])
                view_scale = (cap_w / float(meta["width"])) if draft else 1.0
                page = open_page(browser, build_renderer_url(server, storyboard_path, False, scale=view_scale), cap_w, cap_h, False)
                cdp = page.context.new_cdp_session(page)
                for segment in segments:
                    number, start, count = segment["index"], segment["start"], segment["frames"]
                    final_path = cache_dir / f"segment_{number:05d}_{start:09d}_{count:07d}.mp4"
                    temporary = final_path.with_name(final_path.stem + ".partial.mp4")
                    log_path = final_path.with_suffix(".ffmpeg.log")
                    command = build_segment_command(ffmpeg, temporary, fps, count, draft, preset, threads)
                    proc: subprocess.Popen[bytes] | None = None
                    started = time.perf_counter()
                    capture_seconds = 0.0
                    pipe_seconds = 0.0
                    try:
                        with log_path.open("wb") as log_file:
                            proc = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=log_file)
                            assert proc.stdin is not None
                            for local_frame in range(count):
                                absolute_frame = start + local_frame
                                capture_started = time.perf_counter()
                                page.evaluate("args => window.__renderFrame(args.frame, args.fps)", {"frame": absolute_frame, "fps": fps})
                                shot = cdp.send("Page.captureScreenshot", {"format": "jpeg", "quality": 92, "fromSurface": True})
                                jpeg = base64.b64decode(shot["data"])
                                capture_seconds += time.perf_counter() - capture_started
                                pipe_started = time.perf_counter()
                                proc.stdin.write(jpeg)
                                pipe_seconds += time.perf_counter() - pipe_started
                                if local_frame % max(1, fps * 5) == 0:
                                    print(f"Capture frame {absolute_frame + 1} ({absolute_frame / fps:.1f}s)", flush=True)
                            proc.stdin.close()
                            return_code = proc.wait()
                        if return_code != 0:
                            raise RuntimeError(f"FFmpeg segment {number} failed with exit code {return_code}; see {log_path}")
                        verify_video_segment(temporary, count, 1280 if draft else int(meta["width"]), 720 if draft else int(meta["height"]), fps)
                        os.replace(temporary, final_path)
                        record = {"index": number, "start": start, "frames": count, "file": final_path.name, "size": final_path.stat().st_size, "sha256": hash_file(final_path)}
                        with manifest_lock:
                            manifest["segments"][str(number)] = record
                            write_manifest(manifest_path, manifest)
                        log_path.unlink(missing_ok=True)
                        elapsed = time.perf_counter() - started
                        print(
                            f"Segment {number + 1} complete ({count} frames, {elapsed:.1f}s; "
                            f"browser capture {capture_seconds:.1f}s, FFmpeg pipe wait {pipe_seconds:.1f}s)", flush=True,
                        )
                    except Exception:
                        if proc is not None and proc.poll() is None:
                            with contextlib.suppress(Exception):
                                proc.stdin.close() if proc.stdin else None
                            proc.kill()
                            proc.wait()
                        temporary.unlink(missing_ok=True)
                        raise
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


def mix_foley_track(events: list[dict[str, Any]], sfx_dir: Path, output: Path, duration: float, chunk_seconds: int = 5, gain_db: float = -24.0) -> None:
    """Mix all cue instances to one bounded-memory PCM bus instead of one FFmpeg input per cue."""
    sample_rate = 48_000
    total_samples = int(round(duration * sample_rate))
    sound_data: dict[str, np.ndarray] = {}
    for name in sorted({event["name"] for event in events}):
        source = sfx_dir / f"{name}.wav"
        with wave.open(str(source), "rb") as wav:
            if (wav.getnchannels(), wav.getsampwidth(), wav.getframerate(), wav.getcomptype()) != (1, 2, sample_rate, "NONE"):
                raise ValueError(f"Expected 48 kHz 16-bit mono PCM for {source}")
            sound_data[name] = np.frombuffer(wav.readframes(wav.getnframes()), dtype="<i2").astype(np.float32) / 32768.0
    scheduled = [
        (int(round(float(event["at"]) * sample_rate)), sound_data[event["name"]])
        for event in events if 0 <= float(event["at"]) < duration and len(sound_data[event["name"]])
    ]
    scheduled.sort(key=lambda event: event[0])
    output.parent.mkdir(parents=True, exist_ok=True)
    block_size = sample_rate * chunk_seconds
    next_event, active = 0, []
    gain = 10 ** (gain_db / 20)
    with wave.open(str(output), "wb") as wav:
        wav.setnchannels(2)
        wav.setsampwidth(2)
        wav.setframerate(sample_rate)
        for block_start in range(0, total_samples, block_size):
            block_end = min(total_samples, block_start + block_size)
            while next_event < len(scheduled) and scheduled[next_event][0] < block_end:
                active.append(scheduled[next_event])
                next_event += 1
            active = [(start, samples) for start, samples in active if start + len(samples) > block_start]
            mixed = np.zeros((block_end - block_start, 2), dtype=np.float32)
            for start, samples in active:
                source_start = max(0, block_start - start)
                source_end = min(len(samples), block_end - start)
                target_start = max(0, start - block_start)
                target_end = target_start + source_end - source_start
                if source_end > source_start:
                    mixed[target_start:target_end, :] += samples[source_start:source_end, None] * gain
            pcm = (np.clip(mixed, -1.0, 0.999969) * 32768.0).astype("<i2")
            wav.writeframes(pcm.tobytes())


def write_concat_list(path: Path, segment_paths: list[Path]) -> None:
    lines = []
    for segment in segment_paths:
        escaped = segment.resolve().as_posix().replace("'", "\\'")
        lines.append(f"file '{escaped}'")
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def _item_solo_duration(item: dict[str, Any], start_local: float) -> float:
    dur = max(0.0, float(item.get("duration", 0.0) or 0.0))
    if dur > 0:
        return dur
    if item.get("exit_at") is not None:
        exit_local = float(item.get("exit_at", 0.0) or 0.0)
        if exit_local > start_local:
            return exit_local - start_local
    return 0.0


def collect_solo_audio_items(storyboard: dict[str, Any]) -> list[dict[str, Any]]:
    """Collect global solo-audio clip specs ({start, end, src, media_start, volume_db}) for soloAudio=true items."""
    items_out: list[dict[str, Any]] = []
    meta_duration = float((storyboard.get("meta") or {}).get("duration", 0.0) or 0.0)
    chapters = storyboard.get("chapters") or []
    has_uncompiled_items = any(isinstance(ch.get("items"), list) and ch.get("items") for ch in chapters)

    def _push(item: dict[str, Any], offset: float, limit: float) -> None:
        if not item.get("soloAudio"):
            return
        start_local = max(0.0, float(item.get("enter_at", 0.0) or 0.0))
        start = offset + start_local
        dur = _item_solo_duration(item, start_local)
        if dur > 0:
            end = min(limit, start + dur) if limit > 0 else start + dur
        else:
            end = limit if limit > 0 else start
        if end > start:
            items_out.append({
                "id": str(item.get("id", "solo_clip")),
                "start": round(start, 3),
                "end": round(end, 3),
                "src": str(item.get("src") or "").strip(),
                "media_start": max(0.0, float(item.get("media_start", 0.0) or 0.0)),
                "volume_db": float(item.get("soloVolumeDb", 0.0) or 0.0),
            })

    if has_uncompiled_items:
        offset = 0.0
        for chapter in chapters:
            ch_dur = float(chapter.get("duration", 0.0))
            limit = min(offset + ch_dur, meta_duration) if meta_duration > 0 else offset + ch_dur
            for item in chapter.get("items", []):
                _push(item, offset, limit)
            offset += ch_dur
    else:
        for item in storyboard.get("items", []):
            _push(item, 0.0, meta_duration)

    items_out.sort(key=lambda w: (w["start"], w["end"]))
    return items_out


def collect_solo_audio_windows(storyboard: dict[str, Any]) -> list[tuple[float, float]]:
    """Collect global (start, end) windows for items with soloAudio=true so beds/SFX mute cleanly."""
    return [(it["start"], it["end"]) for it in collect_solo_audio_items(storyboard)]


def has_audio_stream(path: Path, ffprobe: str | None = None) -> bool:
    """Return True if the media file contains at least one decodable audio stream."""
    probe = ffprobe or shutil.which("ffprobe")
    if not probe or not path.is_file():
        return False
    res = subprocess.run(
        [probe, "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=codec_type", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=False,
    )
    return res.returncode == 0 and "audio" in res.stdout.lower()


def _mute_expr(windows: list[tuple[float, float]] | None, fade_s: float = 0.12) -> str:
    if not windows:
        return ""
    gains = []
    for s, e in windows:
        f = max(0.02, min(fade_s, (e - s) * 0.25))
        if f > 0.02:
            g = (
                f"if(lt(t,{s - f:.3f}),1,"
                f"if(lt(t,{s:.3f}),({s:.3f}-t)/{f:.3f},"
                f"if(lte(t,{e:.3f}),0,"
                f"if(lt(t,{e + f:.3f}),(t-{e:.3f})/{f:.3f},1))))"
            )
        else:
            g = f"if(between(t,{s:.3f},{e:.3f}),0,1)"
        gains.append(g)
    expr = gains[0] if len(gains) == 1 else f"min({','.join(gains)})" if len(gains) == 2 else "*".join(f"({g})" for g in gains)
    return f",volume='{expr}':eval=frame"


def build_delivery_command(
    ffmpeg: str, concat_list: Path, foley: Path, output: Path, duration: float,
    frame_count: int, voiceover: Path | None, bgm_bed: Path | None = None, room_tone: Path | None = None,
    mute_windows: list[tuple[float, float]] | None = None,
    solo_clips: list[dict[str, Any]] | None = None,
) -> list[str]:
    mute = _mute_expr(mute_windows)
    command = [ffmpeg, "-y", "-hide_banner", "-loglevel", "warning", "-f", "concat", "-safe", "0", "-i", str(concat_list), "-i", str(foley)]
    filters = [f"[1:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=duration={duration:.6f}{mute}[foley]"]
    mix_inputs = ["[foley]"]
    idx = 2

    vo_label = None
    if voiceover is not None:
        if not voiceover.is_file():
            raise FileNotFoundError(f"Voiceover not found: {voiceover}")
        command += ["-i", str(voiceover)]
        # Track 1: normalize narration toward -14 LUFS broadcast loudness (safety mute during soloAudio windows)
        filters.append(f"[{idx}:a]aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-14:TP=-1.5:LRA=11,apad=pad_dur={duration:.6f},atrim=duration={duration:.6f}{mute}[voice_raw]")
        if bgm_bed is not None and bgm_bed.is_file():
            filters.append("[voice_raw]asplit=2[voice][voice_sc]")
            vo_label = "[voice_sc]"
        else:
            filters.append("[voice_raw]anull[voice]")
        mix_inputs.append("[voice]")
        idx += 1

    if bgm_bed is not None and bgm_bed.is_file():
        command += ["-i", str(bgm_bed)]
        # Track 2: gentle documentary bed (-18 dB gap ceiling, ~-32 to -34 dB under speech)
        if vo_label:
            filters.append(f"[{idx}:a]aresample=48000,aformat=channel_layouts=stereo,lowpass=f=4800,volume=-18dB,atrim=duration={duration:.6f}[bgm_in]")
            filters.append(f"[bgm_in]{vo_label}sidechaincompress=threshold=0.018:ratio=5.2:attack=80:release=720:knee=6:makeup=1{mute}[bgm]")
        else:
            filters.append(f"[{idx}:a]aresample=48000,aformat=channel_layouts=stereo,lowpass=f=4800,volume=-22dB,atrim=duration={duration:.6f}{mute}[bgm]")
        mix_inputs.append("[bgm]")
        idx += 1

    if room_tone is not None and room_tone.is_file():
        command += ["-stream_loop", "-1", "-t", f"{duration:.6f}", "-i", str(room_tone)]
        # Track 4: subtle ambient room tone (-32 dB)
        filters.append(f"[{idx}:a]aresample=48000,aformat=channel_layouts=stereo,volume=-32dB,atrim=duration={duration:.6f}{mute}[room]")
        mix_inputs.append("[room]")
        idx += 1

    # Track 5+: real documentary cutaway clip voices (normalized -14 LUFS, delayed to exact insert point)
    for k, clip in enumerate(solo_clips or []):
        clip_path = Path(clip["path"])
        if not clip_path.is_file():
            continue
        start_s = max(0.0, float(clip["start"]))
        end_s = min(duration, float(clip["end"]))
        clip_dur = end_s - start_s
        if clip_dur <= 0.05:
            continue
        media_start = max(0.0, float(clip.get("media_start", 0.0)))
        vol_db = float(clip.get("volume_db", 0.0))
        fade_in = min(0.06, clip_dur * 0.15)
        fade_out = min(0.08, clip_dur * 0.15)
        fade_out_st = max(0.0, clip_dur - fade_out)
        delay_ms = int(round(start_s * 1000.0))
        vol_filter = f",volume={vol_db:.2f}dB" if abs(vol_db) > 0.05 else ""
        label = f"solo_{k}"
        command += ["-i", str(clip_path)]
        # Prepped documentary clips are already normalized to -14 LUFS during prep; avoid single-pass loudnorm buffering lag on short inserts.
        filters.append(
            f"[{idx}:a]atrim=start={media_start:.6f}:duration={clip_dur:.6f},asetpts=PTS-STARTPTS,"
            f"aresample=48000,aformat=channel_layouts=stereo{vol_filter},"
            f"afade=t=in:st=0:d={fade_in:.3f},afade=t=out:st={fade_out_st:.3f}:d={fade_out:.3f},"
            f"adelay={delay_ms}|{delay_ms},apad=pad_dur={duration:.6f},atrim=duration={duration:.6f}[{label}]"
        )
        mix_inputs.append(f"[{label}]")
        idx += 1

    if len(mix_inputs) == 1:
        filters.append("[foley]anull[aout]")
    else:
        filters.append(f"{''.join(mix_inputs)}amix=inputs={len(mix_inputs)}:duration=first:normalize=0,atrim=duration={duration:.6f}[aout]")

    command += [
        "-filter_complex", ";".join(filters), "-map", "0:v:0", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
        "-ar", "48000", "-ac", "2", "-frames:v", str(frame_count), "-movflags", "+faststart", str(output),
    ]
    return command


@contextlib.contextmanager
def output_lock(path: Path):
    """Prevent two renders from mutating the same output/cache at once."""
    path.parent.mkdir(parents=True, exist_ok=True)
    handle = path.open("a+b")
    try:
        if path.stat().st_size == 0:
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
            raise RuntimeError(f"Another render currently owns {path.parent}") from exc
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


def make_local_server() -> tuple[http.server.ThreadingHTTPServer, threading.Thread]:
    handler = functools.partial(QuietHandler, directory=str(PROJECT_ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    server.daemon_threads = True
    thread = threading.Thread(target=server.serve_forever, name="tabletopx-http", daemon=True)
    thread.start()
    return server, thread


def open_page(browser: Browser, url: str, width: int, height: int, is_live: bool) -> Page:
    page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
    page.goto(url, wait_until="load")
    page.wait_for_function("window.__tabletopxReady === true && typeof window.__renderFrame === 'function'", timeout=30_000)
    page.evaluate("() => document.fonts.ready")
    return page


def build_renderer_url(server: http.server.ThreadingHTTPServer, storyboard_path: Path, live: bool, scale: float = 1.0) -> str:
    port = server.server_address[1]
    relative = storyboard_path.resolve().relative_to(PROJECT_ROOT.resolve()).as_posix()
    url = f"http://127.0.0.1:{port}{RENDERER_URL_PATH}?storyboard={quote('/' + relative)}"
    if live:
        url += "&live=1"
    if abs(scale - 1.0) > 1e-4:
        url += f"&scale={scale:.7f}"
    return url


def verify_delivery(path: Path, width: int, height: int, fps: int, duration: float, ffprobe: str | None = None) -> dict[str, Any]:
    probe = ffprobe or shutil.which("ffprobe")
    if not probe:
        raise FileNotFoundError("FFprobe is missing from PATH; cannot verify the delivery.")
    result = subprocess.run(
        [probe, "-v", "error", "-count_frames", "-show_entries", "stream=codec_type,codec_name,width,height,pix_fmt,avg_frame_rate,nb_read_frames,sample_rate", "-show_entries", "format=duration", "-of", "json", str(path)],
        capture_output=True,
        text=True,
        check=True,
    )
    metadata = json.loads(result.stdout)
    video = next((stream for stream in metadata.get("streams", []) if stream.get("codec_type") == "video"), None)
    audio = next((stream for stream in metadata.get("streams", []) if stream.get("codec_type") == "audio"), None)
    if video is None or audio is None:
        raise RuntimeError("Delivery must contain both H.264 video and AAC foley audio.")
    if video.get("codec_name") != "h264" or video.get("pix_fmt") != "yuv420p":
        raise RuntimeError(f"Unexpected video encoding: {video.get('codec_name')} / {video.get('pix_fmt')}")
    if int(video.get("width", 0)) != width or int(video.get("height", 0)) != height:
        raise RuntimeError(f"Unexpected dimensions: {video.get('width')}×{video.get('height')}")
    if video.get("avg_frame_rate") != f"{fps}/1" or int(video.get("nb_read_frames", 0)) != round(duration * fps):
        raise RuntimeError(f"Unexpected frame rate/count: {video.get('avg_frame_rate')} / {video.get('nb_read_frames')}")
    if audio.get("codec_name") != "aac" or int(audio.get("sample_rate", 0)) != 48_000:
        raise RuntimeError(f"Unexpected audio encoding: {audio.get('codec_name')} / {audio.get('sample_rate')} Hz")
    actual_duration = float(metadata.get("format", {}).get("duration", 0))
    if abs(actual_duration - duration) > 0.035:
        raise RuntimeError(f"Expected {duration:.3f}s, got {actual_duration:.3f}s")
    return {"video": video, "audio": audio, "duration": actual_duration}


def capture_keyframes(storyboard: dict[str, Any], storyboard_path: Path, seconds: list[float], out_dir: Path, browser_executable: str | None) -> None:
    meta = storyboard["meta"]
    duration = float(meta["duration"])
    fps = int(meta["fps"])
    out_dir.mkdir(parents=True, exist_ok=True)
    executable = browser_path(browser_executable)
    server, _thread = make_local_server()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True, executable_path=executable)
            try:
                page = open_page(browser, build_renderer_url(server, storyboard_path, False), int(meta["width"]), int(meta["height"]), False)
                for seconds_at in seconds:
                    if seconds_at < 0 or seconds_at > duration:
                        raise ValueError(f"Keyframe time {seconds_at}s is outside 0–{duration}s")
                    frame = min(round(seconds_at * fps), round(duration * fps) - 1)
                    page.evaluate("args => window.__renderFrame(args.frame, args.fps)", {"frame": frame, "fps": fps})
                    output = out_dir / f"keyframe_{seconds_at:05.2f}s_f{frame:04d}.png"
                    page.locator("#viewport").screenshot(path=str(output), type="png", animations="disabled")
                    print(f"Keyframe {seconds_at:.2f}s -> {output}", flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


def show_live(storyboard: dict[str, Any], storyboard_path: Path, browser_executable: str | None) -> None:
    meta = storyboard["meta"]
    executable = browser_path(browser_executable)
    server, _thread = make_local_server()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=False, executable_path=executable)
            page = open_page(browser, build_renderer_url(server, storyboard_path, True), int(meta["width"]), int(meta["height"]), False)
            print("Interactive preview is open. Press Enter here to close it.", flush=True)
            try:
                input()
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


def render_video(
    storyboard: dict[str, Any], storyboard_path: Path, output: Path, draft: bool, voiceover: Path | None,
    browser_executable: str | None, segment_seconds: float, requested_workers: int | None,
    resume: bool, preset: str, audio_root: Path | None = None,
    strict: bool = False, allow_silent_preview: bool = False,
) -> None:
    meta = storyboard["meta"]
    duration = float(meta["duration"])
    full_fps = int(meta["fps"])
    fps = 30 if draft else full_fps
    frame_count = int(round(duration * fps))
    if strict and voiceover is None:
        raise ValueError("--strict requires --voiceover (missing Track 1 narration).")
    if not draft and voiceover is None and not allow_silent_preview:
        print("WARN: Rendering without --voiceover (Track 1 narration omitted). Pass --strict to require narration or --allow-silent-preview to silence this warning.", flush=True)
    output.parent.mkdir(parents=True, exist_ok=True)
    with output_lock(output.parent / ".tabletopx-render.lock"):
        started = time.perf_counter()
        if voiceover is not None and not voiceover.is_file():
            raise FileNotFoundError(f"Voiceover not found: {voiceover}")
        profile = hardware_profile()
        max_workers = int(profile["worker_limit"])
        workers = max_workers if requested_workers is None else requested_workers
        if workers < 1 or workers > max_workers:
            raise ValueError(f"Requested {workers} workers; this run supports 1–{max_workers} from {profile['available_gib']:.2f} GiB currently free RAM and {profile['logical_cpus']} logical CPUs.")
        if segment_seconds < 1:
            raise ValueError("--segment-seconds must be at least one second")
        segment_frames = max(1, int(round(segment_seconds * fps)))
        segments = [
            {"index": number, "start": start, "frames": min(segment_frames, frame_count - start)}
            for number, start in enumerate(range(0, frame_count, segment_frames))
        ]
        delivery_width = 1280 if draft else int(meta["width"])
        delivery_height = 720 if draft else int(meta["height"])
        options = {"fps": fps, "width": delivery_width, "height": delivery_height, "draft": draft, "preset": "ultrafast" if draft else preset, "crf": 24 if draft else 18, "segment_frames": segment_frames}
        fingerprint = render_fingerprint(storyboard_path, options)
        cache_dir = output.parent / ".tabletopx-segments" / fingerprint[:20]
        cache_dir.mkdir(parents=True, exist_ok=True)
        manifest_path = cache_dir / "manifest.json"
        try:
            previous = json.loads(manifest_path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            previous = {}
        if resume and previous.get("schema") == 1 and previous.get("fingerprint") == fingerprint:
            manifest = previous
        else:
            manifest = {"schema": 1, "fingerprint": fingerprint, "options": options, "frame_count": frame_count, "fps": fps, "segments": {}}
        manifest_lock = threading.Lock()
        if not resume:
            manifest["segments"] = {}
            write_manifest(manifest_path, manifest)

        ffmpeg = shutil.which("ffmpeg")
        if not ffmpeg:
            raise FileNotFoundError("FFmpeg is missing from PATH")
        if not shutil.which("ffprobe"):
            raise FileNotFoundError("FFprobe is missing from PATH; install an FFmpeg build that includes it.")
        executable = browser_path(browser_executable)
        sfx_dir = PROJECT_ROOT / "engine" / "sfx"
        ensure_library(sfx_dir)
        events = collect_audio_events(storyboard)
        print(
            f"Render profile: {profile['logical_cpus']} logical CPUs, {profile['ram_gib']:.2f} GiB RAM, "
            f"{profile['available_gib']:.2f} GiB free; using {workers} worker(s), {len(segments)} segment(s) of about {segment_seconds:g}s, "
            f"libx264/{'ultrafast' if draft else preset}.", flush=True,
        )

        pending: list[dict[str, int]] = []
        for segment in segments:
            record = manifest.get("segments", {}).get(str(segment["index"]))
            filename = record.get("file", "") if isinstance(record, dict) else ""
            segment_path = cache_dir / filename if filename and Path(filename).name == filename else cache_dir / "__invalid__"
            if not cache_record_is_valid(record, segment_path, segment, delivery_width, delivery_height, fps):
                pending.append(segment)
        print(f"Cache: {len(segments) - len(pending)} verified segment(s) reusable; {len(pending)} need rendering.", flush=True)

        if pending:
            lanes = [pending[index::workers] for index in range(workers)]
            threads_per_encoder = max(1, int(profile["logical_cpus"]) // workers)
            with concurrent.futures.ThreadPoolExecutor(max_workers=workers, thread_name_prefix="tabletopx-segment") as pool:
                futures = [
                    pool.submit(render_segment_batch, lane, cache_dir, manifest, manifest_path, manifest_lock, storyboard_path, meta, fps, draft, preset, threads_per_encoder, ffmpeg, executable)
                    for lane in lanes if lane
                ]
                errors = []
                for future in concurrent.futures.as_completed(futures):
                    try:
                        future.result()
                    except Exception as exc:
                        errors.append(exc)
                if errors:
                    raise RuntimeError(f"{len(errors)} segment worker(s) failed; completed segments are cached for resume. First error: {errors[0]}") from errors[0]

        segment_paths = []
        for segment in segments:
            record = manifest.get("segments", {}).get(str(segment["index"]))
            if not record or Path(record.get("file", "")).name != record.get("file"):
                raise RuntimeError(f"Segment {segment['index']} did not commit to the render manifest")
            segment_path = cache_dir / record["file"]
            if not cache_record_is_valid(record, segment_path, segment, delivery_width, delivery_height, fps):
                raise RuntimeError(f"Segment {segment['index']} failed its final cache validation")
            segment_paths.append(segment_path)

        concat_list = cache_dir / "concat.txt"
        write_concat_list(concat_list, segment_paths)
        foley_path = cache_dir / "foley_mix.wav"
        sfx_gain_db = float((storyboard.get("meta") or {}).get("sfx_gain_db", -24.0))
        mix_foley_track(events, sfx_dir, foley_path, duration, gain_db=sfx_gain_db)
        bgm_bed_path = build_bgm_mood_bed(ffmpeg, storyboard.get("chapters", []), duration, cache_dir / "bgm_mood_bed.wav", audio_root=audio_root)
        room_tone_path = pick_room_tone(storyboard_path.parent, audio_root=audio_root)
        temporary_output = output.with_name(output.stem + ".partial" + output.suffix)
        log_path = output.with_suffix(".ffmpeg.log")
        solo_items = collect_solo_audio_items(storyboard)
        solo_windows = [(it["start"], it["end"]) for it in solo_items]
        solo_clips: list[dict[str, Any]] = []
        for it in solo_items:
            if not it.get("src") or is_remote_url(it["src"]) or it["src"].lower().startswith("data:"):
                continue
            resolved = validate_local_asset(storyboard_path, it["src"], it["id"])
            if has_audio_stream(resolved):
                solo_clips.append({**it, "path": resolved})
        if solo_windows:
            print(f"Solo audio mute windows (VO/BGM/foley/room faded out): {solo_windows}")
        if solo_clips:
            print(f"Solo cutaway clip voices mixed (-14 LUFS): {[(c['id'], c['start'], c['end'], Path(c['path']).name) for c in solo_clips]}")
        command = build_delivery_command(
            ffmpeg, concat_list, foley_path, temporary_output, duration, frame_count,
            voiceover, bgm_bed_path, room_tone_path, solo_windows, solo_clips=solo_clips,
        )
        try:
            with log_path.open("wb") as log_file:
                result = subprocess.run(command, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=log_file)
            if result.returncode != 0:
                raise RuntimeError(f"FFmpeg delivery mux failed with exit code {result.returncode}; see {log_path}")
            probe = verify_delivery(temporary_output, delivery_width, delivery_height, fps, duration)
            os.replace(temporary_output, output)
            log_path.unlink(missing_ok=True)
        except Exception:
            temporary_output.unlink(missing_ok=True)
            raise
        try:
            from export_subs import write_exports

            srt_path, chapters_path = write_exports(storyboard_path, output.with_suffix(""))
            print(f"Exported subtitles -> {srt_path} | chapters -> {chapters_path}", flush=True)
        except Exception as exc:
            print(f"WARN: subtitle export skipped: {exc}", flush=True)
        elapsed = time.perf_counter() - started
        speed = duration / elapsed if elapsed else 0
        print(
            f"Verified {frame_count} frames at {fps} fps, {delivery_width}×{delivery_height}, {probe['duration']:.3f}s H.264/AAC: "
            f"{output} ({output.stat().st_size} bytes). Wall time {elapsed:.1f}s ({speed:.2f}× realtime). Segments retained at {cache_dir}.", flush=True,
        )


def parse_seconds(value: str) -> list[float]:
    try:
        return [float(token.strip()) for token in value.split(",") if token.strip()]
    except ValueError as exc:
        raise argparse.ArgumentTypeError("Use comma-separated seconds, for example 1.5,4.5,7.6") from exc


def main() -> None:
    parser = argparse.ArgumentParser(description="Render deterministic TabletopX storyboards with resumable, memory-aware segments.")
    parser.add_argument("--storyboard", type=Path, required=True)
    parser.add_argument("--out", type=Path, default=None)
    parser.add_argument("--draft", action="store_true")
    parser.add_argument("--live", action="store_true")
    parser.add_argument("--keyframes", type=parse_seconds)
    parser.add_argument("--out-dir", type=Path, default=None)
    parser.add_argument("--voiceover", type=Path, default=None, help="Track 1 narration audio (.wav/.mp3/.m4a).")
    parser.add_argument("--audio-root", type=Path, default=None, help="Optional root containing bgm/<mood>/ and room_tone/ (default: engine project audio/).")
    parser.add_argument("--strict", action="store_true", help="Fail if --voiceover is omitted.")
    parser.add_argument("--allow-silent-preview", action="store_true", help="Suppress missing-voiceover warning for silent preview renders.")
    parser.add_argument("--browser-executable", type=str, default=None)
    parser.add_argument("--segment-seconds", type=float, default=20.0, help="Approximate duration of each independently rendered segment (default: 20).")
    parser.add_argument("--workers", type=int, default=None, help="Parallel segment workers; defaults to the current free-RAM/CPU limit.")
    parser.add_argument("--preset", choices=("ultrafast", "superfast", "veryfast", "faster", "fast", "medium", "slow"), default="medium", help="libx264 speed/quality preset for full renders (default: medium).")
    parser.add_argument("--no-resume", action="store_true", help="Re-render all segments, even if matching verified segments are cached.")
    args = parser.parse_args()

    storyboard_path = args.storyboard if args.storyboard.is_absolute() else PROJECT_ROOT / args.storyboard
    storyboard_path = storyboard_path.resolve()
    if not storyboard_path.is_file():
        raise FileNotFoundError(f"Storyboard not found: {storyboard_path}")
    storyboard = load_storyboard(storyboard_path)
    voiceover = args.voiceover
    if voiceover is not None and not voiceover.is_absolute():
        voiceover = PROJECT_ROOT / voiceover

    audio_root = args.audio_root
    if audio_root is not None:
        audio_root = (audio_root if audio_root.is_absolute() else (PROJECT_ROOT / audio_root)).resolve()
    if args.live:
        show_live(storyboard, storyboard_path, args.browser_executable)
    elif args.keyframes is not None:
        output_dir = args.out_dir or (storyboard_path.parent / "output" / "qa")
        if not output_dir.is_absolute():
            output_dir = PROJECT_ROOT / output_dir
        capture_keyframes(storyboard, storyboard_path, args.keyframes, output_dir, args.browser_executable)
    else:
        output = args.out or (storyboard_path.parent / "output" / ("draft.mp4" if args.draft else "preview.mp4"))
        if not output.is_absolute():
            output = PROJECT_ROOT / output
        render_video(
            storyboard, storyboard_path, output.resolve(), args.draft, voiceover, args.browser_executable,
            args.segment_seconds, args.workers, not args.no_resume, args.preset,
            audio_root=audio_root, strict=args.strict, allow_silent_preview=args.allow_silent_preview,
        )


if __name__ == "__main__":
    main()
