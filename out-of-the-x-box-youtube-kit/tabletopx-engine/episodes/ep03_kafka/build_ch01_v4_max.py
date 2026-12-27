"""Build EP03 Apache Kafka 4.0.0 — Chunk 01 v4 (EDGE-TO-EDGE MAX TUTORIAL SCALE).

Zero wasted black margins! At zoom=1.0, visible canvas is full 1920x1080 px:
  - LEFT  4x HD sticker: ~940 x 920 px (fills ~88% of screen height!)
  - RIGHT explanation card: ~820 px wide (sits tight beside sticker, zero dead gap!)
UI-first: no premature MP4 render.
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
        # ---- STATION A (center 1200, 700): 001 Direct Wires (0.0 - 16.8s) ----
        {
            "id": "a_direct_wires",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/001_direct_wires.png",
            "x": 740, "y": 700, "width": 940, "height": 922, "rest_rotate": 0, "z_index": 30,
            "enter_at": 0.2, "enter": {"style": "feather_drop", "duration": 2.8, "lensCover": True, "approachEnd": 0.58},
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
            "x": 1685, "y": 700, "width": 810, "height": 410, "rest_rotate": 1.2, "z_index": 26,
            "enter_at": 11.4, "enter": {"style": "stamp", "duration": 0.95},
            "exit_at": 16.3, "exit": {"style": "desk_sweep", "duration": 0.45},
            "sfx": "stamp_hit",
        },

        # ---- STATION B (center 3400, 700): 002 Cascade Crash (16.8 - 28.6s) ----
        {
            "id": "b_cascade_crash",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/002_cascade_crash.png",
            "x": 2940, "y": 700, "width": 940, "height": 922, "rest_rotate": 0, "z_index": 32,
            "enter_at": 17.0, "enter": {"style": "feather_drop", "duration": 2.7, "lensCover": True, "approachEnd": 0.58},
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
            "x": 3885, "y": 700, "width": 810, "height": 580, "rest_rotate": 0, "z_index": 26,
            "enter_at": 20.6, "enter": {"style": "popup_hinge", "duration": 1.1},
            "exit_at": 28.1, "exit": {"style": "redact_wipe_out", "duration": 0.45},
            "sfx": "switch_click",
        },

        # ---- STATION C (center 5600, 700): 003 Enter Kafka Log (28.6 - 38.4s) ----
        {
            "id": "c_enter_kafka",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/003_enter_kafka_log.png",
            "x": 5140, "y": 700, "width": 950, "height": 924, "rest_rotate": 0, "z_index": 30,
            "enter_at": 28.8, "enter": {"style": "map_unfold", "duration": 1.5},
            "exit_at": 37.9, "exit": {"style": "page_peel", "duration": 0.5},
            "breeze": True, "sfx": "page_flip",
        },
        {
            "id": "c_circle",
            "type": "sketch_annotation",
            "shape": "circle",
            "color": "#E11D2E",
            "stroke_width": 8,
            "draw_duration": 0.75,
            "label": "orders.placed",
            "seed": 19,
            "x": 5140, "y": 700, "width": 990, "height": 950, "rest_rotate": 0, "z_index": 34,
            "enter_at": 34.4, "enter": {"style": "pop", "duration": 0.55},
            "exit_at": 37.9, "exit": {"style": "fade", "duration": 0.35},
            "sfx": "marker_swipe",
        },
        {
            "id": "c_topic_stamp",
            "type": "stamp_seal_badge",
            "text": "APACHE KAFKA",
            "subtext": "orders.placed LOG",
            "color": "emerald",
            "shape": "rect",
            "x": 6085, "y": 700, "width": 810, "height": 410, "rest_rotate": 1.0, "z_index": 26,
            "enter_at": 32.0, "enter": {"style": "stamp", "duration": 0.9},
            "exit_at": 37.9, "exit": {"style": "desk_sweep", "duration": 0.45},
            "sfx": "stamp_hit",
        },

        # ---- STATION D (center 3400, 2100): 004 Write Once, Done (38.4 - 47.9s) ----
        {
            "id": "d_write_once",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/004_write_once_done.png",
            "x": 2940, "y": 2100, "width": 960, "height": 830, "rest_rotate": 0, "z_index": 30,
            "enter_at": 38.6, "enter": {"style": "popup_hinge", "duration": 1.25},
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
            "x": 3885, "y": 2100, "width": 810, "height": 410, "rest_rotate": -1.2, "z_index": 28,
            "enter_at": 43.8, "enter": {"style": "stamp", "duration": 0.9},
            "exit_at": 47.4, "exit": {"style": "fade", "duration": 0.4},
            "sfx": "stamp_hit",
        },

        # ---- STATION E (center 1200, 2100): 005 5-Team Fan-Out (47.9 - 59.0s) ----
        {
            "id": "e_fan_out",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/005_5_team_fan_out.png",
            "x": 740, "y": 2100, "width": 940, "height": 942, "rest_rotate": 0, "z_index": 32,
            "enter_at": 48.1, "enter": {"style": "feather_drop", "duration": 2.7, "lensCover": True, "approachEnd": 0.58},
            "breeze": True, "sfx": "page_flip",
        },
        {
            "id": "e_org_fanout",
            "type": "org_chart_hierarchy",
            "title": "INDEPENDENT FAN-OUT",
            "root": "orders.placed [SLOT 0]",
            "children": "KITCHEN,DRIVER,PAYMENT,EMAIL,STATS",
            "x": 1685, "y": 2100, "width": 810, "height": 470, "rest_rotate": 0, "z_index": 26,
            "enter_at": 52.0, "enter": {"style": "tear_extract", "duration": 1.25},
            "sfx": "tape_rip",
        },
    ]

    # zoom=1.0 -> full exact 1920x1080 canvas per station, zero wasted margins!
    camera = [
        {"t": 0.0,  "x": 1200, "y": 700,  "zoom": 1.00, "drift": 0.14, "driftMode": "handheld"},
        {"t": 16.3, "x": 1200, "y": 700,  "zoom": 1.02, "ease": "slow_creep_in", "drift": 0.14, "driftMode": "handheld"},

        {"t": 17.0, "x": 3400, "y": 700,  "zoom": 1.00, "ease": "whip_pan", "drift": 0.14, "driftMode": "handheld"},
        {"t": 28.1, "x": 3400, "y": 700,  "zoom": 1.02, "ease": "slow_creep_in", "drift": 0.14, "driftMode": "handheld"},

        {"t": 28.9, "x": 5600, "y": 700,  "zoom": 1.00, "ease": "curved_arc_pan", "arcY": -60, "drift": 0.14, "driftMode": "handheld"},
        {"t": 37.9, "x": 5600, "y": 700,  "zoom": 1.02, "ease": "slow_creep_in", "drift": 0.14, "driftMode": "handheld"},

        {"t": 38.8, "x": 3400, "y": 2100, "zoom": 1.00, "ease": "dolly_reveal", "drift": 0.14, "driftMode": "handheld"},
        {"t": 47.4, "x": 3400, "y": 2100, "zoom": 1.02, "ease": "slow_creep_in", "drift": 0.14, "driftMode": "handheld"},

        {"t": 48.2, "x": 1200, "y": 2100, "zoom": 1.00, "ease": "curved_arc_pan", "arcY": 60, "drift": 0.14, "driftMode": "handheld"},
        {"t": DUR,  "x": 1200, "y": 2100, "zoom": 1.02, "ease": "slow_creep_in", "drift": 0.14, "driftMode": "handheld"},
    ]

    sb = {
        "meta": {
            "title": "EP03 Kafka 4.0 Chunk 01 v4 — Max Edge-to-Edge Tutorial Layout (HD 4x)",
            "width": 1920, "height": 1080, "fps": FPS, "duration": DUR,
            "world_width": 6800, "world_height": 3400, "tableTilt": 2,
            "theme": "obsidian", "background": "#080709", "sfx_gain_db": -24.0,
        },
        "chapters": [
            {
                "id": "ch01_v4_max",
                "title": "QuickBite Order — Max Edge-to-Edge Tutorial (HD 4x)",
                "mood": "analytical", "duration": DUR,
                "items": items, "camera": camera, "actions": [], "cutaways": [],
            }
        ],
    }

    out_path = ENG_EP / "episode_kafka_ch01_v4_max.json"
    out_path.write_text(json.dumps(sb, indent=2, ensure_ascii=False), encoding="utf-8")
    shutil.copy2(out_path, KAFKA_ROOT / out_path.name)
    print(f"Wrote {out_path.name}: dur={DUR}s ({round(DUR*FPS)} frames), items={len(items)}, cam={len(camera)}")


if __name__ == "__main__":
    main()
