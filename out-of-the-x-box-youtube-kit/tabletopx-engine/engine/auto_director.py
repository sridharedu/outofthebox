"""Two-stage offline SSML -> storyboard auto-director for TabletopX (Mode 1 & Mode 2).

Capabilities:
  - Parses inline SSML animation hints (`plugin`, `variant`, `mood`, `card_title`,
    `card_sub`, `en_sub`, `media`, `sfx`, `enter_style`) from both `<mark ... />`
    attributes and single-/multi-line `<!-- ... -->` comments as highest priority.
  - Merges plugin `sampleProps` with bilingual-safe extracted English phrases,
    numbers, dates, and quotes from each beat (never leaking Telugu Unicode onto
    English card text and clearing dummy placeholders).
  - Runs immediately on SSML alone (`timingSource: "ssml_estimate"`) and
    automatically re-snaps cumulative frame boundaries (`end_frame = round(t * fps)`)
    when `input/voiceover.wav` is present (`timingSource: "voiceover_wav"`).
  - Supports `--resnap-only` to update timings and `timingSource` in an existing
    `episode.json` without overwriting manually edited props or camera positions.
  - Smart file protection:
      * No existing `episode.json` -> writes `episode.json` + `director_plan.json` directly.
      * Existing `episode.json`    -> writes `episode.draft.json` + `director_plan.json`,
        promoting to `episode.json` only with `--commit` or `--force`.
  - Mode 2 (`--mode semi`): prioritizes SSML `media="..."` (resolved across
    `<episode_dir>/`, `input/`, and `media/`, rejecting remote URLs & `../` traversal),
    `human_decision == "approved"`, and `status == "auto_matched"`. Holds `needs_review`
    assets in `director_plan.json`'s `review_queue`; unmapped beats fall back to the #1
    procedural candidate.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path
from typing import Any

from new_episode import serpentine_origins
from ssml_parser import parse_ssml, probe_audio_duration


PROJECT_ROOT = Path(__file__).resolve().parents[1]
PLUGINS_DIR = PROJECT_ROOT / "engine" / "plugins"
ENTRY_ROTATION = ["z_drop", "slide_in", "throw", "tape_down", "place", "stamp", "unroll", "slam", "pop"]
MEDIA_PLUGIN_FOR_KIND = {
    "image": "screenshot_evidence_card",
    "video": "tabletop_video_card",
    "pdf": "screenshot_evidence_card",
    "html": "screenshot_evidence_card",
}
STOPWORDS = {
    "the", "and", "for", "that", "this", "with", "from", "into", "your", "have",
    "will", "what", "when", "where", "which", "about", "there", "their", "then",
    "than", "also", "more", "some", "such", "only", "over", "just", "here", "does",
}
NUM_TOKEN_RE = re.compile(
    r"(?:[$€£₹]\s?\d[\d,.]*(?:\s?(?:billion|million|trillion|crore|lakh|B|M|K|%))?|\b\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?x\b)",
    re.IGNORECASE,
)
YEAR_RE = re.compile(r"\b(?:19|20)\d{2}\b")
QUOTE_RE = re.compile(r'["“]([^"”]{6,110})["”]')
LATIN_PHRASE_RE = re.compile(r"[A-Za-z][A-Za-z0-9$€£₹%.,'\-\s:/]{2,80}")
TELUGU_RE = re.compile(r"[\u0C00-\u0C7F]")
PLACEHOLDER_RE = re.compile(
    r"\b(lorem ipsum|sample text|placeholder|your title|firm a|firm b|alpha|beta|gamma|"
    r"liquid reserves|unaccounted|client pool|position value|verified|500 chat tokens|1,850)\b",
    re.IGNORECASE,
)


def is_remote_url(value: str) -> bool:
    return str(value).strip().lower().startswith(("http://", "https://", "ftp://"))


def tokenize(text: str) -> set[str]:
    return {w for w in re.findall(r"[a-z0-9]{3,}", text.lower()) if w not in STOPWORDS}


def load_catalogs() -> tuple[dict[str, Any], dict[str, Any]]:
    idx = json.loads((PLUGINS_DIR / "catalog_index.json").read_text(encoding="utf-8"))
    cat = json.loads((PLUGINS_DIR / "catalog.json").read_text(encoding="utf-8"))
    return idx, cat


CAMERA_PRESETS: dict[str, tuple[dict[str, float], dict[str, float]]] = {
    "slow_push_in": ({"x": 0, "y": -8, "zoom": 0.94, "rotateZ": -0.25}, {"x": 0, "y": 6, "zoom": 1.04, "rotateZ": 0.1}),
    "pan_right_tilt": ({"x": -45, "y": 10, "zoom": 0.96, "rotateZ": -0.35}, {"x": 55, "y": -8, "zoom": 1.02, "rotateZ": 0.3}),
    "punch_zoom_center": ({"x": 0, "y": 0, "zoom": 0.92, "rotateZ": 0.2}, {"x": 0, "y": 0, "zoom": 1.08, "rotateZ": 0.0}),
    "pull_back_settle": ({"x": 20, "y": 12, "zoom": 1.06, "rotateZ": 0.25}, {"x": 0, "y": 0, "zoom": 0.98, "rotateZ": 0.0}),
    "gentle_drift_in": ({"x": -18, "y": -8, "zoom": 0.95, "rotateZ": -0.2}, {"x": 18, "y": 8, "zoom": 1.03, "rotateZ": 0.15}),
    "hold_top_center": ({"x": 0, "y": -28, "zoom": 1.01, "rotateZ": 0.0}, {"x": 0, "y": -18, "zoom": 1.04, "rotateZ": -0.1}),
    "pull_back_wide": ({"x": 0, "y": 10, "zoom": 1.04, "rotateZ": 0.15}, {"x": 0, "y": 0, "zoom": 0.92, "rotateZ": 0.0}),
}


def resolve_engine_id(type_name: str, cat: dict[str, Any]) -> str:
    aliases = cat.get("aliases") or {}
    preset_to_eng = cat.get("presetToEngine") or {}
    return preset_to_eng.get(type_name) or aliases.get(type_name) or type_name


def resolve_media_plugin(kind: str, valid_types: set[str], plugins_by_id: dict[str, dict[str, Any]]) -> str:
    preferred = MEDIA_PLUGIN_FOR_KIND.get(kind, "")
    if preferred and preferred in valid_types:
        return preferred
    for pid, pinfo in sorted(plugins_by_id.items()):
        if pinfo.get("category") == "user_media":
            return pid
    return next(iter(sorted(plugins_by_id.keys())), "torn_paper_headline")


def resolve_local_media_hint(episode_dir: Path, raw_media: str) -> str:
    """Resolve `media="..."` across `<episode_dir>/`, `input/`, and `media/` safely."""
    raw = str(raw_media).strip()
    if is_remote_url(raw):
        raise ValueError(
            f"Remote media URL forbidden in SSML media hint ({raw!r}). "
            "Download it locally first with `python engine/cli.py ingest-media --episode <dir> --fetch-url <url>`."
        )
    if Path(raw).is_absolute():
        raise ValueError(f"Absolute path forbidden in SSML media hint: {raw!r}")
    if ".." in Path(raw).parts:
        raise ValueError(f"Path traversal ('..') forbidden in SSML media hint: {raw!r}")

    ep_root = episode_dir.resolve()
    for base in (ep_root, ep_root / "input", ep_root / "media"):
        cand = (base / raw).resolve()
        try:
            rel = cand.relative_to(ep_root)
        except ValueError:
            continue
        if cand.is_file():
            return rel.as_posix()
    # Keep relative path (preferring media/<raw> if bare filename) so validator can warn cleanly.
    return raw if "/" in raw or "\\" in raw else f"media/{raw}"


def classify_ext(path_str: str) -> str:
    ext = Path(path_str).suffix.lower()
    if ext in (".png", ".jpg", ".jpeg", ".webp", ".svg"):
        return "image"
    if ext in (".mp4", ".mov", ".webm", ".mkv", ".avi", ".m4v"):
        return "video"
    if ext == ".pdf":
        return "pdf"
    if ext in (".html", ".htm"):
        return "html"
    return "image"


def extract_english_snippets(beat_text: str, comment_note: str | None = None) -> dict[str, Any]:
    """Extract English phrases, numbers, dates, and quotes while keeping Telugu out of card copy."""
    clean_comment = (comment_note or "").strip()
    spoken = beat_text.strip()
    # Prefer English comment text if available; otherwise pull ASCII/Latin phrases.
    source_for_phrases = f"{clean_comment} . {spoken}" if clean_comment else spoken
    english_phrases: list[str] = []
    for m in LATIN_PHRASE_RE.finditer(source_for_phrases):
        phrase = " ".join(m.group(0).split()).strip(" .,-:;")
        if phrase and not TELUGU_RE.search(phrase):
            english_phrases.append(phrase)

    numbers = [m.group(0).strip() for m in NUM_TOKEN_RE.finditer(spoken)]
    years = [m.group(0).strip() for m in YEAR_RE.finditer(spoken)]
    quotes = [q.strip() for q in QUOTE_RE.findall(spoken) if not TELUGU_RE.search(q)]

    return {
        "phrases": english_phrases,
        "numbers": numbers,
        "years": years,
        "quotes": quotes,
    }


def _is_placeholder(value: Any) -> bool:
    return isinstance(value, str) and bool(PLACEHOLDER_RE.search(value))


def populate_props_from_beat(
    item: dict[str, Any],
    pinfo: dict[str, Any],
    beat_title: str,
    beat_text: str,
    hints: dict[str, str],
    comment_note: str | None = None,
) -> dict[str, Any]:
    """Merge plugin `sampleProps` with extracted English copy, numbers, dates, quotes, and hints."""
    schema = pinfo.get("propsSchema") or {}
    sample = dict(pinfo.get("sampleProps") or {})
    extracted = extract_english_snippets(beat_text, comment_note=comment_note)

    # Clear obvious dummy placeholder strings from sampleProps.
    for k, v in list(sample.items()):
        if _is_placeholder(v):
            sample[k] = ""

    for k, v in sample.items():
        if k not in item:
            item[k] = v

    # Determine English headline/subheadline without leaking Telugu text onto cards.
    fallback_title = beat_title if not TELUGU_RE.search(beat_title) else ""
    best_phrase = extracted["phrases"][0] if extracted["phrases"] else fallback_title
    card_title = hints.get("card_title") or (best_phrase[:58].upper() if best_phrase else "")
    card_sub = hints.get("card_sub") or (
        " · ".join(extracted["numbers"][:2] + extracted["years"][:1])
        or (extracted["phrases"][1][:72] if len(extracted["phrases"]) > 1 else "")
    )

    # Write into schema-matching keys (or common display fields when present in sampleProps).
    def set_if_supported(keys: tuple[str, ...], value: str) -> None:
        if not value:
            return
        for key in keys:
            if key in schema or key in sample:
                item[key] = value
                return

    set_if_supported(("headline", "title", "heading", "name"), card_title)
    set_if_supported(("subtext", "subtitle", "caption", "label", "meta"), card_sub)
    if extracted["quotes"]:
        set_if_supported(("quote", "excerpt", "body", "text"), extracted["quotes"][0])
    if extracted["years"]:
        set_if_supported(("year", "date"), extracted["years"][0])
    if hints.get("variant"):
        item["variant"] = hints["variant"]
    if hints.get("sfx"):
        item["sfx"] = hints["sfx"]
    if hints.get("en_sub"):
        item["subtitle_en"] = hints["en_sub"]
    elif card_title and "subtitle_en" not in item:
        item["subtitle_en"] = f"{card_title} — {card_sub}".strip(" —") if card_sub else card_title
    return item


def snap_chapter_timings(raw_chapters: list[dict[str, Any]], total_duration: float, fps: int = 60) -> list[dict[str, Any]]:
    """Cumulative frame-boundary snapping so durations never drift over long episodes."""
    if not raw_chapters:
        return []
    total_frames = max(len(raw_chapters) * max(1, fps), int(round(total_duration * fps)))
    raw_total = sum(max(0.5, float(ch.get("duration", 4.0))) for ch in raw_chapters)
    scale = (total_frames / fps) / raw_total if raw_total > 0 else 1.0

    snapped: list[dict[str, Any]] = []
    cum_sec = 0.0
    prev_end_frame = 0
    for i, ch in enumerate(raw_chapters):
        raw_dur = max(0.5, float(ch.get("duration", 4.0)))
        cum_sec += raw_dur * scale
        end_frame = total_frames if i == len(raw_chapters) - 1 else max(prev_end_frame + 1, int(round(cum_sec * fps)))
        ch_start = prev_end_frame / fps
        ch_dur = (end_frame - prev_end_frame) / fps
        prev_end_frame = end_frame
        snapped.append({
            **ch,
            "start": round(ch_start, 6),
            "duration": round(ch_dur, 6),
            "end": round(end_frame / fps, 6),
            "start_frame": int(round(ch_start * fps)),
            "end_frame": end_frame,
        })
    return snapped


def score_candidate(entry: dict[str, Any], beat_tokens: set[str], mood: str) -> float:
    score = 0.0
    tags = {str(t).lower() for t in (entry.get("tags") or [])}
    summary_toks = tokenize(f"{entry.get('id', '')} {entry.get('engine', '')} {entry.get('oneLineSummary', '')}")
    moods = {str(m).lower() for m in (entry.get("moodAffinity") or [])}
    score += 3.0 * len(beat_tokens & tags)
    score += 1.2 * len(beat_tokens & summary_toks)
    if mood in moods:
        score += 2.0
    tie = int(hashlib.sha256(str(entry.get("id", "")).encode("utf-8")).hexdigest()[:4], 16) / 65535.0
    return score + tie * 0.01


def rank_candidates(
    index_items: list[dict[str, Any]],
    plugins_by_id: dict[str, dict[str, Any]],
    beat_text: str,
    mood: str,
    prev_engine: str | None,
    top_k: int = 3,
) -> list[dict[str, Any]]:
    beat_toks = tokenize(beat_text)
    scored: list[tuple[float, dict[str, Any]]] = []
    for entry in index_items:
        if entry.get("engine") == prev_engine:
            continue
        scored.append((score_candidate(entry, beat_toks, mood), entry))
    scored.sort(key=lambda pair: (-pair[0], pair[1]["id"]))

    picked: list[dict[str, Any]] = []
    seen_engines: set[str] = set()
    for sc, entry in scored:
        eng = entry["engine"]
        if eng in seen_engines and len(scored) > top_k:
            continue
        seen_engines.add(eng)
        pinfo = plugins_by_id.get(eng) or {}
        picked.append({
            "id": entry["id"],
            "engine": eng,
            "category": entry.get("category"),
            "score": round(sc, 3),
            "oneLineSummary": entry.get("oneLineSummary", ""),
            "defaultEntry": pinfo.get("defaultEntry", "z_drop"),
            "defaultSfx": pinfo.get("defaultSfx", "paper_slap"),
            "defaultSize": pinfo.get("defaultSize", [640, 320]),
            "propsSchema": pinfo.get("propsSchema", {}),
            "sampleProps": pinfo.get("sampleProps", {}),
        })
        if len(picked) >= top_k:
            break
    return picked


def pick_entry_style(preferred: str, prev_entry: str | None, step_index: int) -> str:
    if preferred in ENTRY_ROTATION and preferred != prev_entry:
        return preferred
    for offset in range(len(ENTRY_ROTATION)):
        cand = ENTRY_ROTATION[(step_index + offset) % len(ENTRY_ROTATION)]
        if cand != prev_entry:
            return cand
    return "z_drop"


def resnap_existing_episode(episode_dir: Path, ssml_path: Path, vo_path: Path) -> dict[str, Any]:
    """Non-destructively update chapter/item/camera timings in episode.json without touching props or camera positions."""
    ep_json_path = episode_dir / "episode.json"
    if not ep_json_path.is_file():
        raise FileNotFoundError(f"--resnap-only requires an existing {ep_json_path}")
    audio_dur = probe_audio_duration(vo_path if vo_path.is_file() else None)
    if not audio_dur or audio_dur <= 0:
        raise FileNotFoundError(f"--resnap-only requires a valid voiceover file at {vo_path}")

    data = json.loads(ep_json_path.read_text(encoding="utf-8"))
    meta = data.setdefault("meta", {})
    fps = int(float(meta.get("fps", 60)))
    chapters = data.get("chapters") or []
    parsed = parse_ssml(ssml_path.read_text(encoding="utf-8"), audio_duration=audio_dur)

    if chapters:
        snapped = snap_chapter_timings(chapters, audio_dur, fps=fps)
        for old_ch, new_ch in zip(chapters, snapped):
            old_dur = max(0.5, float(old_ch.get("duration", new_ch["duration"])))
            new_dur = float(new_ch["duration"])
            ratio = new_dur / old_dur
            old_ch["duration"] = new_dur
            for it in old_ch.get("items") or []:
                it["enter_at"] = round(min(new_dur - 0.1, max(0.0, float(it.get("enter_at", 0.0)) * ratio)), 4)
            cam = old_ch.get("camera") or []
            for idx, kf in enumerate(cam):
                if idx == 0:
                    kf["t"] = 0.0
                else:
                    kf["t"] = round(min(new_dur, max(0.0, float(kf.get("t", 0.0)) * ratio)), 4)
        total_snapped = round(sum(float(c["duration"]) for c in chapters), 6)
        meta["duration"] = total_snapped
    else:
        total_frames = max(1, int(round(audio_dur * fps)))
        meta["duration"] = round(total_frames / fps, 6)

    meta["timingSource"] = "voiceover_wav"
    meta["ssmlEstimatedDuration"] = parsed.get("estimatedDuration")
    ep_json_path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Re-snapped timings -> {ep_json_path} (duration={meta['duration']:.3f}s, timingSource=voiceover_wav)")
    return {"timingSource": "voiceover_wav", "duration": meta["duration"], "episode_json": str(ep_json_path)}


def direct_episode(
    episode_dir: Path,
    mode: str = "auto",
    seed: str | None = None,
    title: str | None = None,
    commit: bool = False,
    force: bool = False,
    resnap_only: bool = False,
    layout: str = "rail",
    sfx_mode: str = "sparse",
) -> dict[str, Any]:
    if mode not in ("auto", "semi"):
        raise ValueError(f"Unsupported mode {mode!r}; expected 'auto' or 'semi'.")
    ssml_path = episode_dir / "input" / "script.ssml"
    if not ssml_path.is_file():
        ssml_path = episode_dir / "input" / "script.xml"
    if not ssml_path.is_file():
        raise FileNotFoundError(f"Required timed SSML script not found in {episode_dir / 'input'}")

    vo_path = episode_dir / "input" / "voiceover.wav"
    if resnap_only:
        return resnap_existing_episode(episode_dir, ssml_path, vo_path)

    audio_dur = probe_audio_duration(vo_path if vo_path.is_file() else None)
    parsed = parse_ssml(ssml_path.read_text(encoding="utf-8"), audio_duration=audio_dur)
    timing_source = parsed["timingSource"]
    fps = 60

    idx, cat = load_catalogs()
    index_items = list(idx.get("items") or [])
    valid_types = set(cat.get("validTypes") or [])
    plugins_by_id = {p["id"]: p for p in (cat.get("plugins") or [])}

    approved_by_beat: dict[str, list[dict[str, Any]]] = {}
    review_queue: list[dict[str, Any]] = []
    if mode == "semi":
        map_path = episode_dir / "media" / "beat_mapping.json"
        if map_path.is_file():
            mapping_data = json.loads(map_path.read_text(encoding="utf-8"))
            for m in mapping_data.get("mappings") or []:
                status = m.get("status")
                decision = m.get("human_decision")
                if decision == "rejected":
                    continue
                if decision == "approved" or status == "auto_matched":
                    bid = str(m.get("beat_id") or "")
                    if bid:
                        approved_by_beat.setdefault(bid, []).append(m)
                elif status == "needs_review":
                    review_queue.append(m)

    dna_seed = seed or episode_dir.name
    raw_chapters = parsed.get("chapters") or []
    snapped_chapters = snap_chapter_timings(raw_chapters, float(parsed["duration"]), fps=fps)
    origins = serpentine_origins(max(1, len(snapped_chapters)), dna_seed)
    highlights_map: dict[str, Any] = {}
    hl_path = episode_dir / "media" / "highlights.json"
    if hl_path.is_file():
        try:
            highlights_map = json.loads(hl_path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            highlights_map = {}

    # Mario-style side-scrolling tabletop rail: wide 2100px station per beat so cards NEVER overlap.
    all_mark_count = sum(max(1, len(ch.get("marks") or [])) for ch in snapped_chapters)
    station_step = 2100
    use_rail = layout == "rail"
    world_width = (1200 + all_mark_count * station_step + 1400) if use_rail else 8000
    world_height = 2160 if use_rail else 4000
    rail_y_center = 1080
    station_positions: list[tuple[int, int]] = []

    episode_chapters: list[dict[str, Any]] = []
    plan_beats: list[dict[str, Any]] = []
    prev_engine: str | None = None
    prev_entry: str | None = None
    beat_counter = 0

    for ch_idx, ch in enumerate(snapped_chapters):
        ch_id = ch["id"]
        ch_title = ch.get("title") or f"Chapter {ch_idx + 1}"
        ch_mood = str(ch.get("mood") or "analytical").lower()
        ch_start = float(ch["start"])
        ch_dur = float(ch["duration"])
        raw_ch_start = float(raw_chapters[ch_idx].get("start", ch_start))
        raw_ch_dur = max(0.5, float(raw_chapters[ch_idx].get("duration", ch_dur)))
        scale_in_ch = ch_dur / raw_ch_dur

        marks = ch.get("marks") or []
        if not marks:
            marks = [{"name": f"{ch_id}_open", "at": raw_ch_start, "text": ch_title, "hints": {}}]

        ch_items: list[dict[str, Any]] = []
        station_starts: list[float] = []
        station_has_sub: list[bool] = []
        throw_vectors = [[360, -460], [-360, -440], [320, 300], [-340, -420]]
        for m_idx, mk in enumerate(marks):
            beat_id = str(mk.get("name") or f"{ch_id}_b{m_idx + 1:02d}")
            hints: dict[str, str] = dict(mk.get("hints") or {})
            beat_mood = str(hints.get("mood") or ch_mood).lower()
            raw_local = max(0.0, float(mk.get("at", raw_ch_start)) - raw_ch_start)
            station_at = round(min(max(0.0, ch_dur - 0.1), raw_local * scale_in_ch), 4)
            # BIBLE rule (burst12): camera arrives on clean desk first, then card tosses in +0.25s later.
            local_at = round(min(max(0.0, ch_dur - 0.5), station_at + (0.25 if (use_rail and m_idx > 0) else 0.0)), 4)
            spoken_text = str(mk.get("text") or "")
            comment_note = mk.get("comment_note")
            beat_text = f"{ch_title} {beat_id.replace('_', ' ')} {comment_note or ''} {spoken_text}"

            candidates = rank_candidates(index_items, plugins_by_id, beat_text, beat_mood, prev_engine, top_k=3)
            top = candidates[0]
            if use_rail:
                x_off = 1200 + beat_counter * station_step
                y_off = rail_y_center + (45 if beat_counter % 2 == 0 else -45)
                rest_rot = -1.2 if beat_counter % 2 == 0 else 1.2
                station_positions.append((x_off, y_off))
            else:
                x_off = -180 if m_idx % 2 == 0 else 180
                y_off = -80 + (m_idx % 3) * 70
                rest_rot = 0.0
            from_vec = throw_vectors[beat_counter % len(throw_vectors)]

            # Priority 1 (Mode 2): SSML media="..." hint -> approved/auto_matched beat_mapping
            media_hint = hints.get("media")
            matched_media = approved_by_beat.get(beat_id) or (approved_by_beat.get(ch_id) if m_idx == 0 else None)

            if media_hint:
                local_media = resolve_local_media_hint(episode_dir, media_hint)
                media_engine = resolve_media_plugin(classify_ext(local_media), valid_types, plugins_by_id)
                entry_style = pick_entry_style(hints.get("enter_style") or "throw", prev_entry, beat_counter)
                item: dict[str, Any] = {
                    "id": f"{ch_id}_{beat_id}",
                    "type": media_engine,
                    "src": local_media,
                    "x": x_off,
                    "y": y_off,
                    "width": 1320 if use_rail else 640,
                    "height": 742 if use_rail else 380,
                    "rest_rotate": rest_rot,
                    "enter_at": local_at,
                    "enter": {"style": entry_style, "duration": 0.42, "from": from_vec, "flex": 24},
                    **({"sfx": hints["sfx"], "sfx_force": True} if hints.get("sfx") else ({"sfx": "paper_slap"} if sfx_mode == "full" else {})),
                    "hintSource": "ssml_media",
                }
                hl_entry = highlights_map.get(local_media)
                if isinstance(hl_entry, dict) and hl_entry.get("rects"):
                    item["highlight_rects"] = [
                        {**r, "start": round(local_at + 0.95 + i * 0.25, 3)}
                        for i, r in enumerate(hl_entry["rects"])
                    ]
                if hints.get("card_title"):
                    item["title"] = hints["card_title"]
                if hints.get("card_sub"):
                    item["caption"] = hints["card_sub"]
                if hints.get("en_sub"):
                    item["subtitle_en"] = hints["en_sub"]
                if hints.get("accent_fx"):
                    item["accent_fx"] = hints["accent_fx"]
                prev_engine = resolve_engine_id(item["type"], cat)
                prev_entry = entry_style
                source_mode = "user_media"
            elif mode == "semi" and matched_media:
                asset = matched_media[0]
                media_engine = resolve_media_plugin(asset.get("kind", "image"), valid_types, plugins_by_id)
                if media_engine == prev_engine:
                    media_engine = top["engine"]
                entry_style = pick_entry_style(hints.get("enter_style") or "throw", prev_entry, beat_counter)
                item = {
                    "id": f"{ch_id}_{beat_id}",
                    "type": media_engine,
                    "src": asset["local_path"],
                    "x": x_off,
                    "y": y_off,
                    "width": 1320 if use_rail else 640,
                    "height": 742 if use_rail else 380,
                    "rest_rotate": rest_rot,
                    "enter_at": local_at,
                    "enter": {"style": entry_style, "duration": 0.42, "from": from_vec, "flex": 24},
                    **({"sfx": hints["sfx"], "sfx_force": True} if hints.get("sfx") else ({"sfx": "paper_slap"} if sfx_mode == "full" else {})),
                    "sourceAssetId": asset.get("asset_id"),
                }
                if hints.get("en_sub"):
                    item["subtitle_en"] = hints["en_sub"]
                prev_engine = media_engine
                prev_entry = entry_style
                source_mode = "user_media"
            else:
                hint_plugin = hints.get("plugin")
                if hint_plugin and hint_plugin in valid_types:
                    chosen_type = hint_plugin
                    chosen_engine = resolve_engine_id(hint_plugin, cat)
                    pinfo = plugins_by_id.get(chosen_engine) or {}
                    source_mode = "ssml_hint"
                else:
                    chosen_type = top["id"]
                    chosen_engine = top["engine"]
                    pinfo = plugins_by_id.get(chosen_engine) or {}
                    source_mode = "procedural"

                entry_style = pick_entry_style(hints.get("enter_style") or pinfo.get("defaultEntry", "throw"), prev_entry, beat_counter)
                size = pinfo.get("defaultSize") or [640, 320]
                auto_sfx = pinfo.get("defaultSfx", "paper_slap") if (sfx_mode == "full" or (sfx_mode == "sparse" and entry_style in ("stamp", "slam"))) else None
                item = {
                    "id": f"{ch_id}_{beat_id}",
                    "type": chosen_type,
                    "x": x_off,
                    "y": y_off,
                    "width": int(round(size[0] * (1.28 if use_rail else 1.0))),
                    "height": int(round(size[1] * (1.28 if use_rail else 1.0))),
                    "rest_rotate": rest_rot,
                    "enter_at": local_at,
                    "enter": {"style": entry_style, "duration": 0.40, "from": from_vec, "flex": 22},
                    **({"sfx": hints["sfx"], "sfx_force": True} if hints.get("sfx") else ({"sfx": auto_sfx} if auto_sfx else {})),
                }
                populate_props_from_beat(item, pinfo, beat_title=ch_title, beat_text=spoken_text, hints=hints, comment_note=comment_note)
                if hints.get("accent_fx"):
                    item["accent_fx"] = hints["accent_fx"]
                prev_engine = chosen_engine
                prev_entry = entry_style

            ch_items.append(item)
            station_starts.append(station_at)
            # Staggered companion caption strip (alternating top/bottom, arriving +4.2s, zero overlap).
            sub_copy = str(hints.get("card_sub") or "").strip()
            has_sub = False
            if use_rail and sub_copy and source_mode != "user_media" and item.get("type") not in ("torn_paper_headline",):
                sub_entry = pick_entry_style("throw", prev_entry, beat_counter + 1)
                place_above = (beat_counter % 2 == 1)
                y_sub = (
                    y_off - int(round(item["height"] * 0.56)) - 125
                    if place_above
                    else y_off + int(round(item["height"] * 0.56)) + 125
                )
                sub_item = {
                    "id": f"{ch_id}_{beat_id}_sub",
                    "type": "torn_paper_headline",
                    "variant": "dark",
                    "headline": sub_copy[:52],
                    "label": "",
                    "x": x_off,
                    "y": y_sub,
                    "width": min(1040, max(620, item["width"] + 40)),
                    "height": 220,
                    "rest_rotate": -rest_rot * 0.7,
                    "enter_at": round(min(max(0.0, ch_dur - 1.6), local_at + 4.2), 4),
                    "enter": {"style": sub_entry, "duration": 0.38, "from": [320, -380] if place_above else [340, 320], "flex": 26},
                    **({"sfx": "paper_slap"} if sfx_mode == "full" else {}),
                }
                ch_items.append(sub_item)
                has_sub = True
            station_has_sub.append(has_sub)
            plan_beats.append({
                "beat_id": beat_id,
                "chapter_id": ch_id,
                "at": round(ch_start + local_at, 4),
                "mood": beat_mood,
                "source": source_mode,
                "selected_type": item["type"],
                "selected_engine": prev_engine,
                "enter_style": entry_style,
                "x": x_off,
                "y": y_off,
                "hints_applied": hints,
                "candidates": candidates,
            })
            beat_counter += 1

        ch_camera: list[dict[str, Any]] = []
        if use_rail:
            # True BIBLE 1.15s S-curve (inOutCubic) desk glide between stations + calm reading holds.
            base_idx = beat_counter - len(marks)
            for m_idx, mk in enumerate(marks):
                sx, sy = station_positions[base_idx + m_idx]
                t_start = station_starts[m_idx]
                t_next = station_starts[m_idx + 1] if m_idx + 1 < len(station_starts) else ch_dur
                span = max(0.5, t_next - t_start)
                pan_dur = min(1.15, span * 0.35) if m_idx + 1 < len(station_starts) else 0.0
                depart_t = round(max(t_start + 0.35, t_next - pan_dur), 4)
                rot = -0.18 if m_idx % 2 == 0 else 0.18
                kf_arrive = {
                    "t": round(t_start, 4),
                    "x": sx,
                    "y": sy,
                    "zoom": 1.0,
                    "rotateZ": rot,
                    "ease": "inOutCubic",
                    **({"sfx": "soft_whoosh"} if (m_idx > 0 and sfx_mode == "full") else {}),
                }
                if not ch_camera or kf_arrive["t"] > ch_camera[-1]["t"]:
                    ch_camera.append(kf_arrive)
                # Subtle zoom pull-back (1.00 -> 0.94) when companion strip arrives to make room cleanly.
                if station_has_sub[m_idx] and span >= 6.0:
                    room_t = round(min(depart_t - 0.3, t_start + 4.2), 4)
                    if room_t > ch_camera[-1]["t"] + 0.2:
                        ch_camera.append({"t": room_t, "x": sx, "y": sy, "zoom": 0.94, "rotateZ": -rot * 0.4})
                end_zoom = 0.94 if (station_has_sub[m_idx] and span >= 6.0) else 1.0
                if depart_t > ch_camera[-1]["t"] + 0.05:
                    ch_camera.append({"t": depart_t, "x": sx, "y": sy, "zoom": end_zoom, "rotateZ": -rot * 0.4})
        elif len(marks) > 1 and any((mk.get("hints") or {}).get("camera") for mk in marks):
            for m_idx, mk in enumerate(marks):
                m_hints = mk.get("hints") or {}
                preset_name = m_hints.get("camera") or "slow_push_in"
                p_start, p_end = CAMERA_PRESETS.get(preset_name, CAMERA_PRESETS["slow_push_in"])
                t_start = station_starts[m_idx]
                t_next = station_starts[m_idx + 1] if m_idx + 1 < len(station_starts) else ch_dur
                t_end = round(max(t_start + 0.1, t_next - 0.15), 4)
                kf_a = {"t": round(t_start, 4), **p_start, **({"sfx": "soft_whoosh"} if (m_idx > 0 and sfx_mode == "full") else {})}
                kf_b = {"t": t_end, **p_end}
                if not ch_camera or kf_a["t"] > ch_camera[-1]["t"]:
                    ch_camera.append(kf_a)
                if kf_b["t"] > ch_camera[-1]["t"]:
                    ch_camera.append(kf_b)
        else:
            rot_a = -0.3 if ch_idx % 2 == 0 else 0.3
            rot_b = 0.25 if ch_idx % 2 == 0 else -0.25
            ch_camera = [
                {"t": 0.0, "x": -20 if ch_idx % 2 == 0 else 20, "y": -10, "zoom": 0.96, "rotateZ": rot_a, **({"sfx": "soft_whoosh"} if (ch_idx > 0 and sfx_mode == "full") else {})},
                {"t": round(max(0.5, ch_dur - 0.4), 4), "x": 30 if ch_idx % 2 == 0 else -30, "y": 15, "zoom": 1.03, "rotateZ": rot_b},
            ]
        camera = ch_camera
        episode_chapters.append({
            "id": ch_id,
            "title": ch_title,
            "mood": ch_mood,
            "stinger": "chapter_stinger" if sfx_mode != "off" else None,
            "windAngle": (ch_idx * 105 + 20) % 360,
            "duration": ch_dur,
            "worldOrigin": {"x": 0, "y": 0} if use_rail else origins[ch_idx],
            "camera": camera,
            "items": ch_items,
        })

    total_duration = round(sum(float(c["duration"]) for c in episode_chapters), 6)
    episode_payload = {
        "meta": {
            "title": title or episode_dir.name.replace("_", " ").title(),
            "mode": mode,
            "layout": layout,
            "width": 1920,
            "height": 1080,
            "fps": fps,
            "duration": total_duration,
            "timingSource": timing_source,
            "world_width": world_width,
            "world_height": world_height,
            "watermark": "ᴏᴜᴛ ᴏғ ᴛʜᴇ 𝑥 ʙᴏx",
            "spokenLanguage": "Telugu",
            "visualTextLanguage": "English",
            "episodeSeed": dna_seed,
            "sfx_mode": sfx_mode,
        },
        "theme": {"id": "out_of_the_x_box"},
        "chapters": episode_chapters,
    }

    director_plan = {
        "schema": "tabletopx-director-plan-v1",
        "mode": mode,
        "episodeSeed": dna_seed,
        "voiceoverFound": vo_path.is_file(),
        "timingSource": timing_source,
        "duration": total_duration,
        "beatCount": len(plan_beats),
        "reviewQueueCount": len(review_queue),
        "review_queue": review_queue,
        "beats": plan_beats,
    }

    ep_json_path = episode_dir / "episode.json"
    draft_path = episode_dir / "episode.draft.json"
    plan_path = episode_dir / "director_plan.json"
    plan_path.write_text(json.dumps(director_plan, indent=2, ensure_ascii=False), encoding="utf-8")

    # Smart File Protection: write episode.json directly when absent; protect when already present.
    written_ep: Path
    if not ep_json_path.exists():
        ep_json_path.write_text(json.dumps(episode_payload, indent=2, ensure_ascii=False), encoding="utf-8")
        written_ep = ep_json_path
    elif commit or force:
        ep_json_path.write_text(json.dumps(episode_payload, indent=2, ensure_ascii=False), encoding="utf-8")
        draft_path.write_text(json.dumps(episode_payload, indent=2, ensure_ascii=False), encoding="utf-8")
        written_ep = ep_json_path
    else:
        draft_path.write_text(json.dumps(episode_payload, indent=2, ensure_ascii=False), encoding="utf-8")
        written_ep = draft_path

    print(
        f"Directed {len(episode_chapters)} chapter(s), {len(plan_beats)} beat(s) "
        f"(mode={mode}, timingSource={timing_source}, review_queue={len(review_queue)}). "
        f"Episode -> {written_ep} | Plan -> {plan_path}"
    )
    return director_plan


def main() -> None:
    parser = argparse.ArgumentParser(description="Two-stage offline SSML -> storyboard auto-director (Mode 1 & Mode 2).")
    parser.add_argument("--episode", type=Path, required=True, help="Path to episodes/<name>/ directory")
    parser.add_argument("--mode", choices=("auto", "semi"), default="auto", help="Operating mode (default: auto)")
    parser.add_argument("--seed", default=None, help="Optional Episode DNA seed")
    parser.add_argument("--title", default=None, help="Optional episode title override")
    parser.add_argument("--commit", action="store_true", help="Promote/overwrite existing episode.json")
    parser.add_argument("--force", action="store_true", help="Alias for --commit to overwrite existing episode.json")
    parser.add_argument("--sfx-mode", choices=("sparse", "full", "off"), default="sparse", help="Foley restraint mode (default: sparse)")
    parser.add_argument("--resnap-only", action="store_true", help="Non-destructively re-snap timings in episode.json to voiceover.wav")
    parser.add_argument("--layout", choices=("rail", "chaptered"), default="rail", help="Spatial layout: 'rail' (Mario-style horizontal flow) or 'chaptered' (default: rail)")
    args = parser.parse_args()

    direct_episode(
        args.episode.resolve(),
        mode=args.mode,
        seed=args.seed,
        title=args.title,
        commit=args.commit,
        force=args.force,
        resnap_only=args.resnap_only,
        layout=args.layout,
        sfx_mode=args.sfx_mode,
    )


if __name__ == "__main__":
    main()
