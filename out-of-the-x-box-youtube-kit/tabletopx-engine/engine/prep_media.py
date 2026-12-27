"""FFmpeg fast-seek video pre-normalizer for TabletopX (CFR 60fps, short GOP).

Converts user-supplied or Antigravity-fetched videos in `media/` or `input/` to
constant frame rate 60fps H.264 yuv420p with `-g 15` keyframes so Playwright's
async `video.currentTime` frame barrier stays instantaneous and frame-accurate
on Windows 11.
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
from pathlib import Path


VIDEO_EXTS = {".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"}


def normalize_video(src: Path, dst: Path, fps: int = 60, gop: int = 15, max_height: int = 1080) -> None:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise FileNotFoundError("FFmpeg is missing from PATH; cannot normalize video clips.")
    dst.parent.mkdir(parents=True, exist_ok=True)
    tmp = dst.with_name(dst.stem + ".norm_tmp.mp4")
    vf = f"fps={fps},scale=-2:'min({max_height},ih)':flags=lanczos,format=yuv420p"
    cmd = [
        ffmpeg, "-y", "-hide_banner", "-loglevel", "warning",
        "-i", str(src),
        "-vf", vf,
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
        "-g", str(gop), "-keyint_min", str(gop), "-sc_threshold", "0",
        "-vsync", "cfr", "-r", str(fps),
        "-an",  # TabletopX manages its own 4-track audio bus
        "-movflags", "+faststart",
        str(tmp),
    ]
    res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        tmp.unlink(missing_ok=True)
        raise RuntimeError(f"FFmpeg normalize failed for {src.name}: {res.stderr.strip()}")
    tmp.replace(dst)
    print(f"Normalized CFR {fps}fps / -g {gop}: {src.name} -> {dst}")


def prep_episode_media(episode_dir: Path, fps: int = 60, gop: int = 15, force: bool = False) -> list[Path]:
    media_dir = episode_dir / "media"
    input_dir = episode_dir / "input"
    outputs: list[Path] = []
    sources: list[Path] = []
    for folder in (input_dir, media_dir):
        if folder.is_dir():
            for path in sorted(folder.iterdir()):
                if path.is_file() and path.suffix.lower() in VIDEO_EXTS and not path.stem.endswith("_cfr60"):
                    sources.append(path)
    for src in sources:
        dst = media_dir / f"{src.stem}_cfr60.mp4"
        if dst.is_file() and not force and dst.stat().st_mtime >= src.stat().st_mtime:
            print(f"Skip (up to date): {dst.name}")
            outputs.append(dst)
            continue
        normalize_video(src, dst, fps=fps, gop=gop)
        outputs.append(dst)
    if not sources:
        print(f"No raw video clips found in {input_dir} or {media_dir}.")
    return outputs


def main() -> None:
    parser = argparse.ArgumentParser(description="Normalize episode video clips to CFR 60fps (-g 15) for fast deterministic Playwright seeking.")
    parser.add_argument("episode_pos", nargs="?", type=Path, default=None, help="Optional positional path to episodes/<name>/ directory")
    parser.add_argument("--episode", type=Path, default=None, help="Path to episodes/<name>/ directory (canonical flag)")
    parser.add_argument("--fps", type=int, default=60)
    parser.add_argument("--gop", type=int, default=15)
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()
    target = args.episode or args.episode_pos
    if target is None:
        parser.error("Provide --episode <dir> (canonical) or a positional episode directory.")
    prep_episode_media(target.resolve(), fps=args.fps, gop=args.gop, force=args.force)


if __name__ == "__main__":
    main()
