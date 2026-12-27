"""Generate episodes/usage_ledger.json and docs/TABLETOPX_MANIFEST.md
from engine/plugins/catalog.json + docs/ANIMATION_APPROVAL_MATRIX.md + episode scan.

Usage:
  python engine/build_usage_ledger.py
"""
from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "engine" / "plugins" / "catalog.json"
MATRIX_PATH = ROOT / "docs" / "ANIMATION_APPROVAL_MATRIX.md"
EPISODES_DIR = ROOT / "episodes"
LEDGER_OUT = EPISODES_DIR / "usage_ledger.json"
MANIFEST_OUT = ROOT / "docs" / "TABLETOPX_MANIFEST.md"

NEW_10_PLUGINS = [
    ("sankey_money_flow", "Finance/Data", "Budgets, tax splits & revenue waterfalls"),
    ("org_chart_hierarchy", "Systems/Metaphors", "Corporate, ministry & ownership trees"),
    ("election_seat_hemicycle", "Finance/Data", "Parliament / assembly majority threshold"),
    ("before_after_wipe", "Video/Media", "Aligned image comparison (satellite, urban)"),
    ("blueprint_exploded_layers", "Systems/Metaphors", "3D Z-stack technical layer breakdown"),
    ("audio_waveform_quote", "Video/Media", "Audio-only speech waveform + synced caption"),
    ("law_gazette_amendment", "Editorial/Print", "Legal clause strikethrough & amendment"),
    ("heatmap_matrix_grid", "Finance/Data", "Multi-variable state/year intensity grid"),
    ("myth_bust_shredder", "Editorial/Print", "False claim stamp + shred to verified fact"),
    ("shipping_manifest_ledger", "Time/Maps/Investigation", "Trade cargo manifest & chokepoint flags"),
]

BATCH_1_2_3_NEW = {
    "page_peel", "desk_sweep", "fold_away", "stack_tuck", "redact_wipe_out",
    "map_unfold", "popup_hinge", "tear_extract", "paper_riffle", "pin_anchor", "ticker_feed",
    "redaction_peel", "subject_z_pop", "red_string_tether", "magnifying_loupe",
    "paper_boil", "split_tear_vs", "audio_reactive",
    "match_cut_dive", "letterbox_bars", "freeze_parallax_zoom",
}

def map_status(raw_status: str) -> tuple[str, str]:
    s = raw_status.strip().upper()
    if s == "APPROVED":
        return "fully_working", "approved"
    if s == "TESTED_EP01":
        return "fully_working", "in_review"
    if s == "NEEDS_POLISH":
        return "partially_working", "pending"
    return "untested", "pending"

def scan_plugin_usage() -> tuple[Counter[str], dict[str, str]]:
    counts: Counter[str] = Counter()
    last_ep: dict[str, str] = {}
    if not EPISODES_DIR.is_dir():
        return counts, last_ep
    for ep_dir in sorted(EPISODES_DIR.iterdir()):
        if not ep_dir.is_dir():
            continue
        for jf in sorted(ep_dir.glob("*.json")):
            if jf.name in ("usage_ledger.json", "beat_mapping.json", "manifest.json", "director_plan.json"):
                continue
            try:
                data = json.loads(jf.read_text(encoding="utf-8", errors="ignore"))
            except Exception:
                continue
            def walk(items: Any) -> None:
                if not isinstance(items, list):
                    return
                for it in items:
                    if isinstance(it, dict) and isinstance(it.get("type"), str):
                        tid = it["type"]
                        counts[tid] += 1
                        last_ep[tid] = ep_dir.name
            walk(data.get("items"))
            for ch in data.get("chapters") or []:
                if isinstance(ch, dict):
                    walk(ch.get("items"))
    return counts, last_ep

def parse_matrix() -> dict[str, list[dict[str, str]]]:
    sections: dict[str, list[dict[str, str]]] = {
        "entrance": [], "camera": [], "exit": [], "easing": [], "kinetic": []
    }
    if not MATRIX_PATH.is_file():
        return sections
    mode = ""
    for raw in MATRIX_PATH.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw.strip()
        if line.startswith("## 1."):
            mode = "entrance"
        elif line.startswith("## 2b."):
            mode = "easing"
        elif line.startswith("## 2."):
            mode = "camera"
        elif line.startswith("## 3."):
            mode = "kinetic"
        elif line.startswith("## "):
            mode = ""
        elif mode and line.startswith("|") and not line.startswith("|---") and not line.startswith("| ---"):
            parts = [p.strip().strip("`") for p in line.strip("|").split("|")]
            if len(parts) < 2 or parts[0] in ("Style", "Feature", "Easing", "Subsystem", "Plugin"):
                continue
            item_id = parts[0]
            status = parts[1].upper()
            notes = parts[2] if len(parts) >= 3 else ""
            if status not in ("APPROVED", "TESTED_EP01", "NEEDS_POLISH", "UNTESTED"):
                continue
            t = "exit" if (mode == "camera" and item_id.startswith("exit:")) else mode
            sections[t].append({"id": item_id, "raw_status": status, "notes": notes})
    return sections

def main() -> None:
    counts, last_ep = scan_plugin_usage()
    entries: list[dict[str, Any]] = []
    seen_ids: set[tuple[str, str]] = set()

    # 1. Existing catalog plugins
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    for p in catalog.get("plugins", []):
        pid = p.get("id", "")
        if not pid:
            continue
        cat = p.get("category", "Editorial/Print")
        desc = p.get("description", "")
        entries.append({
            "id": pid,
            "type": "plugin",
            "category": cat,
            "test_status": "fully_working" if counts[pid] > 0 else "untested",
            "approval_status": "in_review" if counts[pid] > 0 else "pending",
            "use_count": int(counts[pid]),
            "last_used_episode": last_ep.get(pid),
            "notes": desc[:120],
        })
        seen_ids.add(("plugin", pid))

    # 2. 10 new planned plugins
    for pid, cat, beat in NEW_10_PLUGINS:
        if ("plugin", pid) in seen_ids:
            continue
        entries.append({
            "id": pid,
            "type": "plugin",
            "category": cat,
            "test_status": "untested",
            "approval_status": "pending",
            "use_count": 0,
            "last_used_episode": None,
            "notes": beat,
        })
        seen_ids.add(("plugin", pid))

    # 3. Motion grammar from matrix
    mx = parse_matrix()
    for t in ("entrance", "camera", "exit", "kinetic", "easing"):
        for row in mx[t]:
            clean_id = row["id"].split("`")[0].strip()
            test_s, app_s = map_status(row["raw_status"])
            if clean_id in BATCH_1_2_3_NEW or clean_id.replace("exit: ", "") in BATCH_1_2_3_NEW:
                test_s, app_s = "untested", "pending"
            if (t, clean_id) in seen_ids:
                continue
            entries.append({
                "id": clean_id,
                "type": t,
                "category": "Motion",
                "test_status": test_s,
                "approval_status": app_s,
                "use_count": 0,
                "last_used_episode": None,
                "notes": row["notes"][:120],
            })
            seen_ids.add((t, clean_id))

    # Write usage_ledger.json
    LEDGER_OUT.parent.mkdir(parents=True, exist_ok=True)
    LEDGER_OUT.write_text(json.dumps({"version": 1, "entries": entries}, indent=2), encoding="utf-8")

    # Summary stats
    t_counts = Counter(e["test_status"] for e in entries)
    a_counts = Counter(e["approval_status"] for e in entries)
    zero_use = sum(1 for e in entries if e["type"] == "plugin" and e["use_count"] == 0)

    lines = [
        "# TabletopX Master Attachable Manifest",
        "",
        "Auto-synced from `episodes/usage_ledger.json` and `engine/plugins/catalog.json`.",
        "",
        "## Status Summary",
        f"- **Total Entries:** {len(entries)}",
        f"- **Test Status:** `fully_working`: {t_counts['fully_working']} · `partially_working`: {t_counts['partially_working']} · `not_working`: {t_counts['not_working']} · `untested`: {t_counts['untested']}",
        f"- **Approval Status:** `approved`: {a_counts['approved']} · `in_review`: {a_counts['in_review']} · `pending`: {a_counts['pending']} · `rejected`: {a_counts['rejected']}",
        f"- **Zero-Use Plugins (`use_count == 0`):** {zero_use}",
        "",
        "## Core Production Rules",
        "- **Zero-Dust Quota:** Cast 3–5 plugins with `use_count == 0` per episode.",
        "- **70 / 20 / 10 Balance:** ~70% calm foundation, ~20% contextual accents, ~10% hero showstoppers (max 1–2/episode).",
        "- **2-Episode Cooldown:** Lead hero plugins/transitions from Ep N cannot lead Ep N+1.",
        "",
    ]

    for label, etype in [
        ("Plugins", "plugin"),
        ("Entrances", "entrance"),
        ("Camera Moves", "camera"),
        ("Exits", "exit"),
        ("Kinetic Subsystems", "kinetic"),
        ("Easings", "easing"),
    ]:
        subset = [e for e in entries if e["type"] == etype]
        lines.append(f"## {label} ({len(subset)})")
        lines.append("| ID | Category | Test | Approval | Uses | Best Beat / Notes |")
        lines.append("| --- | --- | --- | --- | --- | --- |")
        for e in subset:
            note = e["notes"].replace("|", "/")
            lines.append(f"| `{e['id']}` | {e['category']} | `{e['test_status']}` | `{e['approval_status']}` | {e['use_count']} | {note} |")
        lines.append("")

    MANIFEST_OUT.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"OK: Wrote {len(entries)} entries to {LEDGER_OUT} and {MANIFEST_OUT}")
    print(f"Plugins zero-use: {zero_use} | fully_working: {t_counts['fully_working']} | untested: {t_counts['untested']}")

if __name__ == "__main__":
    main()
