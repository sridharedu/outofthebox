"""Build EP03 Apache Kafka 4.0.0 — Chunk 01 (QuickBite Order & Direct Wires vs Kafka Log).

Uses our signature close-up tabletop zoom, feather_drop + lensCover: true heroes,
anti-repetition entrance/exit choreography, living breathing camera zoom, and pure
#080709 matte obsidian desk. UI-first (no premature MP4 render).
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

KAFKA_ROOT = Path(r"C:\Users\sridh\Documents\MY WORLD\OUT OF THE X BOX\out-of-the-x-box-youtube-kit\KAFKA")
ENG_EP = Path(r"C:\Users\sridh\Documents\MY WORLD\OUT OF THE X BOX\out-of-the-x-box-youtube-kit\tabletopx-engine\episodes\ep03_kafka")

FPS = 30
DUR = 59.0  # 1770 exact frames @ 30fps


def main() -> None:
    items = [
        # ---- STATION A: Direct Red Wires (0.0 - 16.8s) ----
        {
            "id": "a_direct_wires",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers/001_direct_wires.png",
            "x": 1150, "y": 820, "width": 440, "height": 432, "rest_rotate": -2.0, "z_index": 30,
            "enter_at": 0.2, "enter": {"style": "feather_drop", "duration": 3.0, "lensCover": True, "approachEnd": 0.62},
            "exit_at": 16.3, "exit": {"style": "page_peel", "duration": 0.5},
            "breeze": True, "sfx": "page_flip",
        },
        {
            "id": "a_stamp",
            "type": "stamp_seal_badge",
            "text": "5 DIRECT WIRES",
            "subtext": "NO KAFKA YET",
            "color": "crimson",
            "shape": "rect",
            "x": 1625, "y": 825, "width": 370, "height": 180, "rest_rotate": 3.2, "z_index": 26,
            "enter_at": 11.4, "enter": {"style": "stamp", "duration": 1.0},
            "exit_at": 16.3, "exit": {"style": "desk_sweep", "duration": 0.45},
            "sfx": "stamp_hit",
        },

        # ---- STATION B: Email Server Crash & Cascade Timeout (16.8 - 28.6s) ----
        {
            "id": "b_cascade_crash",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers/002_cascade_crash.png",
            "x": 2480, "y": 820, "width": 440, "height": 432, "rest_rotate": 1.8, "z_index": 32,
            "enter_at": 17.0, "enter": {"style": "feather_drop", "duration": 2.9, "lensCover": True, "approachEnd": 0.62},
            "exit_at": 28.1, "exit": {"style": "fold_away", "duration": 0.5},
            "breeze": True, "sfx": "card_thud",
        },
        {
            "id": "b_alerts",
            "type": "notification_stack",
            "alerts": [
                {"app": "EMAIL SERVER", "time": "NOW", "text": "500 TIMEOUT — Service crashed"},
                {"app": "CHECKOUT PHONE", "time": "NOW", "text": "BLOCKED — Waiting on wire"},
                {"app": "CUSTOMER ORDER", "time": "FAILED", "text": "Margherita pizza not placed"},
            ],
            "x": 2990, "y": 820, "width": 455, "height": 295, "rest_rotate": -1.0, "z_index": 26,
            "enter_at": 20.6, "enter": {"style": "popup_hinge", "duration": 1.15},
            "exit_at": 28.1, "exit": {"style": "redact_wipe_out", "duration": 0.45},
            "sfx": "switch_click",
        },

        # ---- STATION C: Enter Apache Kafka Log (28.6 - 38.4s) ----
        {
            "id": "c_enter_kafka",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers/003_enter_kafka_log.png",
            "x": 3880, "y": 820, "width": 465, "height": 435, "rest_rotate": -1.4, "z_index": 30,
            "enter_at": 28.8, "enter": {"style": "map_unfold", "duration": 1.6},
            "exit_at": 37.9, "exit": {"style": "page_peel", "duration": 0.5},
            "breeze": True, "sfx": "page_flip",
        },
        {
            "id": "c_circle",
            "type": "sketch_annotation",
            "shape": "circle",
            "color": "#E11D2E",
            "stroke_width": 6,
            "draw_duration": 0.8,
            "label": "orders.placed",
            "seed": 19,
            "x": 3880, "y": 825, "width": 520, "height": 485, "rest_rotate": -0.8, "z_index": 34,
            "enter_at": 34.4, "enter": {"style": "pop", "duration": 0.6},
            "exit_at": 37.9, "exit": {"style": "fade", "duration": 0.35},
            "sfx": "marker_swipe",
        },

        # ---- STATION D: Write Once, Drop in Slot 0, Done! (38.4 - 47.9s) ----
        {
            "id": "d_write_once",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers/004_write_once_done.png",
            "x": 2740, "y": 1760, "width": 445, "height": 432, "rest_rotate": 1.6, "z_index": 30,
            "enter_at": 38.6, "enter": {"style": "popup_hinge", "duration": 1.35},
            "exit_at": 47.4, "exit": {"style": "desk_sweep", "duration": 0.45},
            "breeze": True, "sfx": "paper_slap",
        },
        {
            "id": "d_done_stamp",
            "type": "stamp_seal_badge",
            "text": "SLOT 0 · DONE",
            "subtext": "WRITE ONCE",
            "color": "emerald",
            "shape": "rect",
            "x": 3240, "y": 1760, "width": 365, "height": 180, "rest_rotate": -3.0, "z_index": 28,
            "enter_at": 43.8, "enter": {"style": "stamp", "duration": 0.95},
            "exit_at": 47.4, "exit": {"style": "fade", "duration": 0.4},
            "sfx": "stamp_hit",
        },

        # ---- STATION E: 5-Team Independent Fan-Out (47.9 - 59.0s) ----
        {
            "id": "e_fan_out",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers/005_5_team_fan_out.png",
            "x": 1350, "y": 1760, "width": 445, "height": 432, "rest_rotate": -1.5, "z_index": 32,
            "enter_at": 48.1, "enter": {"style": "feather_drop", "duration": 2.9, "lensCover": True, "approachEnd": 0.60},
            "breeze": True, "sfx": "page_flip",
        },
        {
            "id": "e_org_fanout",
            "type": "org_chart_hierarchy",
            "title": "INDEPENDENT FAN-OUT",
            "root": "orders.placed [SLOT 0]",
            "children": "KITCHEN,DRIVER,PAYMENT,EMAIL,STATS",
            "x": 1915, "y": 1760, "width": 520, "height": 270, "rest_rotate": 0.8, "z_index": 26,
            "enter_at": 52.0, "enter": {"style": "tear_extract", "duration": 1.3},
            "sfx": "tape_rip",
        },
    ]

    camera = [
        # Station A (0 - 16.5s) — close-up tabletop zoom + gentle breathing drift
        {"t": 0.0, "x": 1280, "y": 820, "zoom": 1.48, "drift": 0.48, "driftMode": "handheld"},
        {"t": 11.2, "x": 1350, "y": 820, "zoom": 1.56, "ease": "slow_creep_in", "drift": 0.44, "driftMode": "handheld"},
        {"t": 16.3, "x": 1365, "y": 825, "zoom": 1.46, "drift": 0.42, "driftMode": "handheld"},
        # Station B (16.8 - 28.2s) — whip_pan into crash!
        {"t": 17.0, "x": 2680, "y": 820, "zoom": 1.44, "ease": "whip_pan", "drift": 0.48, "driftMode": "handheld"},
        {"t": 28.1, "x": 2720, "y": 820, "zoom": 1.52, "ease": "slow_creep_in", "drift": 0.44, "driftMode": "handheld"},
        # Station C (28.6 - 38.0s) — curved_arc_pan to Kafka Log
        {"t": 28.9, "x": 3880, "y": 820, "zoom": 1.50, "ease": "curved_arc_pan", "arcY": -90, "drift": 0.48, "driftMode": "handheld"},
        {"t": 37.9, "x": 3885, "y": 820, "zoom": 1.62, "ease": "slow_creep_in", "drift": 0.44, "driftMode": "handheld"},
        # Station D (38.4 - 47.5s) — dolly_reveal to Write Once
        {"t": 38.8, "x": 2960, "y": 1760, "zoom": 1.46, "ease": "dolly_reveal", "drift": 0.48, "driftMode": "handheld"},
        {"t": 47.4, "x": 2990, "y": 1760, "zoom": 1.56, "ease": "slow_creep_in", "drift": 0.42, "driftMode": "handheld"},
        # Station E (47.9 - 59.0s) — fan-out close-up hero finale
        {"t": 48.2, "x": 1620, "y": 1760, "zoom": 1.38, "ease": "curved_arc_pan", "arcY": 75, "drift": 0.46, "driftMode": "handheld"},
        {"t": DUR, "x": 1645, "y": 1760, "zoom": 1.46, "ease": "slow_creep_in", "drift": 0.42, "driftMode": "handheld"},
    ]

    sb = {
        "meta": {
            "title": "EP03 Kafka 4.0 Chunk 01 — Direct Wires vs Apache Kafka Log (Feather Close-Up)",
            "width": 1920, "height": 1080, "fps": FPS, "duration": DUR,
            "world_width": 6000, "world_height": 3400, "tableTilt": 10,
            "theme": "obsidian", "background": "#080709", "sfx_gain_db": -24.0,
        },
        "chapters": [
            {
                "id": "ch01_quickbite_wires_vs_kafka",
                "title": "QuickBite Order, 500 Timeout Crash & orders.placed Log",
                "mood": "analytical", "duration": DUR,
                "items": items, "camera": camera, "actions": [], "cutaways": [],
            }
        ],
    }

    out_path = ENG_EP / "episode_kafka_ch01_v1.json"
    out_path.write_text(json.dumps(sb, indent=2, ensure_ascii=False), encoding="utf-8")
    shutil.copy2(out_path, KAFKA_ROOT / out_path.name)
    print(f"Wrote {out_path.name}: dur={DUR}s ({round(DUR*FPS)} frames), items={len(items)}, cam={len(camera)}")


if __name__ == "__main__":
    main()
