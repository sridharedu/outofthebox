"""Direct SSML Timing Parser for TabletopX (zero Whisper / zero STT needed).

Reads optional `input/voiceover.wav` (for exact duration) and a timed SSML script
containing explicit timing comments, timestamps, `<mark name="..."/>` tags,
inline animation hints, and `<break time="..."/>` tags, then outputs deterministic
beat anchors and chapter timings.

Supported comment & mark hint conventions (single/double quotes, multi-line safe):
  <!-- 00:12.400 | chapter=Hook | mood=mystery -->
  <!--
    plugin: bar_chart_race
    variant: dark
    card_title: "MARKET SHIFT"
    card_sub: "2020 vs 2025"
    en_sub: "Market share shifted sharply in five years."
    media: "chart.png"
    sfx: "card_thud"
  -->
  <mark name="beat_03_stat" plugin='stat_odometer_counter' card_title="48M GAP" sfx="stamp_hit" />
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
MARK_RE = re.compile(r"<mark\s+([^>]*?)/?>", re.IGNORECASE | re.DOTALL)
ATTR_RE = re.compile(r'([a-zA-Z_][\w-]*)\s*=\s*(?:"([^"]*)"|\'([^\']*)\')')
BREAK_RE = re.compile(r'<break\s+[^>]*time=["\'](\d+(?:\.\d+)?)(ms|s)["\'][^>]*?/?>', re.IGNORECASE)
TAG_RE = re.compile(r"<[^>]+>")

HINT_KEYS = {"plugin", "variant", "mood", "card_title", "card_sub", "en_sub", "media", "sfx", "enter_style", "duration_sec", "camera", "accent_fx"}


def parse_timestamp(raw: str) -> float | None:
    text = raw.strip().strip("\"'")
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


def strip_quotes(value: str) -> str:
    val = value.strip()
    if len(val) >= 2 and val[0] == val[-1] and val[0] in ('"', "'"):
        return val[1:-1]
    return val


def parse_mark_attrs(tag: str) -> dict[str, str]:
    m = MARK_RE.search(tag)
    if not m:
        return {}
    attrs: dict[str, str] = {}
    for am in ATTR_RE.finditer(m.group(1)):
        key = am.group(1).strip().lower()
        val = am.group(2) if am.group(2) is not None else (am.group(3) or "")
        attrs[key] = val.strip()
    return attrs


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
    """Parse single- or multi-line comments supporting `key=value`, `key="value"`, and `key: value`."""
    info: dict[str, Any] = {"raw": body.strip()}
    # Split on pipes, semicolons, or newlines so multi-line hint blocks parse cleanly.
    for part in re.split(r"[|;\r\n]+", body):
        p = part.strip()
        if not p:
            continue
        kv_eq = re.match(r'^([a-zA-Z_][\w-]*)\s*=\s*(.+)$', p)
        kv_col = re.match(r'^([a-zA-Z_][\w-]*)\s*:\s*(.+)$', p)
        if kv_eq:
            k = kv_eq.group(1).strip().lower()
            v = strip_quotes(kv_eq.group(2))
        elif kv_col and (kv_col.group(1).strip().lower() in HINT_KEYS or kv_col.group(1).strip().lower() in ("chapter", "t", "time", "at", "start", "start_sec", "note")):
            k = kv_col.group(1).strip().lower()
            v = strip_quotes(kv_col.group(2))
        else:
            ts = parse_timestamp(p)
            if ts is not None and "at" not in info:
                info["at"] = ts
            elif "note" not in info:
                info["note"] = p
            continue

        if k in ("t", "time", "at", "start", "start_sec"):
            ts = parse_timestamp(v)
            if ts is not None:
                info["at"] = ts
        else:
            info[k] = v
    return info


def parse_ssml(ssml_text: str, audio_duration: float | None = None, words_per_second: float = 2.4) -> dict[str, Any]:
    """Extract chapters, timed marks, inline hints, breaks, and spoken snippets strictly from SSML."""
    token_re = re.compile(r"(<!--.*?-->|<mark\s+[^>]*?/?>|<break\s+[^>]*?/?>)", re.DOTALL | re.IGNORECASE)
    pieces = token_re.split(ssml_text)

    cursor = 0.0
    anchors: list[dict[str, Any]] = []
    chapters: list[dict[str, Any]] = []
    pending_chapter: dict[str, Any] | None = None
    pending_hints: dict[str, str] = {}
    pending_comment_note: str | None = None

    for piece in pieces:
        if not piece:
            continue
        if piece.startswith("<!--"):
            meta = parse_comment_meta(piece[4:-3])
            if "at" in meta:
                cursor = max(0.0, float(meta["at"]))
            comment_hints = {k: str(v) for k, v in meta.items() if k in HINT_KEYS and str(v).strip()}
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
                # Keep non-chapter hints ready if the same comment also carried plugin/card hints.
                pending_hints = {k: v for k, v in comment_hints.items() if k != "mood"}
                pending_comment_note = meta.get("note")
            else:
                if comment_hints:
                    pending_hints.update(comment_hints)
                if meta.get("note"):
                    pending_comment_note = meta["note"]
                anchors.append({
                    "type": "comment",
                    "at": round(cursor, 3),
                    "note": meta.get("note") or meta.get("raw", ""),
                    "mood": meta.get("mood"),
                    **({"hints": comment_hints} if comment_hints else {}),
                })
        elif piece.lower().startswith("<mark"):
            attrs = parse_mark_attrs(piece)
            name = attrs.get("name")
            if name:
                merged_hints = dict(pending_hints)
                for k, v in attrs.items():
                    if k in HINT_KEYS and v:
                        merged_hints[k] = v
                pending_hints = {}
                mark: dict[str, Any] = {
                    "type": "mark",
                    "name": name,
                    "at": round(cursor, 3),
                    "chapterId": pending_chapter["id"] if pending_chapter else "ch_01",
                }
                if merged_hints.get("duration_sec"):
                    try:
                        dur_hint = float(merged_hints["duration_sec"])
                        if dur_hint > 0:
                            mark["duration"] = round(dur_hint, 3)
                    except ValueError:
                        pass
                if merged_hints:
                    mark["hints"] = merged_hints
                if pending_comment_note:
                    mark["comment_note"] = pending_comment_note
                    pending_comment_note = None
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
                    anchors[-1]["text"] = spoken[:240]
                cursor += est

    raw_total = max(cursor, 6.0)
    if anchors:
        hinted_end = max(
            (float(a.get("at", 0.0)) + float(a.get("duration", 0.0)) for a in anchors if a.get("type") == "mark" and a.get("duration")),
            default=0.0,
        )
        raw_total = max(raw_total, hinted_end)
    total = round(audio_duration if (audio_duration and audio_duration > 0) else raw_total, 3)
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
        "estimatedDuration": round(raw_total, 3),
        "timingSource": "voiceover_wav" if (audio_duration and audio_duration > 0) else "ssml_estimate",
        "anchorCount": len(anchors),
        "chapterCount": len(chapters),
        "chapters": chapters,
        "anchors": anchors,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Parse timed SSML + optional voiceover.wav directly into beat anchors (no STT).")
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
    print(f"Parsed {result['chapterCount']} chapter(s), {result['anchorCount']} anchor(s), duration={result['duration']:.3f}s ({result['timingSource']}) -> {args.out}")


if __name__ == "__main__":
    main()
