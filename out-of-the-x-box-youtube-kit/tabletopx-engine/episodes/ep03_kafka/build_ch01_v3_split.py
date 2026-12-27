"""Build EP03 Apache Kafka 4.0.0 — Chunk 01 v3 (Full-Screen Side-by-Side Split Layout).

Every sticker (LEFT) and its explanation plugin (RIGHT) stay TOGETHER on ONE steady screen,
sized large to fill almost the entire 1920x1080 viewport cleanly with zero overlaps.
Uses 4x upscaled HD stickers (media/stickers_hd/) so text stays razor-sharp!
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
    # At zoom ~1.22, visible world span is ~1574 x 885 px around each station center.
    # Place sticker on LEFT (cx - 355) and explanation card on RIGHT (cx + 355) -> fills ~92% of screen!
    items = [
        # ---- STATION A (center 1200, 820): Direct Red Wires (0.0 - 16.8s) ----
        {
            "id": "a_direct_wires",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/001_direct_wires.png",
            "x": 850, "y": 820, "width": 640, "height": 628, "rest_rotate": -1.2, "z_index": 30,
            "enter_at": 0.2, "enter": {"style": "feather_drop", "duration": 2.8, "lensCover": True, "approachEnd": 0.60},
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
            "x": 1575, "y": 820, "width": 620, "height": 300, "rest_rotate": 2.0, "z_index": 26,
            "enter_at": 11.4, "enter": {"style": "stamp", "duration": 0.95},
            "exit_at": 16.3, "exit": {"style": "desk_sweep", "duration": 0.45},
            "sfx": "stamp_hit",
        },

        # ---- STATION B (center 3200, 820): Email Server Crash (16.8 - 28.6s) ----
        {
            "id": "b_cascade_crash",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/002_cascade_crash.png",
            "x": 2845, "y": 820, "width": 640, "height": 628, "rest_rotate": 1.2, "z_index": 32,
            "enter_at": 17.0, "enter": {"style": "feather_drop", "duration": 2.7, "lensCover": True, "approachEnd": 0.60},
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
            "x": 3570, "y": 820, "width": 640, "height": 420, "rest_rotate": -0.8, "z_index": 26,
            "enter_at": 20.6, "enter": {"style": "popup_hinge", "duration": 1.1},
            "exit_at": 28.1, "exit": {"style": "redact_wipe_out", "duration": 0.45},
            "sfx": "switch_click",
        },

        # ---- STATION C (center 5000, 820): Enter Kafka Log (28.6 - 38.4s) ----
        {
            "id": "c_enter_kafka",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/003_enter_kafka_log.png",
            "x": 4675, "y": 820, "width": 650, "height": 632, "rest_rotate": -1.0, "z_index": 30,
            "enter_at": 28.8, "enter": {"style": "map_unfold", "duration": 1.5},
            "exit_at": 37.9, "exit": {"style": "page_peel", "duration": 0.5},
            "breeze": True, "sfx": "page_flip",
        },
        {
            "id": "c_circle",
            "type": "sketch_annotation",
            "shape": "circle",
            "color": "#E11D2E",
            "stroke_width": 6,
            "draw_duration": 0.75,
            "label": "orders.placed",
            "seed": 19,
            "x": 4675, "y": 825, "width": 700, "height": 670, "rest_rotate": -0.6, "z_index": 34,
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
            "x": 5385, "y": 820, "width": 610, "height": 295, "rest_rotate": 1.8, "z_index": 26,
            "enter_at": 32.0, "enter": {"style": "stamp", "duration": 0.9},
            "exit_at": 37.9, "exit": {"style": "desk_sweep", "duration": 0.45},
            "sfx": "stamp_hit",
        },

        # ---- STATION D (center 3200, 1980): Write Once, Done (38.4 - 47.9s) ----
        {
            "id": "d_write_once",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/004_write_once_done.png",
            "x": 2845, "y": 1980, "width": 650, "height": 562, "rest_rotate": 1.2, "z_index": 30,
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
            "x": 3570, "y": 1980, "width": 620, "height": 300, "rest_rotate": -2.0, "z_index": 28,
            "enter_at": 43.8, "enter": {"style": "stamp", "duration": 0.9},
            "exit_at": 47.4, "exit": {"style": "fade", "duration": 0.4},
            "sfx": "stamp_hit",
        },

        # ---- STATION E (center 1200, 1980): 5-Team Fan-Out (47.9 - 59.0s) ----
        {
            "id": "e_fan_out",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/005_5_team_fan_out.png",
            "x": 850, "y": 1980, "width": 640, "height": 628, "rest_rotate": -1.2, "z_index": 32,
            "enter_at": 48.1, "enter": {"style": "feather_drop", "duration": 2.7, "lensCover": True, "approachEnd": 0.60},
            "breeze": True, "sfx": "page_flip",
        },
        {
            "id": "e_org_fanout",
            "type": "org_chart_hierarchy",
            "title": "INDEPENDENT FAN-OUT",
            "root": "orders.placed [SLOT 0]",
            "children": "KITCHEN,DRIVER,PAYMENT,EMAIL,STATS",
            "x": 1575, "y": 1980, "width": 650, "height": 340, "rest_rotate": 0.6, "z_index": 26,
            "enter_at": 52.0, "enter": {"style": "tear_extract", "duration": 1.25},
            "sfx": "tape_rip",
        },
    ]

    # ONE steady, full-screen camera per station (zero mid-explanation jumps!)
    camera = [
        {"t": 0.0,  "x": 1200, "y": 820,  "zoom": 1.22, "drift": 0.25, "driftMode": "handheld"},
        {"t": 16.3, "x": 1200, "y": 820,  "zoom": 1.25, "ease": "slow_creep_in", "drift": 0.22, "driftMode": "handheld"},

        {"t": 17.0, "x": 3200, "y": 820,  "zoom": 1.22, "ease": "whip_pan", "drift": 0.25, "driftMode": "handheld"},
        {"t": 28.1, "x": 3200, "y": 820,  "zoom": 1.25, "ease": "slow_creep_in", "drift": 0.22, "driftMode": "handheld"},

        {"t": 28.9, "x": 5020, "y": 820,  "zoom": 1.20, "ease": "curved_arc_pan", "arcY": -70, "drift": 0.25, "driftMode": "handheld"},
        {"t": 37.9, "x": 5020, "y": 820,  "zoom": 1.23, "ease": "slow_creep_in", "drift": 0.22, "driftMode": "handheld"},

        {"t": 38.8, "x": 3200, "y": 1980, "zoom": 1.22, "ease": "dolly_reveal", "drift": 0.25, "driftMode": "handheld"},
        {"t": 47.4, "x": 3200, "y": 1980, "zoom": 1.25, "ease": "slow_creep_in", "drift": 0.22, "driftMode": "handheld"},

        {"t": 48.2, "x": 1200, "y": 1980, "zoom": 1.22, "ease": "curved_arc_pan", "arcY": 70, "drift": 0.25, "driftMode": "handheld"},
        {"t": DUR,  "x": 1200, "y": 1980, "zoom": 1.25, "ease": "slow_creep_in", "drift": 0.22, "driftMode": "handheld"},
    ]

    sb = {
        "meta": {
            "title": "EP03 Kafka 4.0 Chunk 01 v3 — Full-Screen Left/Right Split (HD 4x)",
            "width": 1920, "height": 1080, "fps": FPS, "duration": DUR,
            "world_width": 6400, "world_height": 3400, "tableTilt": 10,
            "theme": "obsidian", "background": "#080709", "sfx_gain_db": -24.0,
        },
        "chapters": [
            {
                "id": "ch01_v3_split",
                "title": "QuickBite Order — Full-Screen Side-by-Side (HD 4x)",
                "mood": "analytical", "duration": DUR,
                "items": items, "camera": camera, "actions": [], "cutaways": [],
            }
        ],
    }

    out_path = ENG_EP / "episode_kafka_ch01_v3_split.json"
    out_path.write_text(json.dumps(sb, indent=2, ensure_ascii=False), encoding="utf-8")
    shutil.copy2(out_path, KAFKA_ROOT / out_path.name)
    print(f"Wrote {out_path.name}: dur={DUR}s ({round(DUR*FPS)} frames), items={len(items)}, cam={len(camera)}")


if __name__ == "__main__":
    main()
