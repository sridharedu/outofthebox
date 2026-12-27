"""Build EP03 Apache Kafka 4.0.0 ("QuickBite") — Half A: Chunks 02..08 (Stickers 006..140).

Generates:
  episodes/ep03_kafka/episode_kafka_ch02.json .. episode_kafka_ch08.json

All station timestamps are aligned to real spoken pauses verified via FFmpeg silencedetect
and direct WAV ear-checks on kafka_ch02.wav .. kafka_ch08.wav.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from PIL import Image

ENG_EP = Path(
    r"C:\Users\sridh\Documents\MY WORLD\OUT OF THE X BOX\out-of-the-x-box-youtube-kit\tabletopx-engine\episodes\ep03_kafka"
)
SRC_PACK = Path(
    r"C:\Users\sridh\Documents\MY WORLD\OUT OF THE X BOX\out-of-the-x-box-youtube-kit\KAFKA\kafka_4_0_0_300_stickers_pack"
)

FPS = 30
X_CENTERS = [1050, 3050, 5050, 7050]
Y_CENTERS = [650, 1850, 3050, 4250, 5450, 6650]

STICKER_ENTER_STYLES_LONG = [
    "feather_drop",
    "map_unfold",
    "popup_hinge",
    "slide_in",
    "tape_down",
    "unroll",
    "tear_extract",
    "paper_riffle",
    "pin_anchor",
]
STICKER_ENTER_STYLES_SHORT = [
    "map_unfold",
    "popup_hinge",
    "slide_in",
    "tape_down",
    "unroll",
    "tear_extract",
    "paper_riffle",
    "pin_anchor",
]
EXIT_STYLES = [
    "page_peel",
    "fold_away",
    "desk_sweep",
    "redact_wipe_out",
    "stack_tuck",
    "slide_out",
    "fade",
]
CARD_ENTER_STYLES = [
    "stamp",
    "popup_hinge",
    "map_unfold",
    "tear_extract",
    "slide_in",
    "tape_down",
    "unroll",
    "pop",
    "paper_riffle",
    "pin_anchor",
    "ticker_feed",
]
CAM_EASES = [
    ("whip_pan", {}),
    ("curved_arc_pan", {"arcY": -60}),
    ("dolly_reveal", {}),
    ("tabletop_glide", {}),
    ("curved_arc_pan", {"arcY": 60}),
    ("rack_focus_glide", {}),
]

STICKER_SFX = ["page_flip", "card_thud", "paper_slap", "soft_whoosh", "tape_rip"]
CARD_SFX = {
    "stamp_seal_badge": "stamp_hit",
    "notification_stack": "switch_click",
    "org_chart_hierarchy": "tape_rip",
    "split_versus_card": "paper_slap",
    "receipt_ledger_roll": "paper_slap",
    "funnel_pyramid_model": "card_thud",
    "heatmap_matrix_grid": "card_thud",
    "bar_chart_race": "card_thud",
    "gauge_dial_meter": "switch_click",
    "process_cycle_wheel": "soft_whoosh",
    "formula_chalkboard": "marker_swipe",
    "timeline_ribbon_scrub": "page_flip",
    "index_card_stack": "page_flip",
    "domino_chain": "card_thud",
    "balance_scale_tilt": "card_thud",
    "pie_donut_breakdown": "card_thud",
    "stat_odometer_counter": "coin_clink",
    "quote_monolith_card": "card_thud",
    "blueprint_exploded_layers": "page_flip",
    "sankey_money_flow": "paper_slap",
    "magnifying_glass_scan": "soft_whoosh",
    "myth_bust_shredder": "tape_rip",
    "venn_overlap_diagram": "card_thud",
    "countdown_clock": "switch_click",
    "ratio_split_meter": "switch_click",
    "redacted_file_reveal": "tape_rip",
    "torn_paper_headline": "paper_slap",
    "line_area_trend": "card_thud",
    "kinetic_title_stamp": "stamp_hit",
    "missing_rung_ladder": "card_thud",
    "chat_thread_bubbles": "mouse_click",
    "law_gazette_amendment": "paper_slap",
}

CARD_HEIGHTS = {
    "stamp_seal_badge": 390,
    "notification_stack": 500,
    "org_chart_hierarchy": 470,
    "split_versus_card": 430,
    "receipt_ledger_roll": 480,
    "funnel_pyramid_model": 430,
    "heatmap_matrix_grid": 420,
    "bar_chart_race": 450,
    "gauge_dial_meter": 420,
    "process_cycle_wheel": 460,
    "formula_chalkboard": 430,
    "timeline_ribbon_scrub": 380,
    "index_card_stack": 470,
    "domino_chain": 380,
    "balance_scale_tilt": 410,
    "pie_donut_breakdown": 440,
    "stat_odometer_counter": 370,
    "quote_monolith_card": 380,
    "blueprint_exploded_layers": 450,
    "sankey_money_flow": 420,
    "magnifying_glass_scan": 410,
    "myth_bust_shredder": 400,
    "venn_overlap_diagram": 430,
    "countdown_clock": 370,
    "ratio_split_meter": 370,
    "redacted_file_reveal": 440,
    "torn_paper_headline": 370,
    "line_area_trend": 440,
    "kinetic_title_stamp": 380,
    "missing_rung_ladder": 480,
    "chat_thread_bubbles": 470,
    "law_gazette_amendment": 420,
}


def fit_sticker(orig_w: int, orig_h: int) -> tuple[int, int]:
    scale = min(940.0 / orig_w, 922.0 / orig_h)
    return int(round(orig_w * scale)), int(round(orig_h * scale))


def load_sticker_index() -> dict[int, tuple[str, int, int]]:
    idx: dict[int, tuple[str, int, int]] = {}
    for p in sorted(SRC_PACK.glob("*.png")):
        if len(p.name) >= 3 and p.name[:3].isdigit():
            num = int(p.name[:3])
            with Image.open(p) as im:
                idx[num] = (p.name, im.width, im.height)
    return idx


def serpentine_coord(i: int) -> tuple[int, int]:
    row = i // 4
    col = i % 4 if row % 2 == 0 else 3 - (i % 4)
    return X_CENTERS[col], Y_CENTERS[row]


def _pick_distinct(candidates: list[str], start_idx: int, forbidden: set[str]) -> str:
    for offset in range(len(candidates)):
        cand = candidates[(start_idx + offset) % len(candidates)]
        if cand not in forbidden:
            return cand
    return candidates[start_idx % len(candidates)]


def _card_enter_duration(style: str, available: float) -> float:
    base = {
        "stamp": 0.85,
        "pop": 0.70,
        "pin_anchor": 0.75,
        "paper_riffle": 0.90,
        "ticker_feed": 0.95,
        "slide_in": 1.00,
        "tape_down": 1.00,
        "popup_hinge": 1.05,
        "tear_extract": 1.10,
        "map_unfold": 1.15,
        "unroll": 1.15,
    }.get(style, 0.95)
    return round(min(1.4, max(0.45, min(base, available - 0.1))), 2)


def _sticker_enter_duration(style: str, available: float) -> float:
    if style == "feather_drop":
        return round(min(2.35, max(1.2, available - 0.35)), 2)
    base = {
        "pin_anchor": 0.85,
        "paper_riffle": 0.95,
        "popup_hinge": 1.15,
        "slide_in": 1.15,
        "tape_down": 1.15,
        "unroll": 1.25,
        "tear_extract": 1.20,
        "map_unfold": 1.30,
    }.get(style, 1.15)
    return round(min(base, max(0.55, available - 0.25)), 2)


def build_chunk_json(spec: dict[str, Any], sticker_index: dict[int, tuple[str, int, int]]) -> dict[str, Any]:
    cid = spec["id"]
    dur = float(spec["duration"])
    stations: list[dict[str, Any]] = spec["stations"]

    items: list[dict[str, Any]] = []
    camera: list[dict[str, Any]] = []
    max_cy = 650

    prev_item_type: str | None = None
    prev_item_enter_style: str | None = None
    prev_sticker_enter_style: str | None = None
    prev_sticker_exit_style: str | None = None

    for idx, st in enumerate(stations):
        num = int(st["num"])
        t0 = float(st["t0"])
        t1 = float(st["t1"])
        st_dur = round(t1 - t0, 3)
        is_last = idx == len(stations) - 1
        cx, cy = serpentine_coord(idx)
        max_cy = max(max_cy, cy)

        fname, orig_w, orig_h = sticker_index[num]
        sw, sh = fit_sticker(orig_w, orig_h)

        # ---- Camera keyframes for this station ----
        if idx == 0:
            camera.append({
                "t": 0.0, "x": cx, "y": cy, "zoom": 1.00,
                "drift": 0.14, "driftMode": "handheld",
            })
        else:
            ease_name, ease_extra = CAM_EASES[(idx - 1) % len(CAM_EASES)]
            cam_in: dict[str, Any] = {
                "t": round(t0 + 0.15, 2),
                "x": cx,
                "y": cy,
                "zoom": 1.00,
                "ease": ease_name,
                "drift": 0.14,
                "driftMode": "handheld",
            }
            cam_in.update(ease_extra)
            camera.append(cam_in)

        cam_hold_t = dur if is_last else round(t1 - 0.50, 2)
        camera.append({
            "t": cam_hold_t,
            "x": cx,
            "y": cy,
            "zoom": 1.02,
            "ease": "slow_creep_in",
            "drift": 0.14,
            "driftMode": "handheld",
        })

        # ---- Left HD Sticker ----
        exit_at = None if is_last else round(t1 - 0.55, 2)
        s_enter_at = round(t0 + (0.20 if idx == 0 else 0.15), 2)
        s_avail = (dur - s_enter_at) if exit_at is None else (exit_at - s_enter_at - 0.20)

        style_pool = STICKER_ENTER_STYLES_LONG if (st_dur >= 5.2 and s_avail >= 1.8) else STICKER_ENTER_STYLES_SHORT
        forbidden_s = {x for x in (prev_item_enter_style, prev_sticker_enter_style) if x}
        s_style = _pick_distinct(style_pool, idx + int(cid[-2:]), forbidden_s)
        s_enter_dur = _sticker_enter_duration(s_style, s_avail)
        s_enter: dict[str, Any] = {"style": s_style, "duration": s_enter_dur}
        if s_style == "feather_drop":
            s_enter["lensCover"] = True
            s_enter["approachEnd"] = 0.58

        sticker_item: dict[str, Any] = {
            "id": f"s{num:03d}_sticker",
            "type": "die_cut_sticker_frame",
            "src": f"media/stickers_hd/{fname}",
            "x": cx - 460,
            "y": cy,
            "width": sw,
            "height": sh,
            "rest_rotate": 0,
            "z_index": 30,
            "enter_at": s_enter_at,
            "enter": s_enter,
            "breeze": True,
            "sfx": STICKER_SFX[idx % len(STICKER_SFX)],
        }
        if exit_at is not None:
            s_exit_style = _pick_distinct(EXIT_STYLES, idx + int(cid[-2:]), {prev_sticker_exit_style or ""})
            sticker_item["exit_at"] = exit_at
            sticker_item["exit"] = {"style": s_exit_style, "duration": 0.45}
            prev_sticker_exit_style = s_exit_style

        assert prev_item_type != sticker_item["type"], f"Adjacent type repeat before {sticker_item['id']}"
        assert prev_item_enter_style != s_style, f"Adjacent enter.style repeat before {sticker_item['id']}"
        if exit_at is not None:
            assert sticker_item["enter_at"] + s_enter_dur <= exit_at - 0.19, (
                f"Timing violation on {sticker_item['id']}"
            )
        items.append(sticker_item)
        prev_item_type = sticker_item["type"]
        prev_item_enter_style = s_style
        prev_sticker_enter_style = s_style

        # ---- Right Native-Vector Card ----
        card_spec = dict(st["card"])
        card_type = card_spec["type"]
        if card_type == prev_item_type:
            raise ValueError(f"{cid} station {num}: card type {card_type} repeats previous item")

        c_enter_at = round(t0 + min(1.45, max(0.35, st_dur * 0.22)), 2)
        c_avail = (dur - c_enter_at) if exit_at is None else (exit_at - c_enter_at - 0.20)
        if exit_at is not None and c_avail < 0.55:
            c_enter_at = round(max(t0 + 0.25, exit_at - 1.15), 2)
            c_avail = exit_at - c_enter_at - 0.20

        has_sketch = "sketch" in st and st["sketch"] is not None
        forbidden_c = {s_style}
        if has_sketch:
            forbidden_c.add("pop")
        preferred_c = card_spec.pop("preferred_enter", None)
        if preferred_c and preferred_c not in forbidden_c and preferred_c in CARD_ENTER_STYLES:
            c_style = preferred_c
        else:
            c_style = _pick_distinct(CARD_ENTER_STYLES, idx * 3 + int(cid[-2:]), forbidden_c)
        c_enter_dur = _card_enter_duration(c_style, c_avail)

        # Build odometer keys chapter-relatively if stat_odometer_counter
        if card_type == "stat_odometer_counter":
            v0 = card_spec.pop("v0")
            v1 = card_spec.pop("v1")
            k_end = round(min((dur - 0.4) if exit_at is None else (exit_at - 0.45), c_enter_at + 2.0), 2)
            k_start = round(c_enter_at + 0.15, 2)
            if k_end <= k_start:
                k_end = round(k_start + 0.4, 2)
            card_spec["keys"] = [
                {"t": k_start, "value": v0},
                {"t": k_end, "value": v1},
            ]

        c_height = card_spec.pop("height", CARD_HEIGHTS.get(card_type, 430))
        c_sfx = card_spec.pop("sfx", CARD_SFX.get(card_type, "card_thud"))
        c_rotate = card_spec.pop("rest_rotate", 0)

        card_item: dict[str, Any] = {
            "id": f"s{num:03d}_card",
            **card_spec,
            "x": cx + 485,
            "y": cy,
            "width": 810,
            "height": c_height,
            "rest_rotate": c_rotate,
            "z_index": 26,
            "enter_at": c_enter_at,
            "enter": {"style": c_style, "duration": c_enter_dur},
            "sfx": c_sfx,
        }
        if exit_at is not None:
            c_exit_style = EXIT_STYLES[(idx + 3) % len(EXIT_STYLES)]
            card_item["exit_at"] = exit_at
            card_item["exit"] = {"style": c_exit_style, "duration": 0.45}

        assert prev_item_type != card_item["type"], f"Adjacent type repeat on {card_item['id']}"
        assert prev_item_enter_style != c_style, f"Adjacent enter.style repeat on {card_item['id']}"
        assert c_enter_dur <= 1.4, f"Card enter.duration > 1.4 on {card_item['id']}"
        if exit_at is not None:
            assert card_item["enter_at"] + c_enter_dur <= exit_at - 0.19, (
                f"Timing violation on {card_item['id']}: {card_item['enter_at']}+{c_enter_dur} vs {exit_at}"
            )
        items.append(card_item)
        prev_item_type = card_item["type"]
        prev_item_enter_style = c_style

        # ---- Optional Sketch Annotation (z_index >= 60) ----
        if has_sketch:
            sk = dict(st["sketch"])
            sk_enter_at = round(min((dur - 1.5) if exit_at is None else (exit_at - 1.25), t0 + st_dur * 0.55), 2)
            sk_enter_at = max(round(c_enter_at + 0.35, 2), sk_enter_at)
            sk_style = "pop" if c_style != "pop" else "pin_anchor"
            sk_item: dict[str, Any] = {
                "id": f"s{num:03d}_sketch",
                "type": "sketch_annotation",
                "shape": sk.get("shape", "circle"),
                "color": sk.get("color", "#E11D2E"),
                "stroke_width": 8,
                "draw_duration": 0.65,
                "label": sk.get("label", ""),
                "seed": 17 + num,
                "x": cx - 460,
                "y": cy,
                "width": sw + 36,
                "height": sh + 26,
                "rest_rotate": 0,
                "z_index": 60,
                "enter_at": sk_enter_at,
                "enter": {"style": sk_style, "duration": 0.45},
                "sfx": "marker_swipe",
            }
            if exit_at is not None:
                sk_item["exit_at"] = exit_at
                sk_item["exit"] = {"style": "fade", "duration": 0.35}
                assert sk_item["enter_at"] + 0.45 <= exit_at - 0.19, f"Sketch timing violation on {sk_item['id']}"

            assert prev_item_type != "sketch_annotation"
            assert prev_item_enter_style != sk_style
            items.append(sk_item)
            prev_item_type = "sketch_annotation"
            prev_item_enter_style = sk_style

    world_height = min(8192, max_cy + 650)
    return {
        "meta": {
            "title": spec["meta_title"],
            "width": 1920,
            "height": 1080,
            "fps": FPS,
            "duration": dur,
            "world_width": 8100,
            "world_height": world_height,
            "tableTilt": 2,
            "theme": "obsidian",
            "background": "#080709",
            "sfx_gain_db": -24.0,
        },
        "chapters": [
            {
                "id": cid,
                "title": spec["chapter_title"],
                "mood": spec["mood"],
                "duration": dur,
                "items": items,
                "camera": camera,
                "actions": [],
                "cutaways": [],
            }
        ],
    }


def get_chunk_specs() -> list[dict[str, Any]]:
    return [
        # =====================================================================
        # CHUNK 02 (006..020) — 119.4s (3582 frames)
        # =====================================================================
        {
            "id": "ch02",
            "filename": "episode_kafka_ch02.json",
            "meta_title": "EP03 Kafka 4.0 Chunk 02 — Log vs Queue, Partitions & KRaft Baseline",
            "chapter_title": "Log Mechanics, Partitions & KRaft Baseline",
            "mood": "analytical",
            "duration": 119.4,
            "stations": [
                {
                    "num": 6, "t0": 0.0, "t1": 10.4,
                    "card": {
                        "type": "split_versus_card",
                        "left_kicker": "TRADITIONAL QUEUE",
                        "left_title": "DELETES ON READ",
                        "left_copy": "Once one service reads a message, it vanishes.",
                        "right_kicker": "KAFKA LOG",
                        "right_title": "SLOT 0 STAYS SAFE",
                        "right_copy": "Pizza card remains readable for every team.",
                        "badge": "VS", "accent": "#E11D2E",
                    },
                },
                {
                    "num": 7, "t0": 10.4, "t1": 21.4,
                    "card": {
                        "type": "countdown_clock",
                        "label": "EMAIL SERVICE OUTAGE",
                        "from_seconds": 7200, "to_seconds": 0,
                        "caption": "ONLINE AGAIN -> CATCHES UP SLOTS 0 TO 3",
                    },
                },
                {
                    "num": 8, "t0": 21.4, "t1": 31.6,
                    "card": {
                        "type": "stat_odometer_counter",
                        "variant": "dark",
                        "label": "FRIDAY 8 PM SPIKE BUFFER",
                        "prefix": "", "suffix": " ORDERS", "decimals": 0,
                        "caption": "Held in reservoir log while kitchens pull steadily",
                        "v0": 0, "v1": 10000,
                    },
                },
                {
                    "num": 9, "t0": 31.6, "t1": 38.0,
                    "card": {
                        "type": "index_card_stack",
                        "heading": "4 PARTS INSIDE ONE EVENT",
                        "stagger": 0.42,
                        "cards": [
                            {"code": "01", "text": "KEY: customer_id (routing anchor)"},
                            {"code": "02", "text": "VALUE: Margherita Pizza JSON"},
                            {"code": "03", "text": "TIMESTAMP + TRACE HEADERS"},
                        ],
                    },
                },
                {
                    "num": 10, "t0": 38.0, "t1": 46.6,
                    "card": {
                        "type": "law_gazette_amendment",
                        "section": "KAFKA LOG // APPEND-ONLY RULE",
                        "oldText": "Mutate or overwrite historical slots 0, 1, 2 in place.",
                        "newText": "Slots 0-2 locked forever; new order appends at slot 3.",
                    },
                },
                {
                    "num": 11, "t0": 46.6, "t1": 56.0,
                    "card": {
                        "type": "org_chart_hierarchy",
                        "title": "4 PARALLEL TOPIC LANES",
                        "root": "orders.placed",
                        "children": "P0,P1,P2,P3",
                    },
                    "sketch": {"shape": "circle", "color": "#E11D2E", "label": "4 PARTITIONS"},
                },
                {
                    "num": 12, "t0": 56.0, "t1": 65.0,
                    "card": {
                        "type": "formula_chalkboard",
                        "title": "DETERMINISTIC KEY HASHING",
                        "equation": "lane = hash(key) % 4",
                        "steps": [
                            "01  Blue keys always hash to lane P1",
                            "02  Yellow keys always hash to lane P2",
                            "03  Same customer never jumps lanes",
                        ],
                        "accent": "#38BDF8",
                    },
                },
                {
                    "num": 13, "t0": 65.0, "t1": 72.4,
                    "card": {
                        "type": "stamp_seal_badge",
                        "text": "PER-LANE ORDER",
                        "subtext": "NO GLOBAL ORDER P1 VS P2",
                        "color": "amber", "shape": "rect",
                    },
                },
                {
                    "num": 14, "t0": 72.4, "t1": 80.4,
                    "card": {
                        "type": "magnifying_glass_scan",
                        "header": "NULL-KEY GUEST ORDERS",
                        "body_text": "Orders without a key stick together like magnets in one lane until the batch fills, cutting network chatter.",
                        "focus_label": "STICKY BATCH",
                        "accent": "#FACC15",
                    },
                },
                {
                    "num": 15, "t0": 80.4, "t1": 86.8,
                    "card": {
                        "type": "blueprint_exploded_layers",
                        "title": "3 CLOUD AVAILABILITY ZONES",
                        "layers": "BROKER 1 (AZ-A),BROKER 2 (AZ-B),BROKER 3 (AZ-C)",
                    },
                },
                {
                    "num": 16, "t0": 86.8, "t1": 95.6,
                    "card": {
                        "type": "pie_donut_breakdown",
                        "title": "3x REPLICATION PER LANE",
                        "center_label": "RF = 3",
                        "center_sub": "1 LEADER + 2",
                        "donut": True,
                        "slices": [
                            {"label": "Leader (Crown)", "value": 34},
                            {"label": "Follower Copy 1", "value": 33},
                            {"label": "Follower Copy 2", "value": 33},
                        ],
                    },
                },
                {
                    "num": 17, "t0": 95.6, "t1": 102.1,
                    "card": {
                        "type": "split_versus_card",
                        "left_kicker": "CLUSTER BRAIN",
                        "left_title": "KRAFT CONTROLLERS",
                        "left_copy": "Maintain cluster map, topics, and crowns.",
                        "right_kicker": "CLUSTER MUSCLE",
                        "right_title": "3 BROKER TOWERS",
                        "right_copy": "Store and serve all pizza log data.",
                        "badge": "+", "accent": "#10B981",
                    },
                },
                {
                    "num": 18, "t0": 102.1, "t1": 108.5,
                    "card": {
                        "type": "myth_bust_shredder",
                        "claim": "LEGACY: External ZooKeeper cluster required for metadata.",
                        "fact": "KAFKA 4.0: KRaft built-in natively — ZooKeeper 100% gone.",
                    },
                },
                {
                    "num": 19, "t0": 108.5, "t1": 113.9,
                    "card": {
                        "type": "domino_chain",
                        "title": "CLEAN 4-STAGE PIPELINE",
                        "steps": ["CHECKOUT", "KRAFT", "BROKERS", "KITCHENS"],
                        "accent": "#10B981",
                    },
                },
                {
                    "num": 20, "t0": 113.9, "t1": 119.4,
                    "card": {
                        "type": "gauge_dial_meter",
                        "title": "QUICKBITE BASELINE HEALTH",
                        "value": 100, "max": 100, "unit": "%",
                        "status_text": "ZERO LAG · ZERO DATA LOSS",
                        "accent": "#10B981",
                    },
                    "sketch": {"shape": "box", "color": "#10B981", "label": "100% HEALTHY"},
                },
            ],
        },

        # =====================================================================
        # CHUNK 03 (021..040) — 131.6s (3948 frames)
        # =====================================================================
        {
            "id": "ch03",
            "filename": "episode_kafka_ch03.json",
            "meta_title": "EP03 Kafka 4.0 Chunk 03 — Producer Internals, Batching & Compression",
            "chapter_title": "Producer Internals, Batching & Wire Compression",
            "mood": "analytical",
            "duration": 131.6,
            "stations": [
                {
                    "num": 21, "t0": 0.0, "t1": 9.6,
                    "card": {
                        "type": "redacted_file_reveal",
                        "doc_id": "PRODUCER // HANDSHAKE",
                        "classification": "BROKER 1 ISSUED",
                        "reveal_at": 0.65,
                        "lines": [
                            {"label": "APP", "text": "QuickBite Checkout Phone", "redacted": False},
                            {"label": "PASSPORT", "text": "PID = 1001", "redacted": True},
                            {"label": "STATUS", "text": "Idempotent Session Active", "redacted": False},
                        ],
                    },
                },
                {
                    "num": 22, "t0": 9.6, "t1": 14.3,
                    "card": {
                        "type": "org_chart_hierarchy",
                        "title": "CLUSTER MAP FETCH",
                        "root": "METADATA RESPONSE",
                        "children": "P0->B1,P1->B2,P2->B3,P3->B1",
                    },
                },
                {
                    "num": 23, "t0": 14.3, "t1": 22.0,
                    "card": {
                        "type": "split_versus_card",
                        "left_kicker": "THREAD 01",
                        "left_title": "APP THREAD",
                        "left_copy": "Serializes orders & packs 32 KB RAM buffer.",
                        "right_kicker": "THREAD 02",
                        "right_title": "SENDER I/O THREAD",
                        "right_copy": "Compresses & ships crates over TCP pipe.",
                        "badge": "2T", "accent": "#38BDF8",
                    },
                },
                {
                    "num": 24, "t0": 22.0, "t1": 26.4,
                    "card": {
                        "type": "stamp_seal_badge",
                        "text": "INTERCEPTOR",
                        "subtext": "TRACE HEADER CLIPPED",
                        "color": "amber", "shape": "rect",
                    },
                },
                {
                    "num": 25, "t0": 26.4, "t1": 33.1,
                    "card": {
                        "type": "torn_paper_headline",
                        "variant": "dark",
                        "label": "SERIALIZER",
                        "headline": "JSON -> BINARY BYTES",
                        "subline": "Compact 0s and 1s built for wire speed",
                    },
                },
                {
                    "num": 26, "t0": 33.1, "t1": 37.5,
                    "card": {
                        "type": "gauge_dial_meter",
                        "title": "PARTITION ROUTER NEEDLE",
                        "value": 1, "max": 3, "unit": "",
                        "status_text": "KEY HASHED -> LANE P1",
                        "accent": "#38BDF8",
                    },
                },
                {
                    "num": 27, "t0": 37.5, "t1": 45.5,
                    "card": {
                        "type": "bar_chart_race",
                        "title": "32 KB RECORD ACCUMULATOR",
                        "unit": " KB", "decimals": 0,
                        "bars": [
                            {"label": "P0 Bay", "value": 7},
                            {"label": "P1 Bay (Active)", "value": 12, "highlight": True},
                            {"label": "P2 Bay", "value": 8},
                            {"label": "P3 Bay", "value": 5},
                        ],
                    },
                },
                {
                    "num": 28, "t0": 45.5, "t1": 52.3,
                    "card": {
                        "type": "ratio_split_meter",
                        "title": "BATCH.SIZE = 4096 BYTES",
                        "left_label": "PACKED ORDERS",
                        "right_label": "HEADROOM",
                        "left_pct": 84,
                    },
                },
                {
                    "num": 29, "t0": 52.3, "t1": 59.5,
                    "card": {
                        "type": "countdown_clock",
                        "label": "LINGER.MS STOPWATCH",
                        "from_seconds": 15, "to_seconds": 0,
                        "caption": "15 MS WAIT FOR EXTRA ORDERS",
                    },
                },
                {
                    "num": 30, "t0": 59.5, "t1": 65.2,
                    "card": {
                        "type": "stamp_seal_badge",
                        "text": "CRATE SEALED",
                        "subtext": "100% FULL OR 15 MS UP",
                        "color": "emerald", "shape": "rect",
                    },
                },
                {
                    "num": 31, "t0": 65.2, "t1": 71.2,
                    "card": {
                        "type": "sankey_money_flow",
                        "title": "LZ4 COMPRESSION PRESS",
                        "source": "100% RAW",
                        "flows": "LZ4 Out:55,Saved:45",
                    },
                    "sketch": {"shape": "circle", "color": "#10B981", "label": "55% SIZE"},
                },
                {
                    "num": 32, "t0": 71.2, "t1": 80.5,
                    "card": {
                        "type": "bar_chart_race",
                        "title": "4 COMPRESSION OPTIONS",
                        "unit": "%", "decimals": 0,
                        "bars": [
                            {"label": "NONE", "value": 100},
                            {"label": "SNAPPY", "value": 64},
                            {"label": "LZ4 (SUPER FAST)", "value": 55, "highlight": True},
                            {"label": "ZSTD (COMPACT)", "value": 42},
                        ],
                    },
                },
                {
                    "num": 33, "t0": 80.5, "t1": 87.9,
                    "card": {
                        "type": "receipt_ledger_roll",
                        "title": "SEQUENCE NUMBER STAMP",
                        "ref": "PID 1001",
                        "rows": [
                            {"label": "Batch #1 (P1)", "value": "SEQ 0"},
                            {"label": "Batch #2 (P1)", "value": "SEQ 1"},
                            {"label": "Batch #3 (P1)", "value": "SEQ 2"},
                        ],
                        "total_label": "ORDERING", "total_value": "STRICT",
                        "accent": "#38BDF8",
                    },
                },
                {
                    "num": 34, "t0": 87.9, "t1": 93.4,
                    "card": {
                        "type": "domino_chain",
                        "title": "TCP PRODUCE REQUEST",
                        "steps": ["SENDER I/O", "TCP PIPE", "P1 LEADER", "BROKER 2"],
                        "accent": "#38BDF8",
                    },
                },
                {
                    "num": 35, "t0": 93.4, "t1": 99.4,
                    "card": {
                        "type": "stat_odometer_counter",
                        "variant": "dark",
                        "label": "MAX IN-FLIGHT REQUESTS",
                        "prefix": "", "suffix": " IN FLIGHT", "decimals": 0,
                        "caption": "5 pipelined batches with strict sequence guard",
                        "v0": 1, "v1": 5,
                    },
                },
                {
                    "num": 36, "t0": 99.4, "t1": 104.2,
                    "card": {
                        "type": "split_versus_card",
                        "left_kicker": "SYNC SEND",
                        "left_title": "PHONE FREEZES",
                        "left_copy": "Blocks app thread waiting on every ACK.",
                        "right_kicker": "FIRE & FORGET",
                        "right_title": "BLIND TO ERRORS",
                        "right_copy": "Drops failed orders without any callback.",
                        "badge": "VS", "accent": "#E11D2E",
                    },
                },
                {
                    "num": 37, "t0": 104.2, "t1": 111.1,
                    "card": {
                        "type": "chat_thread_bubbles",
                        "channel": "ASYNC CALLBACK // NON-STOP",
                        "messages": [
                            {"side": "out", "sender": "CHECKOUT", "text": "send(pizza_order, callback)"},
                            {"side": "in", "sender": "BROKER 2", "text": "GREEN RECEIPT: P1 @ offset 42"},
                        ],
                    },
                },
                {
                    "num": 38, "t0": 111.1, "t1": 116.0,
                    "card": {
                        "type": "notification_stack",
                        "alerts": [
                            {"app": "BROKER 2", "time": "SLOW", "text": "Disk & network drain lagging"},
                            {"app": "RAM BUFFER", "time": "100% FULL", "text": "32 KB Accumulator stalled — orders paused"},
                        ],
                    },
                },
                {
                    "num": 39, "t0": 116.0, "t1": 120.9,
                    "card": {
                        "type": "torn_paper_headline",
                        "variant": "crimson",
                        "label": "MAX.BLOCK.MS",
                        "headline": "800 MS TIMEOUT",
                        "subline": "Throws TimeoutException if RAM buffer stays full",
                    },
                },
                {
                    "num": 40, "t0": 120.9, "t1": 131.6,
                    "card": {
                        "type": "formula_chalkboard",
                        "title": "DELIVERY.TIMEOUT.MS CEILING",
                        "equation": "HARD CAP = 120 SECONDS",
                        "steps": [
                            "01  Covers linger.ms batching wait",
                            "02  Covers network send & all retries",
                            "03  Guarantees bounded failure latency",
                        ],
                        "accent": "#FACC15",
                    },
                    "sketch": {"shape": "underline", "color": "#FACC15", "label": "120s CEILING"},
                },
            ],
        },

        # =====================================================================
        # CHUNK 04 (041..060) — 143.6s (4308 frames)
        # =====================================================================
        {
            "id": "ch04",
            "filename": "episode_kafka_ch04.json",
            "meta_title": "EP03 Kafka 4.0 Chunk 04 — ACKs, Min-ISR, Idempotence & Safe Producer",
            "chapter_title": "Durability: ACKs, Min-ISR, Idempotence & Quotas",
            "mood": "tension",
            "duration": 143.6,
            "stations": [
                {
                    "num": 41, "t0": 0.0, "t1": 8.2,
                    "card": {
                        "type": "torn_paper_headline",
                        "variant": "crimson",
                        "label": "ACKS = 0",
                        "headline": "ZERO GUARANTEE",
                        "subline": "Packet drop = pizza order vanishes silently",
                    },
                },
                {
                    "num": 42, "t0": 8.2, "t1": 18.7,
                    "card": {
                        "type": "notification_stack",
                        "alerts": [
                            {"app": "ACKS = 1", "time": "0ms", "text": "Leader Broker 2 wrote locally -> ACK sent"},
                            {"app": "BROKER 2", "time": "+8ms", "text": "CRASHED before followers copied — ORDER LOST"},
                        ],
                    },
                },
                {
                    "num": 43, "t0": 18.7, "t1": 26.6,
                    "card": {
                        "type": "domino_chain",
                        "title": "ACKS = ALL (-1)",
                        "steps": ["LEADER B2", "FOLLOWER B3", "FOLLOWER B1", "SAFE ACK"],
                        "accent": "#10B981",
                    },
                    "sketch": {"shape": "circle", "color": "#10B981", "label": "ACKS = ALL"},
                },
                {
                    "num": 44, "t0": 26.6, "t1": 32.1,
                    "card": {
                        "type": "magnifying_glass_scan",
                        "header": "LEADER PURGATORY ROOM",
                        "body_text": "While followers B3 and B1 replicate, the request waits in non-blocking Purgatory inside Broker 2.",
                        "focus_label": "PURGATORY WAIT",
                        "accent": "#38BDF8",
                    },
                },
                {
                    "num": 45, "t0": 32.1, "t1": 38.6,
                    "card": {
                        "type": "law_gazette_amendment",
                        "section": "MIN.INSYNC.REPLICAS = 2",
                        "oldText": "Allow writes even when only 1 replica remains alive.",
                        "newText": "Require >= 2 live ISR brokers or slam gate shut.",
                    },
                },
                {
                    "num": 46, "t0": 38.6, "t1": 44.7,
                    "card": {
                        "type": "ratio_split_meter",
                        "title": "1 BROKER DOWN — STILL SAFE",
                        "left_label": "LIVE ISR (2/3)",
                        "right_label": "DOWN (1/3)",
                        "left_pct": 67,
                    },
                },
                {
                    "num": 47, "t0": 44.7, "t1": 51.0,
                    "card": {
                        "type": "stamp_seal_badge",
                        "text": "WRITES STOPPED",
                        "subtext": "2 BROKERS DOWN · ISR < 2",
                        "color": "crimson", "shape": "rect",
                    },
                },
                {
                    "num": 48, "t0": 51.0, "t1": 55.5,
                    "card": {
                        "type": "myth_bust_shredder",
                        "claim": "FAULT: Temporary network cut drops a batch.",
                        "fact": "RETRIABLE: Sender resends automatically from RAM.",
                    },
                },
                {
                    "num": 49, "t0": 55.5, "t1": 61.3,
                    "card": {
                        "type": "torn_paper_headline",
                        "variant": "crimson",
                        "label": "NON-RETRIABLE ERROR",
                        "headline": "PAYLOAD > 1 MB",
                        "subline": "Invalid record goes straight to error bin",
                    },
                },
                {
                    "num": 50, "t0": 61.3, "t1": 68.3,
                    "card": {
                        "type": "line_area_trend",
                        "title": "EXPONENTIAL RETRY BACKOFF",
                        "subtitle": "100 MS -> 200 MS -> 400 MS",
                        "points": [100, 200, 400, 800, 1600],
                        "unit": " ms",
                    },
                },
                {
                    "num": 51, "t0": 68.3, "t1": 78.7,
                    "card": {
                        "type": "split_versus_card",
                        "left_kicker": "WITHOUT IDEMPOTENCE",
                        "left_title": "ACK DROPPED IN TRANSIT",
                        "left_copy": "Checkout retries -> Broker 2 writes same order twice.",
                        "right_kicker": "CUSTOMER RESULT",
                        "right_title": "2 DUPLICATE PIZZAS",
                        "right_copy": "Double charge and double kitchen prep.",
                        "badge": "2X", "accent": "#E11D2E",
                    },
                },
                {
                    "num": 52, "t0": 78.7, "t1": 84.3,
                    "card": {
                        "type": "receipt_ledger_roll",
                        "title": "BROKER PID SEQUENCE TABLE",
                        "ref": "PID 1001 // P1",
                        "rows": [
                            {"label": "Sequence 5", "value": "OFFSET 40"},
                            {"label": "Sequence 6", "value": "OFFSET 41"},
                            {"label": "Sequence 7", "value": "OFFSET 42"},
                        ],
                        "total_label": "LAST SEQ", "total_value": "7",
                        "accent": "#10B981",
                    },
                },
                {
                    "num": 53, "t0": 84.3, "t1": 92.3,
                    "card": {
                        "type": "stamp_seal_badge",
                        "text": "DEDUPED",
                        "subtext": "RETRY SEQ 7 DROPPED · CLEAN ACK",
                        "color": "emerald", "shape": "rect",
                    },
                    "sketch": {"shape": "box", "color": "#10B981", "label": "ZERO DUPS"},
                },
                {
                    "num": 54, "t0": 92.3, "t1": 99.2,
                    "card": {
                        "type": "notification_stack",
                        "alerts": [
                            {"app": "EXPECTED", "time": "SEQ 7", "text": "Sequence 7 never arrived at Broker 2"},
                            {"app": "REJECTED", "time": "SEQ 8", "text": "OutOfOrderSequenceException — blocked"},
                        ],
                    },
                },
                {
                    "num": 55, "t0": 99.2, "t1": 106.0,
                    "card": {
                        "type": "redacted_file_reveal",
                        "doc_id": "CHECKOUT // APP RESTART",
                        "classification": "NEW SESSION",
                        "reveal_at": 0.65,
                        "lines": [
                            {"label": "OLD PID", "text": "1001 (Retired on crash)", "redacted": False},
                            {"label": "NEW PID", "text": "1002 (Fresh Seq 0)", "redacted": True},
                        ],
                    },
                },
                {
                    "num": 56, "t0": 106.0, "t1": 114.9,
                    "card": {
                        "type": "bar_chart_race",
                        "title": "HOT KEY PARTITION SKEW",
                        "unit": "%", "decimals": 0,
                        "bars": [
                            {"label": "P0 (MegaStore)", "value": 64, "highlight": True},
                            {"label": "P1", "value": 12},
                            {"label": "P2", "value": 12},
                            {"label": "P3", "value": 12},
                        ],
                    },
                },
                {
                    "num": 57, "t0": 114.9, "t1": 123.2,
                    "card": {
                        "type": "formula_chalkboard",
                        "title": "KEY SALTING LOAD BALANCE",
                        "equation": "key = store_id + '#' + (i % 4)",
                        "steps": [
                            "01  Appends #0, #1, #2, #3 salt tags",
                            "02  Spreads MegaStore evenly across 4 lanes",
                            "03  Eliminates P0 hot-partition lag",
                        ],
                        "accent": "#10B981",
                    },
                },
                {
                    "num": 58, "t0": 123.2, "t1": 128.3,
                    "card": {
                        "type": "gauge_dial_meter",
                        "title": "BROKER QUOTA THROTTLE",
                        "value": 85, "max": 100, "unit": "%",
                        "status_text": "THROTTLING OVER-QUOTA PRODUCER",
                        "accent": "#F59E0B",
                    },
                },
                {
                    "num": 59, "t0": 128.3, "t1": 138.3,
                    "card": {
                        "type": "index_card_stack",
                        "heading": "100% SAFE PRODUCER PRESET",
                        "stagger": 0.45,
                        "cards": [
                            {"code": "01", "text": "acks = all & min.insync.replicas = 2"},
                            {"code": "02", "text": "enable.idempotence = true"},
                            {"code": "03", "text": "max.in.flight.requests = 5"},
                        ],
                    },
                },
                {
                    "num": 60, "t0": 138.3, "t1": 143.6,
                    "card": {
                        "type": "stamp_seal_badge",
                        "text": "BUFFER FREED",
                        "subtext": "GREEN CHECKOUT TICK",
                        "color": "emerald", "shape": "circle",
                    },
                },
            ],
        },

        # =====================================================================
        # CHUNK 05 (061..080) — 120.2s (3606 frames)
        # =====================================================================
        {
            "id": "ch05",
            "filename": "episode_kafka_ch05.json",
            "meta_title": "EP03 Kafka 4.0 Chunk 05 — KRaft Control Plane, Quorum & Failover",
            "chapter_title": "KRaft Control Plane, Metadata Log & Failover",
            "mood": "reveal",
            "duration": 120.2,
            "stations": [
                {
                    "num": 61, "t0": 0.0, "t1": 10.6,
                    "card": {
                        "type": "myth_bust_shredder",
                        "claim": "LEGACY: Separate ZooKeeper ensemble required.",
                        "fact": "HISTORY: ZooKeeper completely removed in Kafka 4.0.",
                    },
                },
                {
                    "num": 62, "t0": 10.6, "t1": 15.5,
                    "card": {
                        "type": "torn_paper_headline",
                        "variant": "light",
                        "label": "KAFKA 4.0 NATIVE",
                        "headline": "BUILT-IN KRAFT",
                        "subline": "Consensus runs natively inside the cluster",
                    },
                },
                {
                    "num": 63, "t0": 15.5, "t1": 21.4,
                    "card": {
                        "type": "split_versus_card",
                        "left_kicker": "CONTROL PLANE",
                        "left_title": "KRAFT CONTROLLERS",
                        "left_copy": "Manage metadata log, epochs, and crowns.",
                        "right_kicker": "DATA PLANE",
                        "right_title": "DEDICATED BROKERS",
                        "right_copy": "Serve all pizza reads and writes at speed.",
                        "badge": "VS", "accent": "#38BDF8",
                    },
                },
                {
                    "num": 64, "t0": 21.4, "t1": 27.0,
                    "card": {
                        "type": "ratio_split_meter",
                        "title": "RAFT QUORUM MAJORITY",
                        "left_label": "QUORUM VOTES (2/3)",
                        "right_label": "SPARE (1/3)",
                        "left_pct": 67,
                    },
                },
                {
                    "num": 65, "t0": 27.0, "t1": 33.3,
                    "card": {
                        "type": "notification_stack",
                        "alerts": [
                            {"app": "1 CTRL DOWN", "time": "2/3 OK", "text": "Quorum intact — cluster keeps running"},
                            {"app": "2 CTRL DOWN", "time": "1/3", "text": "FROZEN — Split-brain prevented"},
                        ],
                    },
                },
                {
                    "num": 66, "t0": 33.3, "t1": 39.1,
                    "card": {
                        "type": "org_chart_hierarchy",
                        "title": "ACTIVE + STANDBY CONTROLLERS",
                        "root": "CTRL 1 [ACTIVE CROWN]",
                        "children": "CTRL 2 STANDBY,CTRL 3 STANDBY",
                    },
                },
                {
                    "num": 67, "t0": 39.1, "t1": 47.2,
                    "card": {
                        "type": "receipt_ledger_roll",
                        "title": "__CLUSTER_METADATA",
                        "ref": "KRAFT MINI-LOG",
                        "rows": [
                            {"label": "Broker Roster", "value": "Tracked"},
                            {"label": "Topic Schemas", "value": "Tracked"},
                            {"label": "Leader Crowns", "value": "Tracked"},
                        ],
                        "total_label": "TRUTH", "total_value": "SINGLE LOG",
                        "accent": "#38BDF8",
                    },
                },
                {
                    "num": 68, "t0": 47.2, "t1": 52.3,
                    "card": {
                        "type": "domino_chain",
                        "title": "BROKER POCKET MAP SYNC",
                        "steps": ["ACTIVE CTRL", "METADATA LOG", "BROKER PULL", "LOCAL MAP"],
                        "accent": "#10B981",
                    },
                },
                {
                    "num": 69, "t0": 52.3, "t1": 57.2,
                    "card": {
                        "type": "sankey_money_flow",
                        "title": "METADATA LOG SNAPSHOT",
                        "source": "100 MB",
                        "flows": "Snapshot:18,Cleaned:82",
                    },
                },
                {
                    "num": 70, "t0": 57.2, "t1": 63.9,
                    "card": {
                        "type": "timeline_ribbon_scrub",
                        "title": "NEW BROKER 4 ONBOARDING",
                        "milestones": [
                            {"date": "STEP 1", "label": "Fenced Boot"},
                            {"date": "STEP 2", "label": "Sync Map"},
                            {"date": "STEP 3", "label": "Unfenced Live"},
                        ],
                    },
                },
                {
                    "num": 71, "t0": 63.9, "t1": 67.8,
                    "card": {
                        "type": "gauge_dial_meter",
                        "title": "BROKER HEARTBEATS",
                        "value": 98, "max": 100, "unit": "%",
                        "status_text": "REGULAR GREEN PULSES",
                        "accent": "#10B981",
                    },
                },
                {
                    "num": 72, "t0": 67.8, "t1": 73.7,
                    "card": {
                        "type": "stamp_seal_badge",
                        "text": "BROKER 2 FENCED",
                        "subtext": "HEARTBEAT LOST · CROWN TO B3",
                        "color": "crimson", "shape": "rect",
                    },
                    "sketch": {"shape": "circle", "color": "#E11D2E", "label": "FENCED"},
                },
                {
                    "num": 73, "t0": 73.7, "t1": 78.6,
                    "card": {
                        "type": "process_cycle_wheel",
                        "title": "GRACEFUL SHUTDOWN",
                        "center_label": "CLEAN",
                        "nodes": ["HANDOVER CROWN", "DRAIN WORK", "DEREGISTER", "POWER OFF"],
                        "accent": "#10B981",
                    },
                },
                {
                    "num": 74, "t0": 78.6, "t1": 85.8,
                    "card": {
                        "type": "stat_odometer_counter",
                        "variant": "dark",
                        "label": "CONTROLLER LEADER FAILOVER",
                        "prefix": "EPOCH ", "suffix": "", "decimals": 0,
                        "caption": "Controller 2 wins quorum in milliseconds",
                        "v0": 4, "v1": 5,
                    },
                },
                {
                    "num": 75, "t0": 85.8, "t1": 92.3,
                    "card": {
                        "type": "law_gazette_amendment",
                        "section": "ZOMBIE CONTROLLER SHIELD",
                        "oldText": "Accept stale Epoch 4 writes from woken Controller 1.",
                        "newText": "Epoch 5 fence blocks all stale Epoch 4 commands.",
                    },
                },
                {
                    "num": 76, "t0": 92.3, "t1": 98.1,
                    "card": {
                        "type": "split_versus_card",
                        "left_kicker": "INTERNAL DOOR",
                        "left_title": "PORT 9092",
                        "left_copy": "Broker-to-broker & KRaft quorum links.",
                        "right_kicker": "EXTERNAL DOOR",
                        "right_title": "PORT 9094",
                        "right_copy": "Public checkout & kitchen client traffic.",
                        "badge": "2X", "accent": "#38BDF8",
                    },
                },
                {
                    "num": 77, "t0": 98.1, "t1": 104.2,
                    "card": {
                        "type": "blueprint_exploded_layers",
                        "title": "RACK-AWARE AZ PLACEMENT",
                        "layers": "REPLICA 1 -> AZ-A,REPLICA 2 -> AZ-B,REPLICA 3 -> AZ-C",
                    },
                },
                {
                    "num": 78, "t0": 104.2, "t1": 110.3,
                    "card": {
                        "type": "org_chart_hierarchy",
                        "title": "TOPIC CREATED IN METADATA",
                        "root": "orders.placed",
                        "children": "P0 FOLDER,P1 FOLDER,P2 FOLDER,P3 FOLDER",
                    },
                },
                {
                    "num": 79, "t0": 110.3, "t1": 114.6,
                    "card": {
                        "type": "stamp_seal_badge",
                        "text": "EXPAND ONLY",
                        "subtext": "4 -> 8 OK · SHRINK IMPOSSIBLE",
                        "color": "amber", "shape": "rect",
                    },
                },
                {
                    "num": 80, "t0": 114.6, "t1": 120.2,
                    "card": {
                        "type": "magnifying_glass_scan",
                        "header": "REHASH SHIFT WARNING",
                        "body_text": "Changing partition count from 4 to 8 changes hash(key) % N, shifting Blue key from P1 to P6.",
                        "focus_label": "P1 -> P6",
                        "accent": "#FACC15",
                    },
                    "sketch": {"shape": "arrow", "color": "#FACC15", "label": "KEY SHIFT"},
                },
            ],
        },

        # =====================================================================
        # CHUNK 06 (081..100) — 116.5s (3495 frames)
        # =====================================================================
        {
            "id": "ch06",
            "filename": "episode_kafka_ch06.json",
            "meta_title": "EP03 Kafka 4.0 Chunk 06 — Replication, High Watermark & ISR",
            "chapter_title": "Replication, High Watermark, ISR & Elections",
            "mood": "analytical",
            "duration": 116.5,
            "stations": [
                {
                    "num": 81, "t0": 0.0, "t1": 10.8,
                    "card": {
                        "type": "org_chart_hierarchy",
                        "title": "BALANCED LEADER CROWNS",
                        "root": "QUICKBITE CLUSTER",
                        "children": "B1: P0+P3,B2: P1,B3: P2",
                    },
                },
                {
                    "num": 82, "t0": 10.8, "t1": 14.6,
                    "card": {
                        "type": "domino_chain",
                        "title": "FOLLOWER PULL PROTOCOL",
                        "steps": ["FOLLOWER", "FETCH REQ", "LEADER", "LOCAL WRITE"],
                        "accent": "#38BDF8",
                    },
                },
                {
                    "num": 83, "t0": 14.6, "t1": 21.4,
                    "card": {
                        "type": "receipt_ledger_roll",
                        "title": "OFFSET STEP 0 // INITIAL",
                        "ref": "SLOT 0",
                        "rows": [
                            {"label": "Leader LEO", "value": "0"},
                            {"label": "Followers LEO", "value": "0"},
                            {"label": "High Watermark", "value": "0"},
                        ],
                        "total_label": "VISIBLE", "total_value": "0",
                        "accent": "#38BDF8",
                    },
                },
                {
                    "num": 84, "t0": 21.4, "t1": 27.2,
                    "card": {
                        "type": "stat_odometer_counter",
                        "variant": "dark",
                        "label": "STEP 1: LEADER WRITES PIZZA 0",
                        "prefix": "LEO = ", "suffix": " (HW=0)", "decimals": 0,
                        "caption": "Consumers cannot read unreplicated records yet",
                        "v0": 0, "v1": 1,
                    },
                },
                {
                    "num": 85, "t0": 27.2, "t1": 31.8,
                    "card": {
                        "type": "ratio_split_meter",
                        "title": "STEP 2: FOLLOWERS COPY PIZZA 0",
                        "left_label": "B2 & B3 LEO = 1",
                        "right_label": "LAG = 0",
                        "left_pct": 100,
                    },
                },
                {
                    "num": 86, "t0": 31.8, "t1": 36.9,
                    "card": {
                        "type": "stat_odometer_counter",
                        "variant": "crimson",
                        "label": "STEP 3: HIGH WATERMARK ADVANCES",
                        "prefix": "HW = ", "suffix": " COMMITTED", "decimals": 0,
                        "caption": "Next fetch ping confirms all replicas at 1",
                        "v0": 0, "v1": 1,
                    },
                    "sketch": {"shape": "circle", "color": "#10B981", "label": "HW = 1"},
                },
                {
                    "num": 87, "t0": 36.9, "t1": 43.0,
                    "card": {
                        "type": "stamp_seal_badge",
                        "text": "HW READ WALL",
                        "subtext": "UNREPLICATED ORDERS BLOCKED",
                        "color": "emerald", "shape": "rect",
                    },
                },
                {
                    "num": 88, "t0": 43.0, "t1": 48.3,
                    "card": {
                        "type": "pie_donut_breakdown",
                        "title": "IN-SYNC REPLICA (ISR) ROSTER",
                        "center_label": "3 / 3",
                        "center_sub": "IN SYNC",
                        "donut": True,
                        "slices": [
                            {"label": "Broker 1", "value": 34},
                            {"label": "Broker 2", "value": 33},
                            {"label": "Broker 3", "value": 33},
                        ],
                    },
                },
                {
                    "num": 89, "t0": 48.3, "t1": 53.9,
                    "card": {
                        "type": "bar_chart_race",
                        "title": "ISR SHRINK — BROKER 2 SLOW",
                        "unit": "%", "decimals": 0,
                        "bars": [
                            {"label": "Broker 1 (ISR)", "value": 100, "highlight": True},
                            {"label": "Broker 3 (ISR)", "value": 100, "highlight": True},
                            {"label": "Broker 2 (DROPPED)", "value": 28},
                        ],
                    },
                },
                {
                    "num": 90, "t0": 53.9, "t1": 58.9,
                    "card": {
                        "type": "torn_paper_headline",
                        "variant": "amber",
                        "label": "CLUSTER ALERT",
                        "headline": "URP WARNING LIT",
                        "subline": "Under-Replicated Partitions — fault tolerance lowered",
                    },
                },
                {
                    "num": 91, "t0": 58.9, "t1": 64.0,
                    "card": {
                        "type": "gauge_dial_meter",
                        "title": "ISR EXPANDED BACK TO 3/3",
                        "value": 100, "max": 100, "unit": "%",
                        "status_text": "BROKER 2 SYNCED · URP CLEARED",
                        "accent": "#10B981",
                    },
                },
                {
                    "num": 92, "t0": 64.0, "t1": 69.8,
                    "card": {
                        "type": "notification_stack",
                        "alerts": [
                            {"app": "LEADER B1", "time": "CRASH", "text": "Leader offline unexpectedly"},
                            {"app": "CLEAN ELECTION", "time": "+5ms", "text": "In-sync Broker 2 takes crown safely"},
                        ],
                    },
                },
                {
                    "num": 93, "t0": 69.8, "t1": 78.2,
                    "card": {
                        "type": "timeline_ribbon_scrub",
                        "title": "LEADER EPOCH TAIL TRUNCATION",
                        "milestones": [
                            {"date": "EPOCH 1", "label": "B1 Crashes"},
                            {"date": "EPOCH 2", "label": "B2 Crowned"},
                            {"date": "REBOOT", "label": "B1 Trims Tail"},
                        ],
                    },
                },
                {
                    "num": 94, "t0": 78.2, "t1": 86.2,
                    "card": {
                        "type": "law_gazette_amendment",
                        "section": "UNCLEAN.LEADER.ELECTION = FALSE",
                        "oldText": "Promote out-of-sync broker when all ISR nodes fail.",
                        "newText": "Keep partition offline until a clean ISR replica returns.",
                    },
                    "sketch": {"shape": "box", "color": "#10B981", "label": "NO DATA LOSS"},
                },
                {
                    "num": 95, "t0": 86.2, "t1": 91.6,
                    "card": {
                        "type": "torn_paper_headline",
                        "variant": "crimson",
                        "label": "UNCLEAN = TRUE",
                        "headline": "COMMITTED DATA ERASED",
                        "subline": "Lagging broker overwrites confirmed orders",
                    },
                },
                {
                    "num": 96, "t0": 91.6, "t1": 96.9,
                    "card": {
                        "type": "magnifying_glass_scan",
                        "header": "ELIGIBLE LEADER REPLICAS (ELR)",
                        "body_text": "Kafka persists the last in-sync replica set in metadata so recovery never elects an unsafe lagging copy.",
                        "focus_label": "ELR GUARD",
                        "accent": "#10B981",
                    },
                },
                {
                    "num": 97, "t0": 96.9, "t1": 100.7,
                    "card": {
                        "type": "stamp_seal_badge",
                        "text": "PREFERRED LEADER",
                        "subtext": "FIRST IN REPLICA LIST",
                        "color": "amber", "shape": "rect",
                    },
                },
                {
                    "num": 98, "t0": 100.7, "t1": 106.2,
                    "card": {
                        "type": "process_cycle_wheel",
                        "title": "PREFERRED LEADER REBALANCE",
                        "center_label": "P1 HOME",
                        "nodes": ["B2 RECOVERS", "ISR SYNC", "CROWN RETURNS", "BALANCED"],
                        "accent": "#38BDF8",
                    },
                },
                {
                    "num": 99, "t0": 106.2, "t1": 110.9,
                    "card": {
                        "type": "split_versus_card",
                        "left_kicker": "BEFORE",
                        "left_title": "3 BROKERS LOADED",
                        "left_copy": "Hot partitions concentrated on B1-B3.",
                        "right_kicker": "ADD BROKER 4",
                        "right_title": "ZERO-DOWNTIME MOVE",
                        "right_copy": "Live partition reassignment balances cluster.",
                        "badge": "->", "accent": "#10B981",
                    },
                },
                {
                    "num": 100, "t0": 110.9, "t1": 116.5,
                    "card": {
                        "type": "sankey_money_flow",
                        "title": "BACKFILL THROTTLE VALVE",
                        "source": "100% NIC",
                        "flows": "LiveIO:80,Backfill:20",
                    },
                },
            ],
        },

        # =====================================================================
        # CHUNK 07 (101..120) — 116.3s (3489 frames)
        # =====================================================================
        {
            "id": "ch07",
            "filename": "episode_kafka_ch07.json",
            "meta_title": "EP03 Kafka 4.0 Chunk 07 — Storage Segments, Zero-Copy & Compaction",
            "chapter_title": "Disk Segments, Page Cache, Zero-Copy & Compaction",
            "mood": "analytical",
            "duration": 116.3,
            "stations": [
                {
                    "num": 101, "t0": 0.0, "t1": 9.0,
                    "card": {
                        "type": "org_chart_hierarchy",
                        "title": "PARTITION SSD DIRECTORY",
                        "root": "orders.placed-0/",
                        "children": "00000.log,00142.log,00289.log",
                    },
                },
                {
                    "num": 102, "t0": 9.0, "t1": 14.9,
                    "card": {
                        "type": "split_versus_card",
                        "left_kicker": "OLD SEGMENTS",
                        "left_title": "SEALED & LOCKED",
                        "left_copy": "Read-only historical files closed for writes.",
                        "right_kicker": "TAIL SEGMENT",
                        "right_title": "ACTIVE OPEN",
                        "right_copy": "Single active file taking new appends.",
                        "badge": "SSD", "accent": "#38BDF8",
                    },
                },
                {
                    "num": 103, "t0": 14.9, "t1": 23.0,
                    "card": {
                        "type": "timeline_ribbon_scrub",
                        "title": "SEGMENT START OFFSETS",
                        "milestones": [
                            {"date": "SEG 0", "label": "0000000000"},
                            {"date": "SEG 1", "label": "0000000142"},
                            {"date": "SEG 2", "label": "0000000289"},
                        ],
                    },
                },
                {
                    "num": 104, "t0": 23.0, "t1": 30.7,
                    "card": {
                        "type": "index_card_stack",
                        "heading": "5 FILES PER SEGMENT",
                        "stagger": 0.40,
                        "cards": [
                            {"code": "01", "text": ".log (data) + .index (offset map)"},
                            {"code": "02", "text": ".timeindex (clock) + .txnindex"},
                            {"code": "03", "text": ".snapshot (producer PID state)"},
                        ],
                    },
                },
                {
                    "num": 105, "t0": 30.7, "t1": 37.3,
                    "card": {
                        "type": "magnifying_glass_scan",
                        "header": "OFFSET .INDEX JUMP",
                        "body_text": "Looking up offset 145 jumps straight to byte 4096 in .log — zero linear disk scans.",
                        "focus_label": "BYTE 4096",
                        "accent": "#38BDF8",
                    },
                },
                {
                    "num": 106, "t0": 37.3, "t1": 43.0,
                    "card": {
                        "type": "countdown_clock",
                        "label": "TIMEINDEX CLOCK LOOKUP",
                        "from_seconds": 28800, "to_seconds": 0,
                        "caption": "8:00 PM QUERY -> DIRECT OFFSET",
                    },
                },
                {
                    "num": 107, "t0": 43.0, "t1": 48.5,
                    "card": {
                        "type": "blueprint_exploded_layers",
                        "title": "BINARY BATCH BLOCK LAYOUT",
                        "layers": "HEADER + CRC32 CHECKSUM,BASE OFFSET,COMPACT DELTA RECORDS",
                    },
                },
                {
                    "num": 108, "t0": 48.5, "t1": 54.8,
                    "card": {
                        "type": "bar_chart_race",
                        "title": "SEQUENTIAL APPEND SPEED",
                        "unit": " MB/s", "decimals": 0,
                        "bars": [
                            {"label": "Random Disk Seek", "value": 85},
                            {"label": "Sequential Append", "value": 3200, "highlight": True},
                        ],
                    },
                    "sketch": {"shape": "underline", "color": "#10B981", "label": "STRAIGHT LINE"},
                },
                {
                    "num": 109, "t0": 54.8, "t1": 60.4,
                    "card": {
                        "type": "sankey_money_flow",
                        "title": "64 GB BROKER RAM SPLIT",
                        "source": "64 GB",
                        "flows": "OSCache:58,JVMHeap:6",
                    },
                },
                {
                    "num": 110, "t0": 60.4, "t1": 64.5,
                    "card": {
                        "type": "missing_rung_ladder",
                        "title": "TRADITIONAL 4-COPY SLOW PATH",
                        "rungs": ["DISK", "OS CACHE", "JVM HEAP (SKIP)", "SOCKET", "NIC"],
                        "missing_index": 2,
                    },
                },
                {
                    "num": 111, "t0": 64.5, "t1": 69.8,
                    "card": {
                        "type": "domino_chain",
                        "title": "ZERO-COPY SENDFILE() PATH",
                        "steps": ["OS PAGE CACHE", "DMA BYPASS", "NETWORK NIC"],
                        "accent": "#10B981",
                    },
                    "sketch": {"shape": "circle", "color": "#10B981", "label": "ZERO COPY"},
                },
                {
                    "num": 112, "t0": 69.8, "t1": 75.1,
                    "card": {
                        "type": "notification_stack",
                        "alerts": [
                            {"app": "CONSUMER LAG", "time": "BEHIND", "text": "Cold offset missed OS page cache"},
                            {"app": "SSD READ", "time": "DISK HIT", "text": "Broker reads directly from physical NVMe"},
                        ],
                    },
                },
                {
                    "num": 113, "t0": 75.1, "t1": 79.7,
                    "card": {
                        "type": "myth_bust_shredder",
                        "claim": "MYTH: Call fsync() on every single record for safety.",
                        "fact": "KAFKA: Replicate in RAM across 3 brokers; flush async.",
                    },
                },
                {
                    "num": 114, "t0": 79.7, "t1": 85.3,
                    "card": {
                        "type": "split_versus_card",
                        "left_kicker": "CREATETIME",
                        "left_title": "PHONE TIMESTAMP",
                        "left_copy": "Captured when customer tapped Order.",
                        "right_kicker": "LOGAPPENDTIME",
                        "right_title": "BROKER TIMESTAMP",
                        "right_copy": "Stamped when leader appended to log.",
                        "badge": "TS", "accent": "#38BDF8",
                    },
                },
                {
                    "num": 115, "t0": 85.3, "t1": 90.4,
                    "card": {
                        "type": "stamp_seal_badge",
                        "text": "POLICY: DELETE",
                        "subtext": "EXPIRED SEGMENTS PURGED",
                        "color": "crimson", "shape": "rect",
                    },
                },
                {
                    "num": 116, "t0": 90.4, "t1": 95.1,
                    "card": {
                        "type": "process_cycle_wheel",
                        "title": "POLICY: COMPACT",
                        "center_label": "BROOM",
                        "nodes": ["SCAN KEY", "KEEP LATEST", "DROP OLD", "REWRITE"],
                        "accent": "#FACC15",
                    },
                },
                {
                    "num": 117, "t0": 95.1, "t1": 98.7,
                    "card": {
                        "type": "receipt_ledger_roll",
                        "title": "COMPACTED KEY STATE",
                        "ref": "LATEST ONLY",
                        "rows": [
                            {"label": "cust_101", "value": "Addr v3 (kept)"},
                            {"label": "cust_204", "value": "Addr v2 (kept)"},
                        ],
                        "total_label": "OLD UPDATES", "total_value": "CLEANED",
                        "accent": "#10B981",
                    },
                },
                {
                    "num": 118, "t0": 98.7, "t1": 104.1,
                    "card": {
                        "type": "redacted_file_reveal",
                        "doc_id": "TOMBSTONE // DELETE",
                        "classification": "NULL PAYLOAD",
                        "reveal_at": 0.65,
                        "lines": [
                            {"label": "KEY", "text": "customer_8842", "redacted": False},
                            {"label": "VALUE", "text": "NULL -> Vanishes after grace", "redacted": True},
                        ],
                    },
                },
                {
                    "num": 119, "t0": 104.1, "t1": 110.1,
                    "card": {
                        "type": "blueprint_exploded_layers",
                        "title": "TIERED CLOUD STORAGE",
                        "layers": "HOT DATA -> LOCAL NVME SSD,COLD DATA -> CHEAP S3 BUCKET",
                    },
                },
                {
                    "num": 120, "t0": 110.1, "t1": 116.3,
                    "card": {
                        "type": "quote_monolith_card",
                        "quote": "Keep the 50 MB PDF in S3 — send only the tiny Claim-Check URI through Kafka.",
                        "author": "QUICKBITE ARCHITECTURE",
                        "source": "Large Payload Rule · Ch 07",
                        "accent": "#10B981",
                    },
                },
            ],
        },

        # =====================================================================
        # CHUNK 08 (121..140) — 106.0s (3180 frames)
        # =====================================================================
        {
            "id": "ch08",
            "filename": "episode_kafka_ch08.json",
            "meta_title": "EP03 Kafka 4.0 Chunk 08 — Consumer Poll, Offsets & Delivery Guarantees",
            "chapter_title": "Consumer Pull Loop, Offsets & Delivery Semantics",
            "mood": "analytical",
            "duration": 106.0,
            "stations": [
                {
                    "num": 121, "t0": 0.0, "t1": 9.4,
                    "card": {
                        "type": "split_versus_card",
                        "left_kicker": "BROKERS",
                        "left_title": "NEVER PUSH BLINDLY",
                        "left_copy": "Avoid flooding slow kitchen chefs.",
                        "right_kicker": "CHEF CONSUMER",
                        "right_title": "POLL() AT OWN PACE",
                        "right_copy": "Pulls orders only when ready to cook.",
                        "badge": "PULL", "accent": "#10B981",
                    },
                },
                {
                    "num": 122, "t0": 9.4, "t1": 14.5,
                    "card": {
                        "type": "torn_paper_headline",
                        "variant": "light",
                        "label": "DESERIALIZER",
                        "headline": "BYTES -> PIZZA CARD",
                        "subline": "Restores readable JSON order objects",
                    },
                },
                {
                    "num": 123, "t0": 14.5, "t1": 19.0,
                    "card": {
                        "type": "process_cycle_wheel",
                        "title": "INFINITE CONSUMER LOOP",
                        "center_label": "LOOP",
                        "nodes": ["POLL()", "COOK", "COMMIT", "REPEAT"],
                        "accent": "#38BDF8",
                    },
                    "sketch": {"shape": "circle", "color": "#38BDF8", "label": "POLL LOOP"},
                },
                {
                    "num": 124, "t0": 19.0, "t1": 24.0,
                    "card": {
                        "type": "countdown_clock",
                        "label": "FETCH.MAX.WAIT.MS",
                        "from_seconds": 500, "to_seconds": 0,
                        "caption": "WAITS FOR MIN BYTES OR 500 MS",
                    },
                },
                {
                    "num": 125, "t0": 24.0, "t1": 30.3,
                    "card": {
                        "type": "stat_odometer_counter",
                        "variant": "dark",
                        "label": "MAX.POLL.RECORDS",
                        "prefix": "", "suffix": " PIZZAS", "decimals": 0,
                        "caption": "Maximum orders returned on one tray per poll()",
                        "v0": 1, "v1": 20,
                    },
                },
                {
                    "num": 126, "t0": 30.3, "t1": 36.2,
                    "card": {
                        "type": "split_versus_card",
                        "left_kicker": "CURRENT OFFSET",
                        "left_title": "RAM CURSOR",
                        "left_copy": "Where chef is reading right now.",
                        "right_kicker": "COMMITTED OFFSET",
                        "right_title": "SAVED BOOKMARK",
                        "right_copy": "Last safely cooked & confirmed order.",
                        "badge": "VS", "accent": "#38BDF8",
                    },
                },
                {
                    "num": 127, "t0": 36.2, "t1": 40.9,
                    "card": {
                        "type": "receipt_ledger_roll",
                        "title": "__CONSUMER_OFFSETS",
                        "ref": "INTERNAL TOPIC",
                        "rows": [
                            {"label": "kitchen-grp P0", "value": "offset 104"},
                            {"label": "kitchen-grp P1", "value": "offset 89"},
                        ],
                        "total_label": "STORAGE", "total_value": "REPLICATED",
                        "accent": "#38BDF8",
                    },
                },
                {
                    "num": 128, "t0": 40.9, "t1": 44.4,
                    "card": {
                        "type": "org_chart_hierarchy",
                        "title": "GROUP COORDINATOR BROKER",
                        "root": "COORDINATOR BROKER",
                        "children": "BOOKMARKS,HEARTBEATS,REBALANCE",
                    },
                },
                {
                    "num": 129, "t0": 44.4, "t1": 50.2,
                    "card": {
                        "type": "notification_stack",
                        "alerts": [
                            {"app": "AUTO COMMIT", "time": "ON", "text": "Offset saved before pizza finished"},
                            {"app": "CRASH", "time": "SKIPPED", "text": "Restart skips uncooked pizza order!"},
                        ],
                    },
                },
                {
                    "num": 130, "t0": 50.2, "t1": 55.6,
                    "card": {
                        "type": "law_gazette_amendment",
                        "section": "ENABLE.AUTO.COMMIT = FALSE",
                        "oldText": "Save offset blindly every 5 seconds in background.",
                        "newText": "Finish cooking pizza, then manually commit offset.",
                    },
                    "sketch": {"shape": "box", "color": "#10B981", "label": "MANUAL COMMIT"},
                },
                {
                    "num": 131, "t0": 55.6, "t1": 61.2,
                    "card": {
                        "type": "split_versus_card",
                        "left_kicker": "COMMITSYNC()",
                        "left_title": "WAITS FOR OK",
                        "left_copy": "Blocks until broker confirms bookmark.",
                        "right_kicker": "COMMITASYNC()",
                        "right_title": "BACKGROUND FIRE",
                        "right_copy": "Higher throughput without blocking loop.",
                        "badge": "VS", "accent": "#38BDF8",
                    },
                },
                {
                    "num": 132, "t0": 61.2, "t1": 65.7,
                    "card": {
                        "type": "torn_paper_headline",
                        "variant": "crimson",
                        "label": "AT-MOST-ONCE",
                        "headline": "COMMIT BEFORE COOK",
                        "subline": "Fast, but crash loses uncooked orders",
                    },
                },
                {
                    "num": 133, "t0": 65.7, "t1": 71.4,
                    "card": {
                        "type": "stamp_seal_badge",
                        "text": "AT-LEAST-ONCE",
                        "subtext": "COOK -> THEN COMMIT · ZERO LOSS",
                        "color": "emerald", "shape": "rect",
                    },
                },
                {
                    "num": 134, "t0": 71.4, "t1": 75.8,
                    "card": {
                        "type": "magnifying_glass_scan",
                        "header": "AUTO.OFFSET.RESET",
                        "body_text": "Only applies when a brand-new group has no saved bookmark in __consumer_offsets.",
                        "focus_label": "FIRST BOOT ONLY",
                        "accent": "#FACC15",
                    },
                },
                {
                    "num": 135, "t0": 75.8, "t1": 81.0,
                    "card": {
                        "type": "split_versus_card",
                        "left_kicker": "EARLIEST",
                        "left_title": "START AT OFFSET 0",
                        "left_copy": "Replays entire topic history from start.",
                        "right_kicker": "LATEST",
                        "right_title": "START AT LOG TAIL",
                        "right_copy": "Reads only brand-new incoming orders.",
                        "badge": "OR", "accent": "#38BDF8",
                    },
                },
                {
                    "num": 136, "t0": 81.0, "t1": 85.5,
                    "card": {
                        "type": "timeline_ribbon_scrub",
                        "title": "SEEK() TIME TRAVEL REPLAY",
                        "milestones": [
                            {"date": "NOW", "label": "Offset 500"},
                            {"date": "SEEK()", "label": "Rewind -> 120"},
                            {"date": "REPLAY", "label": "Re-read Safely"},
                        ],
                    },
                },
                {
                    "num": 137, "t0": 85.5, "t1": 89.6,
                    "card": {
                        "type": "stamp_seal_badge",
                        "text": "PAUSE() / RESUME()",
                        "subtext": "HEARTBEATS STAY LIVE",
                        "color": "amber", "shape": "rect",
                    },
                },
                {
                    "num": 138, "t0": 89.6, "t1": 96.0,
                    "card": {
                        "type": "domino_chain",
                        "title": "GRACEFUL WAKEUP SHUTDOWN",
                        "steps": ["WAKEUP()", "COMMIT FINAL", "LEAVE GROUP", "CLEAN EXIT"],
                        "accent": "#10B981",
                    },
                },
                {
                    "num": 139, "t0": 96.0, "t1": 100.9,
                    "card": {
                        "type": "formula_chalkboard",
                        "title": "CONSUMER LAG RULER",
                        "equation": "LAG = HIGH_WATERMARK - COMMITTED",
                        "steps": [
                            "01  Lag = 0 means completely caught up",
                            "02  Growing lag signals slow kitchen chefs",
                            "03  Alert threshold triggers auto-scale",
                        ],
                        "accent": "#E11D2E",
                    },
                },
                {
                    "num": 140, "t0": 100.9, "t1": 106.0,
                    "card": {
                        "type": "org_chart_hierarchy",
                        "title": "KEYED WORKER POOL",
                        "root": "1 CONSUMER PROCESS",
                        "children": "CHEF 1,CHEF 2,CHEF 3,CHEF 4",
                    },
                },
            ],
        },
    ]


def main() -> None:
    sticker_index = load_sticker_index()
    if len(sticker_index) < 300:
        raise RuntimeError(f"Expected 300 stickers in {SRC_PACK}, found {len(sticker_index)}")

    specs = get_chunk_specs()
    for spec in specs:
        sb = build_chunk_json(spec, sticker_index)
        out_path = ENG_EP / spec["filename"]
        out_path.write_text(json.dumps(sb, indent=2, ensure_ascii=False), encoding="utf-8")
        ch = sb["chapters"][0]
        print(
            f"Wrote {out_path.name}: dur={ch['duration']}s ({round(ch['duration']*FPS)}f), "
            f"items={len(ch['items'])}, cam={len(ch['camera'])}, "
            f"world={sb['meta']['world_width']}x{sb['meta']['world_height']}"
        )


if __name__ == "__main__":
    main()
