"""Export clean English .srt subtitles and YouTube chapter timestamps.

Works from either an episode.json (with chapters/items/subtitles) or a timed
script.ssml file parsed via ssml_parser.py.

Usage:
  python engine/cli.py export-subs episodes/my_ep/episode.json --out-prefix episodes/my_ep/output/final
  python engine/cli.py export-subs episodes/my_ep/input/script.ssml --out-prefix episodes/my_ep/output/final
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from ssml_parser import parse_ssml


def fmt_srt_time(seconds: float) -> str:
    ms_total = max(0, int(round(seconds * 1000)))
    hrs, rem = divmod(ms_total, 3_600_000)
    mins, rem = divmod(rem, 60_000)
    secs, ms = divmod(rem, 1000)
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{ms:03d}"


def fmt_yt_time(seconds: float) -> str:
    total = max(0, int(seconds))
    hrs, rem = divmod(total, 3600)
    mins, secs = divmod(rem, 60)
    if hrs > 0:
        return f"{hrs:d}:{mins:02d}:{secs:02d}"
    return f"{mins:02d}:{secs:02d}"


def extract_cues_from_episode(data: dict[str, Any]) -> tuple[list[tuple[float, float, str]], list[tuple[float, str]]]:
    duration = float((data.get("meta") or {}).get("duration") or 0.0)
    cues: list[tuple[float, float, str]] = []
    chapters_out: list[tuple[float, str]] = []

    raw_chapters = data.get("chapters") or []
    cursor = 0.0
    for ch in raw_chapters:
        ch_start = float(ch.get("start_at", cursor))
        ch_dur = max(0.5, float(ch.get("duration", 10.0)))
        ch_title = str(ch.get("title") or ch.get("id") or "Chapter").strip()
        chapters_out.append((ch_start, ch_title))
        for item in ch.get("items") or []:
            text = str(item.get("subtitle_en") or item.get("headline") or item.get("caption") or item.get("title") or "").strip()
            if not text:
                continue
            start = ch_start + max(0.0, float(item.get("enter_at", 0.0)))
            end = min(ch_start + ch_dur, start + min(4.5, float(item.get("duration", 3.2))))
            if end > start + 0.3:
                cues.append((start, end, text))
        cursor = ch_start + ch_dur

    if not raw_chapters:
        chapters_out.append((0.0, str((data.get("meta") or {}).get("title") or "Intro")))
        for item in data.get("items") or []:
            text = str(item.get("subtitle_en") or item.get("headline") or item.get("caption") or item.get("title") or "").strip()
            if not text:
                continue
            start = max(0.0, float(item.get("enter_at", 0.0)))
            cap_end = duration if duration > 0 else start + 4.0
            end = min(cap_end, start + 3.6)
            if end > start + 0.3:
                cues.append((start, end, text))

    # Ensure chapter 1 starts at 00:00 per YouTube spec
    if chapters_out and chapters_out[0][0] > 0.1:
        chapters_out.insert(0, (0.0, "Intro"))

    cues.sort(key=lambda c: c[0])
    chapters_out.sort(key=lambda c: c[0])
    return cues, chapters_out


def write_exports(source_path: Path, out_prefix: Path) -> tuple[Path, Path]:
    if source_path.suffix.lower() in (".ssml", ".xml"):
        parsed = parse_ssml(source_path.read_text(encoding="utf-8"))
        cues: list[tuple[float, float, str]] = []
        anchors = parsed.get("anchors") or []
        for idx, a in enumerate(anchors):
            text = str(a.get("text") or a.get("name") or "").strip()
            if not text:
                continue
            start = float(a.get("at", 0.0))
            nxt = float(anchors[idx + 1].get("at", start + 3.5)) if idx + 1 < len(anchors) else start + 3.5
            end = max(start + 1.0, min(start + 5.0, nxt))
            cues.append((start, end, text))
        chapters = [(float(ch.get("start", ch.get("start_at", 0.0))), str(ch.get("title") or ch.get("id") or "Chapter")) for ch in (parsed.get("chapters") or [])]
        if not chapters:
            chapters = [(0.0, "Intro")]
        elif chapters[0][0] > 0.1:
            chapters.insert(0, (0.0, "Intro"))
    else:
        data = json.loads(source_path.read_text(encoding="utf-8"))
        cues, chapters = extract_cues_from_episode(data)

    srt_lines: list[str] = []
    for idx, (s, e, text) in enumerate(cues, start=1):
        srt_lines.append(f"{idx}\n{fmt_srt_time(s)} --> {fmt_srt_time(e)}\n{text}\n")

    chapter_lines = [f"{fmt_yt_time(ts)} {title}" for ts, title in chapters]

    out_prefix.parent.mkdir(parents=True, exist_ok=True)
    srt_path = out_prefix.with_name(f"{out_prefix.name}.en.srt")
    ch_path = out_prefix.with_name(f"{out_prefix.name}.chapters.txt")
    srt_path.write_text("\n".join(srt_lines).strip() + "\n", encoding="utf-8")
    ch_path.write_text("\n".join(chapter_lines).strip() + "\n", encoding="utf-8")
    return srt_path, ch_path


def main() -> None:
    parser = argparse.ArgumentParser(description="Export English .srt subtitles and YouTube chapter timestamps.")
    parser.add_argument("source", type=Path, help="Path to episode.json or script.ssml")
    parser.add_argument("--out-prefix", type=Path, default=None, help="Output file prefix (without extension)")
    args = parser.parse_args()

    src = args.source.resolve()
    if not src.is_file():
        raise FileNotFoundError(f"Source file not found: {src}")
    prefix = args.out_prefix.resolve() if args.out_prefix else (src.parent / "output" / src.stem)
    srt_path, ch_path = write_exports(src, prefix)
    print(f"Exported subtitles -> {srt_path}")
    print(f"Exported chapters  -> {ch_path}")


if __name__ == "__main__":
    main()
