"""Offline validator for TabletopX episodes, plugins, fonts, and SFX cues."""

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
    "z_drop", "slide_in", "tape_down", "stamp", "unroll",
}
VALID_MOODS = {"tension", "mystery", "analytical", "reveal", "calm"}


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

        src = item.get("src")
        if src and not str(src).startswith(("http://", "https://", "data:")):
            asset_path = (base_dir / src).resolve()
            if not asset_path.is_file():
                warnings.append(f"[{scope}] {item_id}: media file missing ({src}) — fallback card will render")


def validate_episode(ep_path: Path) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    valid_types, resolver = load_catalog_maps()
    data = json.loads(ep_path.read_text(encoding="utf-8"))
    meta = data.get("meta") or {}

    for key in ("width", "height", "fps", "world_width", "world_height"):
        if key not in meta or float(meta[key]) <= 0:
            errors.append(f"meta.{key} must be a positive number")

    chapters = data.get("chapters")
    if isinstance(chapters, list) and chapters:
        for ch in chapters:
            cid = ch.get("id", "chapter")
            if float(ch.get("duration", 0)) <= 0:
                errors.append(f"[{cid}] duration must be positive")
            mood = ch.get("mood")
            if mood and mood not in VALID_MOODS:
                warnings.append(f"[{cid}] mood {mood!r} is outside {sorted(VALID_MOODS)}")
            validate_items(ch.get("items", []), ep_path.parent, valid_types, resolver, cid, errors, warnings)
            for cw in ch.get("cutaways", []):
                src = cw.get("src")
                if src and not (ep_path.parent / src).resolve().is_file():
                    warnings.append(f"[{cid}] cutaway {cw.get('id')}: missing asset {src}")
    else:
        if float(meta.get("duration", 0)) <= 0:
            errors.append("meta.duration must be positive for flat storyboards")
        validate_items(data.get("items", []), ep_path.parent, valid_types, resolver, "storyboard", errors, warnings)

    # Check fonts & SFX library presence
    fonts_dir = PROJECT_ROOT / "engine" / "fonts"
    woff_count = len(list(fonts_dir.glob("*.woff2")))
    if woff_count < 12:
        warnings.append(f"Only {woff_count} local .woff2 font files found in {fonts_dir}")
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
    args = parser.parse_args()
    path = args.target.resolve()
    if path.is_dir():
        path = path / "episode.json" if (path / "episode.json").is_file() else path / "storyboard.json"
    if not path.is_file():
        raise FileNotFoundError(f"Episode JSON not found: {path}")
    errors, warnings = validate_episode(path)
    for w in warnings:
        print(f"WARN: {w}")
    for e in errors:
        print(f"ERROR: {e}")
    if errors:
        raise SystemExit(1)
    print(f"OK: {path.name} passed validation ({len(warnings)} warning(s)).")


if __name__ == "__main__":
    main()
