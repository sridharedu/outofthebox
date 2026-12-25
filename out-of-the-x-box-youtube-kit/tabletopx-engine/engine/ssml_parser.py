"""Direct SSML Timing Parser for TabletopX (zero Whisper / zero STT needed).

Reads mandatory `input/voiceover.wav` (for total duration) and a timed SSML script
containing explicit timing comments, timestamps, `<mark name="..."/>`, and
`<break time="..."/>` tags, then outputs deterministic beat anchors and an
optional starter `episode.json`.

Supported comment & timestamp conventions inside SSML:
  <!-- 00:12.400 | chapter=Hook | mood=mystery -->
  <!-- t=12.4s -->
  <!-- CHAPTER: The Turning Point | mood=tension | start=01:05.0 -->
  <mark name="beat_03_stat" />
  <break time="600ms" /> or <break time="0.8s" />
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import wave
from pathlib import Path
from typing import Any


TIME_RE = re.compile(r"(?:(\d+):)?(\d{1,2}):(\d{2}(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*s\b")
COMMENT_RE = re.compile(r"<!--(.*?)-->", re.DOTALL)
MARK_RE = re.compile(r'<mark\s+[^>]*name=["\']([^"\']+)["\'][^>]*?/?>', re.IGNORECASE)
BREAK_RE = re.compile(r'<break\s+[^>]*time=["\'](\d+(?:\.\d+)?)(ms|s)["\'][^>]*?/?>', re.IGNORECASE)
TAG_RE = re.compile(r"<[^>]+>")


def parse_timestamp(raw: str) -> float | None:
    text = raw.strip()
    hms = re.fullmatch(r"(\d+):(\d{1,2}):(\d{2}(?:\.\d+)?)", text)
    if hms:
        return int(hms.group(1)) * 3600 + int(hms.group(2)) * 60 + float(hms.group(3))
    ms = re.fullmatch(r"(\d{1,2}):(\d{2}(?:\.\d+)?)", text)
    if ms:
        return int(ms.group(1)) * 60 + float(ms.group(2))
    sec = re.fullmatch(r"(\d+(?:\.\d+)?)\s*s?", text, re.IGNORECASE)
    if sec:
        return float(sec.group(1))
    return None


def probe_audio_duration(audio_path: Path | None) -> float | None:
    if audio_path is None or not audio_path.is_file():
        return None
    if audio_path.suffix.lower() == ".wav":
        try:
            with wave.open(str(audio_path), "rb") as w:
                rate = w.getframerate()
                return (w.getnframes() / rate) if rate > 0 else None
        except wave.Error:
            pass
    ffprobe = shutil.which("ffprobe")
    if ffprobe:
        try:
            res = subprocess.run(
                [ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(audio_path)],
                capture_output=True, text=True, check=True,
            )
            return float(res.stdout.strip())
        except (subprocess.SubprocessError, ValueError):
            pass
    return None


def parse_comment_meta(body: str) -> dict[str, Any]:
    info: dict[str, Any] = {"raw": body.strip()}
    for part in re.split(r"[|;]", body):
        p = part.strip()
        if not p:
            continue
        if "=" in p:
            k, v = p.split("=", 1)
            k = k.strip().lower()
            v = v.strip()
            if k in ("t", "time", "at", "start"):
                ts = parse_timestamp(v)
                if ts is not None:
                    info["at"] = ts
            else:
                info[k] = v
        elif p.lower().startswith("chapter:"):
            info["chapter"] = p.split(":", 1)[1].strip()
        else:
            ts = parse_timestamp(p)
            if ts is not None and "at" not in info:
                info["at"] = ts
            elif "note" not in info:
                info["note"] = p
    return info


def parse_ssml(ssml_text: str, audio_duration: float | None = None, words_per_second: float = 2.4) -> dict[str, Any]:
    """Extract chapters, timed marks, breaks, and spoken snippets strictly from SSML."""
    token_re = re.compile(r"(<!--.*?-->|<mark\s+[^>]*?/?>|<break\s+[^>]*?/?>)", re.DOTALL | re.IGNORECASE)
    pieces = token_re.split(ssml_text)

    cursor = 0.0
    anchors: list[dict[str, Any]] = []
    chapters: list[dict[str, Any]] = []
    pending_chapter: dict[str, Any] | None = None

    for piece in pieces:
        if not piece:
            continue
        if piece.startswith("<!--"):
            meta = parse_comment_meta(piece[4:-3])
            if "at" in meta:
                cursor = max(0.0, float(meta["at"]))
            if "chapter" in meta:
                ch = {
                    "id": f"ch_{len(chapters) + 1:02d}",
                    "title": meta["chapter"],
                    "mood": meta.get("mood", "analytical"),
                    "start": round(cursor, 3),
                    "marks": [],
                }
                chapters.append(ch)
                pending_chapter = ch
            else:
                anchors.append({
                    "type": "comment",
                    "at": round(cursor, 3),
                    "note": meta.get("note") or meta.get("raw", ""),
                    "mood": meta.get("mood"),
                })
        elif piece.lower().startswith("<mark"):
            m = MARK_RE.search(piece)
            if m:
                mark = {
                    "type": "mark",
                    "name": m.group(1),
                    "at": round(cursor, 3),
                    "chapterId": pending_chapter["id"] if pending_chapter else "ch_01",
                }
                anchors.append(mark)
                if pending_chapter is not None:
                    pending_chapter["marks"].append(mark)
        elif piece.lower().startswith("<break"):
            b = BREAK_RE.search(piece)
            if b:
                val = float(b.group(1))
                dur = val / 1000.0 if b.group(2).lower() == "ms" else val
                anchors.append({"type": "break", "at": round(cursor, 3), "duration": round(dur, 3)})
                cursor += dur
        else:
            spoken = re.sub(r"\s+", " ", TAG_RE.sub(" ", piece)).strip()
            if spoken:
                words = len(spoken.split())
                est = words / max(0.5, words_per_second)
                if anchors and anchors[-1]["type"] in ("mark", "comment") and "text" not in anchors[-1]:
                    anchors[-1]["text"] = spoken[:180]
                cursor += est

    total = round(audio_duration if (audio_duration and audio_duration > 0) else max(cursor, 6.0), 3)
    if not chapters:
        chapters = [{"id": "ch_01", "title": "Main Episode", "mood": "analytical", "start": 0.0, "end": total, "duration": total, "marks": [a for a in anchors if a["type"] == "mark"]}]
    else:
        for i, ch in enumerate(chapters):
            end = chapters[i + 1]["start"] if i + 1 < len(chapters) else total
            ch["end"] = round(max(ch["start"] + 0.5, end), 3)
            ch["duration"] = round(ch["end"] - ch["start"], 3)

    return {
        "schema": "tabletopx-ssml-beats-v1",
        "duration": total,
        "anchorCount": len(anchors),
        "chapterCount": len(chapters),
        "chapters": chapters,
        "anchors": anchors,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Parse timed SSML + voiceover.wav directly into beat anchors (no STT).")
    parser.add_argument("--ssml", type=Path, required=True, help="Path to timed SSML script (.ssml or .xml)")
    parser.add_argument("--voiceover", type=Path, default=None, help="Optional path to input/voiceover.wav for exact duration")
    parser.add_argument("--out", type=Path, required=True, help="Output JSON path for beat anchors")
    parser.add_argument("--wps", type=float, default=2.4, help="Fallback words/sec only between untimed tags (default: 2.4)")
    args = parser.parse_args()

    if not args.ssml.is_file():
        raise FileNotFoundError(f"SSML file not found: {args.ssml}")
    text = args.ssml.read_text(encoding="utf-8")
    dur = probe_audio_duration(args.voiceover)
    result = parse_ssml(text, audio_duration=dur, words_per_second=args.wps)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Parsed {result['chapterCount']} chapter(s), {result['anchorCount']} anchor(s), duration={result['duration']:.3f}s -> {args.out}")


if __name__ == "__main__":
    main()
