"""Offline validator for TabletopX episodes, plugins, fonts, media rules, and SFX cues."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from catalog import build_catalog
from foley_synth import SPECS, inspect_wav


PROJECT_ROOT = Path(__file__).resolve().parents[1]
VALID_ENTRIES = {
    "throw", "slam", "place", "slide", "coin", "pop",
    "z_drop", "slow_drop", "air_glide", "slide_in", "tape_down", "stamp", "unroll",
    "map_unfold", "popup_hinge", "tear_extract", "paper_riffle", "pin_anchor", "ticker_feed",
    "ex1_tag_drop", "feather_camera_drop", "feather_drop",
}
VALID_MOODS = {"tension", "mystery", "analytical", "reveal", "calm"}
SUPPORTED_MEDIA_EXTS = {
    ".png", ".jpg", ".jpeg", ".webp", ".svg",
    ".mp4", ".mov", ".webm", ".mkv", ".avi", ".m4v",
    ".wav", ".mp3", ".m4a", ".ogg", ".flac",
    ".pdf", ".html", ".htm",
}
VALID_MODES = ("preview", "auto", "semi")


def is_remote_url(value: str) -> bool:
    return str(value).strip().lower().startswith(("http://", "https://", "ftp://"))


def load_catalog_maps() -> tuple[set[str], dict[str, str]]:
    catalog_path = PROJECT_ROOT / "engine" / "plugins" / "catalog.json"
    if not catalog_path.is_file():
        data = build_catalog()
    else:
        data = json.loads(catalog_path.read_text(encoding="utf-8"))
    resolver: dict[str, str] = {}
    resolver.update(data.get("aliases") or {})
    resolver.update(data.get("presetToEngine") or {})
    return set(data.get("validTypes", [])), resolver


def validate_src(
    raw_src: str,
    base_dir: Path,
    scope: str,
    label: str,
    errors: list[str],
    warnings: list[str],
) -> None:
    src = str(raw_src).strip()
    if not src:
        return
    if is_remote_url(src):
        errors.append(
            f"[{scope}] {label}: remote media URL forbidden ({src!r}). "
            "Use `python engine/cli.py ingest-media --episode <dir> --fetch-url <url>` to save a local copy first."
        )
        return
    if src.lower().startswith("data:"):
        return
    if Path(src).is_absolute():
        errors.append(f"[{scope}] {label}: src must be a relative local path, not absolute ({src!r})")
        return
    asset_path = (base_dir / src).resolve()
    try:
        asset_path.relative_to(PROJECT_ROOT.resolve())
    except ValueError:
        errors.append(f"[{scope}] {label}: src escapes the TabletopX project directory ({src!r})")
        return
    if asset_path.suffix.lower() and asset_path.suffix.lower() not in SUPPORTED_MEDIA_EXTS:
        errors.append(f"[{scope}] {label}: unsupported media extension {asset_path.suffix!r} ({src})")
        return
    if not asset_path.is_file():
        warnings.append(f"[{scope}] {label}: media file missing ({src}) — procedural fallback will render")


def validate_items(
    items: list[dict[str, Any]],
    base_dir: Path,
    valid_types: set[str],
    resolver: dict[str, str],
    scope: str,
    errors: list[str],
    warnings: list[str],
) -> None:
    seen: set[str] = set()
    prev_engine: str | None = None
    prev_entry: str | None = None

    for item in items:
        item_id = str(item.get("id", "")).strip()
        if not item_id:
            errors.append(f"[{scope}] Item missing id")
            continue
        if item_id in seen:
            errors.append(f"[{scope}] Duplicate item id: {item_id}")
        seen.add(item_id)

        itype = str(item.get("type", "")).strip()
        if itype not in valid_types:
            errors.append(f"[{scope}] {item_id}: unsupported plugin/preset type {itype!r}")
        resolved_engine = resolver.get(itype, itype)

        enter = item.get("enter") or {}
        entry_style = str(enter.get("style") or "z_drop")
        if entry_style not in VALID_ENTRIES:
            errors.append(f"[{scope}] {item_id}: unsupported entry style {entry_style!r}")

        if prev_engine and resolved_engine == prev_engine and resolved_engine not in ("sticker", "die_cut_sticker_frame", "price_tag", "price_tag_drop", "wallet_slot"):
            warnings.append(f"[{scope}] {item_id}: repeats engine {resolved_engine!r} on consecutive beat (anti-repetition rule)")
        if prev_entry and entry_style == prev_entry and resolved_engine not in ("sticker", "die_cut_sticker_frame", "price_tag", "price_tag_drop", "wallet_slot"):
            warnings.append(f"[{scope}] {item_id}: repeats entry style {entry_style!r} on consecutive beat")
        prev_engine = resolved_engine
        prev_entry = entry_style

        if item.get("sfx") and item["sfx"] not in SPECS:
            errors.append(f"[{scope}] {item_id}: unknown SFX {item['sfx']!r}")
        if float(item.get("width", 1)) <= 0 or float(item.get("height", 1)) <= 0:
            errors.append(f"[{scope}] {item_id}: width/height must be positive")
        if float(item.get("enter_at", 0)) < 0:
            errors.append(f"[{scope}] {item_id}: enter_at cannot be negative")

        if item.get("src"):
            validate_src(item["src"], base_dir, scope, item_id, errors, warnings)


def validate_episode(ep_path: Path, mode: str | None = None) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    valid_types, resolver = load_catalog_maps()
    data = json.loads(ep_path.read_text(encoding="utf-8"))
    meta = data.get("meta") or {}

    effective_mode = (mode or str(meta.get("mode") or "preview")).lower()
    if effective_mode not in VALID_MODES:
        errors.append(f"Unsupported validation mode {effective_mode!r}; expected one of {VALID_MODES}")
        effective_mode = "preview"

    for key in ("width", "height", "fps", "world_width", "world_height"):
        if key not in meta or float(meta[key]) <= 0:
            errors.append(f"meta.{key} must be a positive number")

    # Voiceover & SSML input policy: errors in production modes (auto/semi), warnings in preview.
    ep_dir = ep_path.parent
    vo_candidates = [ep_dir / "input" / "voiceover.wav", ep_dir / "assets" / "voiceover.wav"]
    ssml_candidates = [ep_dir / "input" / "script.ssml", ep_dir / "input" / "script.xml"]
    has_vo = any(p.is_file() for p in vo_candidates)
    has_ssml = any(p.is_file() for p in ssml_candidates)
    if effective_mode in ("auto", "semi"):
        if not has_vo:
            errors.append(f"[mode={effective_mode}] Missing required voiceover file (expected input/voiceover.wav)")
        if not has_ssml:
            errors.append(f"[mode={effective_mode}] Missing required timed SSML script (expected input/script.ssml)")
    else:
        if not has_vo:
            warnings.append("[mode=preview] No voiceover file found (input/voiceover.wav) — silent preview allowed in preview mode")
        if not has_ssml:
            warnings.append("[mode=preview] No timed SSML script found (input/script.ssml)")

    chapters = data.get("chapters")
    if isinstance(chapters, list) and chapters:
        for ch in chapters:
            cid = ch.get("id", "chapter")
            if float(ch.get("duration", 0)) <= 0:
                errors.append(f"[{cid}] duration must be positive")
            mood = ch.get("mood")
            if mood and mood not in VALID_MOODS:
                warnings.append(f"[{cid}] mood {mood!r} is outside {sorted(VALID_MOODS)}")
            validate_items(ch.get("items", []), ep_dir, valid_types, resolver, cid, errors, warnings)
            for cw in ch.get("cutaways", []):
                if cw.get("src"):
                    validate_src(cw["src"], ep_dir, cid, f"cutaway:{cw.get('id', 'unnamed')}", errors, warnings)
            for pile in ch.get("coin_piles", []):
                tmpl = pile.get("item") or {}
                if tmpl.get("src"):
                    validate_src(tmpl["src"], ep_dir, cid, f"coin_pile:{pile.get('id', 'unnamed')}", errors, warnings)
    else:
        if float(meta.get("duration", 0)) <= 0:
            errors.append("meta.duration must be positive for flat storyboards")
        validate_items(data.get("items", []), ep_dir, valid_types, resolver, "storyboard", errors, warnings)
        for cw in data.get("cutaways", []):
            if cw.get("src"):
                validate_src(cw["src"], ep_dir, "storyboard", f"cutaway:{cw.get('id', 'unnamed')}", errors, warnings)
        for pile in data.get("coin_piles", []):
            tmpl = pile.get("item") or {}
            if tmpl.get("src"):
                validate_src(tmpl["src"], ep_dir, "storyboard", f"coin_pile:{pile.get('id', 'unnamed')}", errors, warnings)

    # Check fonts & SFX library presence
    fonts_dir = PROJECT_ROOT / "engine" / "fonts"
    woff_count = len(list(fonts_dir.glob("*.woff2")))
    if woff_count < 16:
        warnings.append(f"Only {woff_count} local .woff2 font files found in {fonts_dir} (expected 16)")
    sfx_dir = PROJECT_ROOT / "engine" / "sfx"
    for name in SPECS:
        p = sfx_dir / f"{name}.wav"
        if not p.is_file():
            errors.append(f"Missing SFX WAV: {p.name}")
        else:
            try:
                inspect_wav(p)
            except Exception as exc:
                errors.append(str(exc))

    return errors, warnings


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate a TabletopX episode.json or storyboard.json offline.")
    parser.add_argument("target", type=Path, help="Path to episode JSON file or episode directory")
    parser.add_argument(
        "--mode",
        choices=VALID_MODES,
        default=None,
        help="Validation strictness: 'auto'/'semi' require voiceover.wav & script.ssml; 'preview' warns only (default: meta.mode or preview).",
    )
    args = parser.parse_args()
    path = args.target.resolve()
    if path.is_dir():
        path = path / "episode.json" if (path / "episode.json").is_file() else path / "storyboard.json"
    if not path.is_file():
        raise FileNotFoundError(f"Episode JSON not found: {path}")
    errors, warnings = validate_episode(path, mode=args.mode)
    for w in warnings:
        print(f"WARN: {w}")
    for e in errors:
        print(f"ERROR: {e}")
    if errors:
        print(f"FAIL: {path.name} failed validation ({len(errors)} error(s), {len(warnings)} warning(s)).")
        raise SystemExit(1)
    print(f"OK: {path.name} passed validation ({len(warnings)} warning(s)).")


if __name__ == "__main__":
    main()
