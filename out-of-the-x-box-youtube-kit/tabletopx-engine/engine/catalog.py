"""Generate manifest.js, full catalog.json, and compact AI catalog_index.json.

Run this whenever you add a new engine plugin or regenerate presets_500.js:
  python engine/cli.py build-catalog
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any


PLUGINS_DIR = Path(__file__).resolve().parent / "plugins"
SKIP_FILES = {"registry.js", "utils.js", "manifest.js", "presets_500.js"}
CATEGORY_MAP = {
    "time_progression": "time_spatial",
    "connectors_callouts": "hooks_callouts",
    "stickers_props": "user_media",
    "maps_spatial": "time_spatial",
    "kinetic_fx": "hooks_callouts",
}


def extract_field(text: str, key: str, default: Any = None) -> Any:
    pattern = rf'\b{re.escape(key)}\s*:\s*("([^"\\]*(?:\\.[^"\\]*)*)"|\'([^\'\\]*(?:\\.[^\'\\]*)*)\'|(-?\d+(?:\.\d+)?)|(true|false)|\[([^\]]*)\])'
    match = re.search(pattern, text)
    if not match:
        return default
    if match.group(2) is not None:
        return match.group(2)
    if match.group(3) is not None:
        return match.group(3)
    if match.group(4) is not None:
        raw = match.group(4)
        return float(raw) if "." in raw else int(raw)
    if match.group(5) is not None:
        return match.group(5) == "true"
    if match.group(6) is not None:
        return re.findall(r'["\']([^"\']+)["\']', match.group(6))
    return default


def extract_plugin_schemas(plugins_dir: Path) -> dict[str, dict[str, Any]]:
    """Extract real propsSchema and sampleProps from each plugin JS via Node (zero extra deps)."""
    node = shutil.which("node")
    if not node:
        return {}
    js = r"""
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dir = process.argv[1];
const skip = new Set(['registry.js', 'utils.js', 'manifest.js', 'presets_500.js']);
const out = {};
for (const file of fs.readdirSync(dir).sort()) {
  if (!file.endsWith('.js') || skip.has(file)) continue;
  const code = fs.readFileSync(path.join(dir, file), 'utf-8');
  if (!code.includes('TabletopPlugins.register(')) continue;
  const sandbox = {
    window: {
      TabletopUtils: new Proxy({}, { get: () => () => ({}) }),
      TabletopPlugins: {
        register(def) {
          out[file] = {
            propsSchema: def.propsSchema || {},
            sampleProps: def.sampleProps || {},
          };
        }
      }
    },
    document: { createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }) },
    Math, JSON, Array, Object, Number, String, Boolean, RegExp, Date, console,
  };
  try {
    vm.runInNewContext(code, sandbox, { filename: file, timeout: 1000 });
  } catch (_err) {
    // Ignore runtime errors inside mount/update; register() runs synchronously at top level.
  }
}
process.stdout.write(JSON.stringify(out));
"""
    res = subprocess.run([node, "-e", js, str(plugins_dir)], capture_output=True, text=True)
    if res.returncode != 0 or not res.stdout.strip():
        return {}
    try:
        return json.loads(res.stdout)
    except ValueError:
        return {}


def scan_plugins(plugins_dir: Path = PLUGINS_DIR) -> tuple[list[str], list[dict[str, Any]]]:
    files: list[str] = []
    entries: list[dict[str, Any]] = []
    schemas = extract_plugin_schemas(plugins_dir)
    for path in sorted(plugins_dir.glob("*.js")):
        if path.name in SKIP_FILES:
            continue
        text = path.read_text(encoding="utf-8")
        if "TabletopPlugins.register(" not in text:
            continue
        plugin_id = extract_field(text, "id", path.stem)
        raw_cat = extract_field(text, "category", "editorial_paper")
        cat = CATEGORY_MAP.get(raw_cat, raw_cat)
        meta = schemas.get(path.name) or {}
        files.append(path.name)
        entries.append(
            {
                "id": plugin_id,
                "file": path.name,
                "name": extract_field(text, "name", plugin_id),
                "category": cat,
                "aliases": extract_field(text, "aliases", []),
                "tags": extract_field(text, "tags", []),
                "moodAffinity": extract_field(text, "moodAffinity", ["analytical"]),
                "beatPurpose": extract_field(text, "beatPurpose", ["proof"]),
                "defaultDuration": extract_field(text, "defaultDuration", 4.5),
                "defaultEntry": extract_field(text, "defaultEntry", "z_drop"),
                "defaultSfx": extract_field(text, "defaultSfx", "paper_slap"),
                "defaultSize": [
                    int(n) for n in re.findall(r"\d+", str(re.search(r"defaultSize\s*:\s*\[([^\]]+)\]", text).group(1)))
                ]
                if re.search(r"defaultSize\s*:\s*\[([^\]]+)\]", text)
                else [580, 260],
                "description": extract_field(text, "description", ""),
                "propsSchema": meta.get("propsSchema", {}),
                "sampleProps": meta.get("sampleProps", {}),
            }
        )
    return files, entries


def load_presets(plugins_dir: Path = PLUGINS_DIR) -> list[dict[str, Any]]:
    presets_js = plugins_dir / "presets_500.js"
    if not presets_js.is_file():
        return []
    text = presets_js.read_text(encoding="utf-8")
    m = re.search(r"registerPresets\((\[.*\])\);", text, flags=re.S)
    if not m:
        return []
    return json.loads(m.group(1))


def build_catalog(plugins_dir: Path = PLUGINS_DIR) -> dict[str, Any]:
    files, entries = scan_plugins(plugins_dir)
    presets = load_presets(plugins_dir)

    load_list = list(files)
    if (plugins_dir / "presets_500.js").is_file():
        load_list.append("presets_500.js")

    roadmap_path = plugins_dir / "TOP_100_ROADMAP.json"
    roadmap = {}
    if roadmap_path.is_file():
        try:
            roadmap = json.loads(roadmap_path.read_text(encoding="utf-8"))
        except ValueError:
            roadmap = {}

    aliases_map: dict[str, str] = {}
    preset_to_engine: dict[str, str] = {}
    valid_types: list[str] = []

    for entry in entries:
        valid_types.append(entry["id"])
        for alias in entry.get("aliases") or []:
            aliases_map[alias] = entry["id"]
            valid_types.append(alias)

    category_counts: dict[str, int] = {}
    compact_index: list[dict[str, Any]] = []
    for p in presets:
        pid = p["id"]
        eng = p["engine"]
        preset_to_engine[pid] = eng
        valid_types.append(pid)
        category_counts[p["category"]] = category_counts.get(p["category"], 0) + 1
        compact_index.append(
            {
                "id": pid,
                "engine": eng,
                "variant": p["variant"],
                "category": p["category"],
                "beatPurpose": p.get("beatPurpose", []),
                "moodAffinity": p.get("moodAffinity", []),
                "tags": p.get("tags", []),
                "oneLineSummary": p.get("oneLineSummary", ""),
            }
        )

    # Zero-build synchronous browser loader
    manifest_js = (
        "/* AUTO-GENERATED by engine/catalog.py — do not edit by hand. */\n"
        "(function () {\n"
        f"  window.TABLETOPX_PLUGIN_FILES = {json.dumps(load_list, indent=2)};\n"
        "  const base = (document.currentScript && document.currentScript.src)\n"
        "    ? document.currentScript.src.replace(/[^/]*$/, '')\n"
        "    : 'plugins/';\n"
        "  for (const file of window.TABLETOPX_PLUGIN_FILES) {\n"
        "    document.write('<script src=\"' + base + file + '\"></' + 'script>');\n"
        "  }\n"
        "})();\n"
    )
    (plugins_dir / "manifest.js").write_text(manifest_js, encoding="utf-8")

    # Compact AI Director index (~single-pass fast lookup across all 500 animations)
    index_payload = {
        "schema": "tabletopx-catalog-index-v1",
        "engineCount": len(entries),
        "presetCount": len(compact_index),
        "categoryCounts": dict(sorted(category_counts.items())),
        "moods": ["tension", "mystery", "analytical", "reveal", "calm"],
        "beatPurposes": ["hook", "proof", "twist", "comparison", "timeline", "reveal", "transition"],
        "note": "Scan this compact index against SSML narration & mood comments first, then read full propsSchema from catalog.json only for the 15-25 chosen animations.",
        "items": compact_index,
    }
    (plugins_dir / "catalog_index.json").write_text(
        json.dumps(index_payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    # Full schema catalog
    catalog = {
        "schema": "tabletopx-plugin-catalog-v3",
        "pluginCount": len(entries),
        "presetCount": len(presets),
        "categoryCounts": dict(sorted(category_counts.items())),
        "validTypes": sorted(set(valid_types)),
        "aliases": aliases_map,
        "presetToEngine": preset_to_engine,
        "plugins": entries,
        "presets": presets,
        "roadmapPlannedCount": len(roadmap.get("roadmap", [])) if isinstance(roadmap, dict) else 0,
    }
    (plugins_dir / "catalog.json").write_text(json.dumps(catalog, indent=2, ensure_ascii=False), encoding="utf-8")
    return catalog


def main() -> None:
    catalog = build_catalog()
    index_size = (PLUGINS_DIR / "catalog_index.json").stat().st_size
    print(
        f"Built dual catalog: {catalog['pluginCount']} engines, "
        f"{catalog['presetCount']} presets, {len(catalog['aliases'])} aliases, "
        f"{len(catalog['validTypes'])} valid types. "
        f"(catalog_index.json = {index_size:,} bytes)"
    )


if __name__ == "__main__":
    main()
