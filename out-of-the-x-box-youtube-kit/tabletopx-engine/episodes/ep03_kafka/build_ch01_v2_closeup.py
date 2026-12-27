"""Build EP03 Apache Kafka 4.0.0 — Chunk 01 v2 Ultra-Crisp Full Close-Up.

Uses 4x upscaled HD stickers (media/stickers_hd/) + solo macro close-up camera beats
(1.74x - 1.88x) on every sticker AND every native-vector DOM plugin card.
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
        # ---- STATION A: Direct Red Wires (0.0 - 16.8s) ----
        {
            "id": "a_direct_wires",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/001_direct_wires.png",
            "x": 1150, "y": 820, "width": 470, "height": 462, "rest_rotate": -1.5, "z_index": 30,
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
            "x": 1760, "y": 825, "width": 410, "height": 195, "rest_rotate": 2.4, "z_index": 26,
            "enter_at": 11.4, "enter": {"style": "stamp", "duration": 1.0},
            "exit_at": 16.3, "exit": {"style": "desk_sweep", "duration": 0.45},
            "sfx": "stamp_hit",
        },

        # ---- STATION B: Email Server Crash & Cascade Timeout (16.8 - 28.6s) ----
        {
            "id": "b_cascade_crash",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/002_cascade_crash.png",
            "x": 2520, "y": 820, "width": 470, "height": 462, "rest_rotate": 1.4, "z_index": 32,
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
            "x": 3180, "y": 820, "width": 480, "height": 310, "rest_rotate": -0.8, "z_index": 26,
            "enter_at": 20.6, "enter": {"style": "popup_hinge", "duration": 1.15},
            "exit_at": 28.1, "exit": {"style": "redact_wipe_out", "duration": 0.45},
            "sfx": "switch_click",
        },

        # ---- STATION C: Enter Apache Kafka Log (28.6 - 38.4s) ----
        {
            "id": "c_enter_kafka",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/003_enter_kafka_log.png",
            "x": 4020, "y": 820, "width": 485, "height": 455, "rest_rotate": -1.2, "z_index": 30,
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
            "x": 4020, "y": 825, "width": 535, "height": 495, "rest_rotate": -0.6, "z_index": 34,
            "enter_at": 34.4, "enter": {"style": "pop", "duration": 0.6},
            "exit_at": 37.9, "exit": {"style": "fade", "duration": 0.35},
            "sfx": "marker_swipe",
        },

        # ---- STATION D: Write Once, Drop in Slot 0, Done! (38.4 - 47.9s) ----
        {
            "id": "d_write_once",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/004_write_once_done.png",
            "x": 2740, "y": 1760, "width": 475, "height": 462, "rest_rotate": 1.2, "z_index": 30,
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
            "x": 3390, "y": 1760, "width": 405, "height": 195, "rest_rotate": -2.4, "z_index": 28,
            "enter_at": 43.8, "enter": {"style": "stamp", "duration": 0.95},
            "exit_at": 47.4, "exit": {"style": "fade", "duration": 0.4},
            "sfx": "stamp_hit",
        },

        # ---- STATION E: 5-Team Independent Fan-Out (47.9 - 59.0s) ----
        {
            "id": "e_fan_out",
            "type": "die_cut_sticker_frame",
            "src": "media/stickers_hd/005_5_team_fan_out.png",
            "x": 1350, "y": 1760, "width": 475, "height": 462, "rest_rotate": -1.2, "z_index": 32,
            "enter_at": 48.1, "enter": {"style": "feather_drop", "duration": 2.9, "lensCover": True, "approachEnd": 0.60},
            "breeze": True, "sfx": "page_flip",
        },
        {
            "id": "e_org_fanout",
            "type": "org_chart_hierarchy",
            "title": "INDEPENDENT FAN-OUT",
            "root": "orders.placed [SLOT 0]",
            "children": "KITCHEN,DRIVER,PAYMENT,EMAIL,STATS",
            "x": 2080, "y": 1760, "width": 540, "height": 280, "rest_rotate": 0.6, "z_index": 26,
            "enter_at": 52.0, "enter": {"style": "tear_extract", "duration": 1.3},
            "sfx": "tape_rip",
        },
    ]

    # Solo full close-up camera moves (1.74x - 1.88x) — every sticker & vector plugin fills the screen!
    camera = [
        # Station A: solo macro on 001 -> slide right to 5 DIRECT WIRES stamp
        {"t": 0.0,  "x": 1150, "y": 820,  "zoom": 1.82, "drift": 0.38, "driftMode": "handheld"},
        {"t": 10.6, "x": 1155, "y": 820,  "zoom": 1.88, "ease": "slow_creep_in", "drift": 0.35, "driftMode": "handheld"},
        {"t": 12.2, "x": 1760, "y": 825,  "zoom": 1.80, "ease": "curved_arc_pan", "arcY": -40, "drift": 0.35, "driftMode": "handheld"},
        {"t": 16.3, "x": 1765, "y": 825,  "zoom": 1.86, "ease": "slow_creep_in", "drift": 0.35, "driftMode": "handheld"},

        # Station B: solo macro on 002 -> crisp glide to 500 TIMEOUT alerts
        {"t": 17.0, "x": 2520, "y": 820,  "zoom": 1.82, "ease": "whip_pan", "drift": 0.38, "driftMode": "handheld"},
        {"t": 20.2, "x": 2525, "y": 820,  "zoom": 1.88, "ease": "slow_creep_in", "drift": 0.35, "driftMode": "handheld"},
        {"t": 21.8, "x": 3180, "y": 820,  "zoom": 1.76, "ease": "curved_arc_pan", "arcY": -35, "drift": 0.35, "driftMode": "handheld"},
        {"t": 28.1, "x": 3185, "y": 820,  "zoom": 1.82, "ease": "slow_creep_in", "drift": 0.35, "driftMode": "handheld"},

        # Station C: solo macro on 003 + hand-drawn red orders.placed circle
        {"t": 28.9, "x": 4020, "y": 820,  "zoom": 1.80, "ease": "curved_arc_pan", "arcY": -80, "drift": 0.38, "driftMode": "handheld"},
        {"t": 37.9, "x": 4025, "y": 820,  "zoom": 1.88, "ease": "slow_creep_in", "drift": 0.35, "driftMode": "handheld"},

        # Station D: solo macro on 004 -> glide to SLOT 0 DONE stamp
        {"t": 38.8, "x": 2740, "y": 1760, "zoom": 1.82, "ease": "dolly_reveal", "drift": 0.38, "driftMode": "handheld"},
        {"t": 43.2, "x": 2745, "y": 1760, "zoom": 1.88, "ease": "slow_creep_in", "drift": 0.35, "driftMode": "handheld"},
        {"t": 44.6, "x": 3390, "y": 1760, "zoom": 1.82, "ease": "curved_arc_pan", "arcY": 35, "drift": 0.35, "driftMode": "handheld"},
        {"t": 47.4, "x": 3395, "y": 1760, "zoom": 1.86, "ease": "slow_creep_in", "drift": 0.35, "driftMode": "handheld"},

        # Station E: solo macro on 005 -> glide to INDEPENDENT FAN-OUT tree
        {"t": 48.2, "x": 1350, "y": 1760, "zoom": 1.82, "ease": "whip_pan", "drift": 0.38, "driftMode": "handheld"},
        {"t": 51.6, "x": 1355, "y": 1760, "zoom": 1.88, "ease": "slow_creep_in", "drift": 0.35, "driftMode": "handheld"},
        {"t": 53.2, "x": 2080, "y": 1760, "zoom": 1.74, "ease": "curved_arc_pan", "arcY": 35, "drift": 0.35, "driftMode": "handheld"},
        {"t": DUR,  "x": 2085, "y": 1760, "zoom": 1.80, "ease": "slow_creep_in", "drift": 0.35, "driftMode": "handheld"},
    ]

    sb = {
        "meta": {
            "title": "EP03 Kafka 4.0 Chunk 01 v2 — HD 4x Full Close-Up (Zero Pixelation)",
            "width": 1920, "height": 1080, "fps": FPS, "duration": DUR,
            "world_width": 6000, "world_height": 3400, "tableTilt": 10,
            "theme": "obsidian", "background": "#080709", "sfx_gain_db": -24.0,
        },
        "chapters": [
            {
                "id": "ch01_v2_closeup",
                "title": "QuickBite Order, 500 Timeout Crash & orders.placed Log (HD Close-Up)",
                "mood": "analytical", "duration": DUR,
                "items": items, "camera": camera, "actions": [], "cutaways": [],
            }
        ],
    }

    out_path = ENG_EP / "episode_kafka_ch01_v2_closeup.json"
    out_path.write_text(json.dumps(sb, indent=2, ensure_ascii=False), encoding="utf-8")
    shutil.copy2(out_path, KAFKA_ROOT / out_path.name)
    print(f"Wrote {out_path.name}: dur={DUR}s ({round(DUR*FPS)} frames), items={len(items)}, cam={len(camera)}")


if __name__ == "__main__":
    main()
