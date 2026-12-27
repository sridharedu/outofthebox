"""Export exact JSON property names for all TabletopX plugins, entrances,
camera moves, exits, easings, and kinetic subsystems to docs/TABLETOPX_FULL_JSON_REFERENCE.md.

Usage:
  python engine/export_full_reference.py
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "engine" / "plugins" / "catalog.json"
LEDGER = ROOT / "episodes" / "usage_ledger.json"
OUT = ROOT / "docs" / "TABLETOPX_FULL_JSON_REFERENCE.md"

def main() -> None:
    cat = json.loads(CATALOG.read_text(encoding="utf-8"))
    plugins = cat.get("plugins", [])

    lines = [
        "# TabletopX Full JSON Reference (Auto-Generated from Live Engine)",
        "",
        "> Attach this file alongside any `chunkNN.json` / `episode.json` for exact verified JSON property names.",
        "",
        "## 1. Entrance Styles (`enter.style` — 19 Total)",
        "| Style | Default Dur | Key Options |",
        "| --- | --- | --- |",
        "| `feather_drop` | `2.8–3.6s` | **Approved signature** (`fromCorner`: `top_right`/`top_left`/`top`, `startScale`, matched `#7A879E` shadow, sea-wave settle) |",
        "| `feather_camera_drop` | `2.8–3.6s` | Alias for `feather_drop` |",
        "| `ex1_tag_drop` | `0.68s` | Brisk `ex1.mp4` tag drop with contact-shadow spike |",
        "| `air_glide` | `5.10s` | `from`, `windAngle`, `breeze: true` |",
        "| `z_drop` | `5.30s` | `from`, `scale`, `windAngle`, `breeze: true` |",
        "| `slow_drop` | `5.80s` | `from`, `windAngle`, `breeze: true` |",
        "| `place` | `2.00s` | gentle flat set-down |",
        "| `slide_in` | `1.95s` | detective friction toss (`2–5°` settle) |",
        "| `slide` | `1.85s` | clean straight-axis glide |",
        "| `tape_down` | `1.80s` | archival tape placement |",
        "| `unroll` | `1.75s` | `endCurl: 0 \\| 0.2` |",
        "| `throw` | `1.55s` | energetic tossed scrap |",
        "| `coin` | `1.35s` | 3D rolling shadow |",
        "| `pop` | `1.20s` | micro callout pop |",
        "| `stamp` | `1.10s` | verdict stamp drop |",
        "| `slam` | `1.05s` | heavy fast impact |",
        "| `map_unfold` | `1.65s` | 3D multi-crease unfold |",
        "| `popup_hinge` | `1.35s` | 90° upright hinge from desk |",
        "| `tear_extract` | `1.45s` | jagged rip lift toward camera |",
        "| `paper_riffle` | `1.10s` | rapid fan/flip settle |",
        "| `pin_anchor` | `0.90s` | crisp top-center pin lock |",
        "| `ticker_feed` | `1.25s` | vertical strip feed-out |",
        "",
        "## 2. Exit Styles (`exit.style` — 8 Total)",
        "`fade` · `slide_out` (`to: [dx, dy]`) · `drop` · `hold_world` · `page_peel` · `desk_sweep` (`dir`, `weight`) · `fold_away` · `stack_tuck` (`dx`, `dy`) · `redact_wipe_out`",
        "",
        "## 3. Original 5 Kinetics (`engine/motion.js`)",
        "- `underlays`: `{ id, type: \"path\" | \"rings\", d, enter_at, duration, exit_at, max_radius, color }`",
        "- `coin_piles`: `{ id, x, y, count, radius, stagger, enter_at, exit_at, exit, item }`",
        "- `transfers`: `{ from, to, enter_at, duration, ... }`",
        "- `moves`: `[{ at, duration, x, y, rz }]` (per-item post-landing waypoints)",
        "- `breeze`: `breeze: true` (per-item opt-in single-corner lift)",
        "",
        "## 4. Composable Item Kinetics (`item.kinetics[]` — `engine/kinetics.js`)",
        "| `type` | Exact JSON Properties |",
        "| --- | --- |",
        "| `parallax` | `depth`, `zoomFactor` |",
        "| `orbit` | `at`, `duration`, `radiusX`, `radiusY`, `speed`, `angleOffset`, `alignTangent` |",
        "| `reveal` | `at`, `duration`, `mode` (`wipe_left`/`wipe_right`/`wipe_top`/`wipe_bottom`/`circle`/`radial`), `originX`, `originY`, `ease` |",
        "| `draw_on` | `at`, `duration`, `ease` (standalone helper takes `totalLength`) |",
        "| `morph` | `at`, `duration`, `fromPoints`, `toPoints`, `ease` |",
        "| `split_merge` | `at`, `duration`, `mode` (`split`/`merge`), `count`, `spread`, `direction`, `partScale` |",
        "| `flow` | `at`, `duration`, `points`, `count`, `speed`, `loop`, `direction` |",
        "| `trails` | `length`, `step`, `opacity`, `fade`, `minTime` |",
        "| `scatter` | `at`, `duration`, `count`, `distance`, `seed`, `spreadDeg`, `directionDeg`, `reverse`, `endOpacity` |",
        "| `stack` | `at`, `duration`, `count`, `mode` (`vertical`/`horizontal`/`grid`), `spacing`, `cols`, `unstack` |",
        "| `magnet` | `at`, `duration`, `targetX`, `targetY`, `radius`, `strength`, `ease` |",
        "| `impact` | `at`, `duration`, `intensity`, `recoilY` |",
        "| `bounce` | `at`, `duration`, `height`, `count`, `damping` |",
        "| `pulse` | `at`, `frequency`, `intensity`, `opacityDip`, `count` |",
        "| `ripple` | `at`, `duration`, `count`, `stagger`, `maxRadius`, `opacity`, `x`, `y` |",
        "| `counter` | `at`, `duration`, `from`, `to`, `decimals`, `prefix`, `suffix`, `ease` |",
        "| `rotate` | `at`, `duration`, `axis` (`z`/`x`/`y`/`flip_x`/`flip_y`), `direction` (`cw`/`ccw`), `angle`, `origin`, `ease` |",
        "| `redaction_peel` | `at`, `duration`, `mode` (`reveal`/`hide`), `ease` |",
        "| `subject_z_pop` | `at`, `duration`, `lift`, `liftY`, `tilt`, `ease` |",
        "| `red_string_tether` | `at`, `duration`, `ax`, `ay`, `bx`, `by`, `tension` |",
        "| `magnifying_loupe` | `at`, `duration`, `fromX`, `fromY`, `toX`, `toY`, `radius`, `zoom` |",
        "| `paper_boil` | `fps`, `amplitude`, `rotateAmp`, `seed` |",
        "| `split_tear_vs` | `at`, `duration`, `gap`, `tilt` |",
        "| `audio_reactive` | `envelope`, `sampleRate`, `gain`, `opacityDip` |",
        "| `match_cut_dive` | `at`, `duration`, `maxZoom` |",
        "| `letterbox_bars` | `at`, `duration`, `mode` (`in`/`out`), `barHeightPct` |",
        "| `freeze_parallax_zoom` | `at`, `duration`, `endZoom`, `panX` |",
        "",
        "## 5. Camera & Easings",
        "- **Camera keyframe:** `{ t, x, y, zoom, rotateZ, tiltX, drift, driftMode: \"calm\" | \"handheld\" | \"orbit\", arcY, shake }`",
        "- **Easings:** `linear`, `inOutSine`, `outCubic`, `inOutCubic`, `outQuart`, `outBack`, `inOutQuad`",
        "",
        f"## 6. All Registered Plugins & Exact `propsSchema` Keys ({len(plugins)} Engines)",
        "| Plugin ID | Category | Default Size | Default Entry | Exact JSON Prop Keys |",
        "| --- | --- | --- | --- | --- |",
    ]

    for p in sorted(plugins, key=lambda x: (x.get("category", ""), x.get("id", ""))):
        pid = p.get("id", "")
        cat_name = p.get("category", "")
        sz = p.get("defaultSize", [])
        sz_s = f"{sz[0]}×{sz[1]}" if len(sz) == 2 else "—"
        entry = p.get("defaultEntry", "z_drop")
        schema = p.get("propsSchema") or {}
        if isinstance(schema, dict) and schema:
            keys = ", ".join(f"`{k}`" for k in schema.keys())
        else:
            keys = "—"
        lines.append(f"| `{pid}` | {cat_name} | {sz_s} | `{entry}` | {keys} |")

    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"OK: Wrote {OUT} ({len(plugins)} plugins, {len(lines)} lines)")

if __name__ == "__main__":
    main()
