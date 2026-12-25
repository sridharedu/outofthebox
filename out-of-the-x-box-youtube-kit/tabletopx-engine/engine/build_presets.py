"""Generate engine/plugins/presets_500.js — 500 curated omni-topic presets across 50 core engines.

Each engine gets 10 distinct documentary archetypes spanning:
  1. Breaking Hook (crimson_alert)
  2. Geopolitics Trace (obsidian_frame)
  3. Scientific Proof (blueprint_grid)
  4. Historical Archive (archival_border)
  5. AI & Systems Brief (silver_rail)
  6. Legal & Policy Exhibit (top_bar)
  7. Psychology & Behavior (dossier_tape)
  8. Cultural Shift (evidence_dash)
  9. Everyday Mystery (crimson_rail)
 10. The Hidden Variable x (corner_mark)

Zero bloat, pure deterministic JSON/JS, balanced strictly across the 7 omni-topic pillars:
  data_finance: 70 | digital_social: 70 | editorial_paper: 80 | time_spatial: 70
  systems_metaphors: 80 | hooks_callouts: 70 | user_media: 60  =>  TOTAL = 500
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


PLUGINS_DIR = Path(__file__).resolve().parent / "plugins"
OUT_JS = PLUGINS_DIR / "presets_500.js"

# 10 omni-topic visual/editorial archetypes (NOT text swaps — each drives chrome, accent, entry, SFX, mood, beatPurpose)
ARCHETYPES: list[dict[str, Any]] = [
    {
        "variant": "breaking_hook",
        "label": "Breaking Hook",
        "chrome": "crimson_alert",
        "accent": "#E11D2E",
        "entry": "stamp",
        "sfx": "stamp_hit",
        "moods": ["tension", "reveal"],
        "beats": ["hook", "twist"],
        "domain_tag": "breaking",
        "paper_variant": "crimson",
        "price_variant": "crimson",
        "counter_variant": "crimson",
        "tone": "crimson",
    },
    {
        "variant": "geopolitics_brief",
        "label": "Geopolitics Brief",
        "chrome": "obsidian_frame",
        "accent": "#E11D2E",
        "entry": "slide_in",
        "sfx": "card_thud",
        "moods": ["tension", "mystery"],
        "beats": ["proof", "timeline"],
        "domain_tag": "geopolitics",
        "paper_variant": "dark",
        "price_variant": "obsidian",
        "counter_variant": "dark",
        "tone": "charcoal",
    },
    {
        "variant": "science_proof",
        "label": "Science Proof",
        "chrome": "blueprint_grid",
        "accent": "#D0D4DC",
        "entry": "z_drop",
        "sfx": "switch_click",
        "moods": ["analytical", "calm"],
        "beats": ["proof", "comparison"],
        "domain_tag": "science",
        "paper_variant": "dark",
        "price_variant": "white",
        "counter_variant": "light",
        "tone": "ivory",
    },
    {
        "variant": "history_archive",
        "label": "History Archive",
        "chrome": "archival_border",
        "accent": "#FFFFFF",
        "entry": "unroll",
        "sfx": "page_flip",
        "moods": ["calm", "mystery"],
        "beats": ["timeline", "proof"],
        "domain_tag": "history",
        "paper_variant": "light",
        "price_variant": "white",
        "counter_variant": "light",
        "tone": "ivory",
    },
    {
        "variant": "ai_systems",
        "label": "AI & Tech Signal",
        "chrome": "silver_rail",
        "accent": "#D0D4DC",
        "entry": "slide",
        "sfx": "mouse_click",
        "moods": ["analytical", "reveal"],
        "beats": ["proof", "transition"],
        "domain_tag": "ai",
        "paper_variant": "dark",
        "price_variant": "obsidian",
        "counter_variant": "dark",
        "tone": "charcoal",
    },
    {
        "variant": "legal_exhibit",
        "label": "Legal Exhibit",
        "chrome": "top_bar",
        "accent": "#E11D2E",
        "entry": "tape_down",
        "sfx": "paper_slap",
        "moods": ["analytical", "tension"],
        "beats": ["proof", "reveal"],
        "domain_tag": "law",
        "paper_variant": "light",
        "price_variant": "crimson",
        "counter_variant": "light",
        "tone": "amber",
    },
    {
        "variant": "psychology_bias",
        "label": "Psychology Lens",
        "chrome": "dossier_tape",
        "accent": "#E11D2E",
        "entry": "place",
        "sfx": "tape_rip",
        "moods": ["mystery", "calm"],
        "beats": ["twist", "comparison"],
        "domain_tag": "psychology",
        "paper_variant": "amber",
        "price_variant": "white",
        "counter_variant": "dark",
        "tone": "amber",
    },
    {
        "variant": "culture_shift",
        "label": "Culture Shift",
        "chrome": "evidence_dash",
        "accent": "#FFFFFF",
        "entry": "throw",
        "sfx": "soft_whoosh",
        "moods": ["reveal", "calm"],
        "beats": ["comparison", "transition"],
        "domain_tag": "culture",
        "paper_variant": "light",
        "price_variant": "white",
        "counter_variant": "light",
        "tone": "ivory",
    },
    {
        "variant": "mystery_clue",
        "label": "Mystery Clue",
        "chrome": "crimson_rail",
        "accent": "#E11D2E",
        "entry": "slam",
        "sfx": "marker_swipe",
        "moods": ["mystery", "tension"],
        "beats": ["hook", "reveal"],
        "domain_tag": "mystery",
        "paper_variant": "dark",
        "price_variant": "crimson",
        "counter_variant": "crimson",
        "tone": "crimson",
    },
    {
        "variant": "hidden_x",
        "label": "Hidden Variable x",
        "chrome": "corner_mark",
        "accent": "#E11D2E",
        "entry": "pop",
        "sfx": "chapter_stinger",
        "moods": ["reveal", "analytical"],
        "beats": ["reveal", "twist"],
        "domain_tag": "x_variable",
        "paper_variant": "crimson",
        "price_variant": "crimson",
        "counter_variant": "crimson",
        "tone": "crimson",
    },
]

# Balanced 7-pillar engine roster (7+7+8+7+8+7+6 = 50 engines => 500 presets)
ENGINE_ROSTER: list[tuple[str, str, str, list[int], float, str]] = [
    # Pillar 1: data_finance (7 engines = 70)
    ("stat_odometer_counter", "data_finance", "Odometer Counter", [620, 260], 4.5, "Animated numeric odometer counting toward a decisive documentary stat."),
    ("price_tag_drop", "data_finance", "Price Tag Drop", [420, 320], 4.0, "Hanging physical price or valuation tag dropping onto the tabletop."),
    ("bar_chart_race", "data_finance", "Bar Chart Race", [720, 360], 5.5, "Ranked horizontal bars overtaking each other across a shifting metric."),
    ("line_area_trend", "data_finance", "Line Area Trend", [720, 360], 5.2, "Sweeping trend line with filled area exposing a sudden inflection point."),
    ("candlestick_ticker", "data_finance", "Candlestick Ticker", [760, 380], 5.5, "Volatile candlestick chart with callout circles marking shock events."),
    ("ratio_split_meter", "data_finance", "Ratio Split Meter", [680, 220], 4.2, "Proportion bar contrasting two unequal forces, shares, or populations."),
    ("pie_donut_breakdown", "data_finance", "Pie & Donut Breakdown", [640, 340], 5.0, "Radial share chart expanding the decisive slice with clean legend."),

    # Pillar 2: digital_social (7 engines = 70)
    ("tweet_social_card", "digital_social", "Social Post Card", [640, 310], 4.8, "Public post card with handle, timestamp, quote, and engagement metrics."),
    ("chat_thread_bubbles", "digital_social", "Chat Thread Bubbles", [580, 380], 5.2, "Timed message exchange revealing a turning point in private dialogue."),
    ("notification_stack", "digital_social", "Notification Stack", [560, 350], 4.8, "Cascading alert stack visualizing escalating warnings or signals."),
    ("browser_search_type", "digital_social", "Browser Search Bar", [680, 240], 4.5, "Minimal browser search bar typing out a key query in real time."),
    ("terminal_autonomous_cursor", "digital_social", "Terminal Cursor Card", [720, 360], 5.5, "Autonomous cursor terminal stepping through commands, logs, or flags."),
    ("toggle_switch_panel", "digital_social", "Toggle Switch Panel", [560, 240], 4.2, "Tactile state switch flipping between two regimes, policies, or modes."),
    ("receipt_ledger_roll", "digital_social", "Receipt Ledger Roll", [460, 400], 5.2, "Itemized log, invoice, or checklist printing line-by-line to expose totals."),

    # Pillar 3: editorial_paper (8 engines = 80)
    ("torn_paper_headline", "editorial_paper", "Torn Paper Headline", [680, 260], 4.5, "Seeded jagged torn-paper editorial headline with kicker and subline."),
    ("news_clipping_highlight", "editorial_paper", "News Clipping Highlight", [700, 300], 5.0, "Archival press clipping with animated highlighter sweep over key words."),
    ("sticky_note_pin", "editorial_paper", "Sticky Note Pin", [380, 360], 4.2, "Pinned field note flagging a quick clue, caveat, or human observation."),
    ("index_card_stack", "editorial_paper", "Index Card Stack", [620, 340], 5.0, "Layered ruled index cards sliding in sequentially to stack evidence."),
    ("redacted_file_reveal", "editorial_paper", "Redacted File Reveal", [680, 360], 5.5, "Declassified memo lifting dark redaction bars to reveal buried text."),
    ("stamp_seal_badge", "editorial_paper", "Stamp Seal Badge", [460, 240], 3.8, "Heavy ink verdict stamp slamming down to mark status or outcome."),
    ("quote_monolith_card", "editorial_paper", "Quote Monolith Card", [760, 290], 5.0, "Editorial pull-quote card with accent rail and crisp source credit."),
    ("formula_chalkboard", "editorial_paper", "Formula Chalkboard", [700, 310], 5.2, "Dark derivation slate unpacking an equation or hidden-variable proof."),

    # Pillar 4: time_spatial (7 engines = 70)
    ("calendar_3d_flip", "time_spatial", "3D Flip Calendar", [400, 400], 4.8, "3D page-curl calendar flipping from one pivotal date to the next."),
    ("stopwatch_precision", "time_spatial", "Precision Stopwatch", [420, 420], 4.8, "Analog stopwatch dial sweeping sharply across a critical window."),
    ("countdown_clock", "time_spatial", "Countdown Clock", [560, 260], 4.8, "Digital runway countdown racing toward a hard deadline or event."),
    ("timeline_ribbon_scrub", "time_spatial", "Timeline Ribbon", [820, 260], 5.5, "Horizontal chronological ribbon revealing milestones left to right."),
    ("map_coordinate_board", "time_spatial", "Map Coordinate Board", [740, 380], 5.5, "Vector latitude/longitude board tracing a strategic arc and pulse pin."),
    ("vector_route_arrow", "time_spatial", "Vector Route Arrow", [600, 180], 4.0, "Directed arrow stroke linking cause, supply line, or movement."),
    ("radar_pulse_rings", "time_spatial", "Radar Pulse Rings", [400, 400], 4.5, "Expanding concentric pulse beacon marking a focal point or hotspot."),

    # Pillar 5: systems_metaphors (8 engines = 80)
    ("conveyor_loop", "systems_metaphors", "Conveyor Loop", [740, 360], 5.5, "Continuous looped belt illustrating cycles, bottlenecks, or processing."),
    ("flow_transfer_nodes", "systems_metaphors", "Flow Transfer Nodes", [700, 260], 4.8, "Two connected nodes transferring units across a visible channel."),
    ("missing_rung_ladder", "systems_metaphors", "Missing-Rung Ladder", [420, 440], 5.0, "Structural ladder missing a critical step where progression breaks."),
    ("balance_scale_tilt", "systems_metaphors", "Balance Scale Tilt", [680, 340], 5.0, "Mechanical scale beam tipping toward the heavier force or incentive."),
    ("domino_chain", "systems_metaphors", "Domino Chain", [720, 290], 5.0, "Sequential labeled domino tiles toppling in a causal chain reaction."),
    ("split_versus_card", "systems_metaphors", "Split Versus Card", [740, 320], 4.8, "Dual panel contrasting Claim vs. Reality, Myth vs. Fact, or Before/After."),
    ("funnel_pyramid_model", "systems_metaphors", "Funnel & Pyramid Model", [680, 350], 5.0, "Multi-tier narrowing funnel or rising hierarchy pyramid reveal."),
    ("venn_overlap_diagram", "systems_metaphors", "Venn Overlap Diagram", [680, 350], 5.0, "Two gliding circles spotlighting the hidden overlap or conflict zone."),

    # Pillar 6: hooks_callouts (7 engines = 70)
    ("kinetic_title_stamp", "hooks_callouts", "Kinetic Title Stamp", [820, 290], 4.0, "Bold chapter opener, thesis statement, or italic-x variable reveal."),
    ("spotlight_focus_dim", "hooks_callouts", "Spotlight Focus Dim", [680, 380], 4.5, "Focused circular spotlight dimming surroundings around the key detail."),
    ("red_string_pin_link", "hooks_callouts", "Red String Pin Link", [680, 220], 4.5, "Tensioned investigation string connecting two pinned clues or actors."),
    ("pin_callout_marker", "hooks_callouts", "Pin Callout Marker", [460, 220], 4.0, "Sharp tabletop marker pin pointing straight to a claim or anomaly."),
    ("underlay_connector_path", "hooks_callouts", "Underlay Connector Path", [660, 200], 4.2, "Self-drawing multi-stop path tracing a hidden sequence underneath cards."),
    ("magnifying_glass_scan", "hooks_callouts", "Magnifying Glass Scan", [680, 320], 5.0, "Optical lens gliding over fine print or clues to reveal hidden terms."),
    ("gauge_dial_meter", "hooks_callouts", "Gauge Dial Meter", [520, 320], 4.5, "Analog needle accelerating across thresholds toward the crimson zone."),

    # Pillar 7: user_media (6 engines = 60)
    ("screenshot_evidence_card", "user_media", "Screenshot Evidence", [700, 400], 5.2, "Priority #1 frame for user-supplied screenshots, docs, and web captures."),
    ("tabletop_video_card", "user_media", "Tabletop Video Card", [720, 410], 5.5, "Frame-synced 60fps video player resting directly on the tabletop stage."),
    ("fullbleed_video_cutaway", "user_media", "Full-Bleed Cutaway", [960, 540], 5.0, "Full-frame B-roll cutaway wrapper with scrim and lower-third caption."),
    ("die_cut_sticker_frame", "user_media", "Die-Cut Sticker Frame", [380, 380], 4.0, "Crisp die-cut sticker wrapper for any user photo, icon, or object prop."),
    ("wallet_slot", "user_media", "Wallet Slot Prop", [520, 280], 4.5, "Physical container slot displaying incoming or outgoing reserve counts."),
    ("process_cycle_wheel", "user_media", "Cycle Wheel Prop", [600, 380], 5.5, "Tactile rotating 4-node wheel illustrating loops, habits, or feedback."),
]

# Omni-topic documentary copy seeds keyed by archetype variant (zero finance/tech bias)
TOPIC_COPY: dict[str, dict[str, str]] = {
    "breaking_hook": {
        "kicker": "THE TURNING POINT",
        "head": "NOBODY SAW IT COMING",
        "sub": "One silent shift rewrote the entire rulebook.",
        "a": "PUBLIC STORY",
        "b": "REAL TRIGGER",
        "place_a": "BORDER A",
        "place_b": "CAPITAL HUB",
        "date_a": "OCT", "date_b": "NOV", "day_a": "12", "day_b": "14", "year": "2026",
        "coords": "41.90°N · 12.49°E",
        "eq": "SHOCK = DELAY × 𝑥",
        "num": "91",
    },
    "geopolitics_brief": {
        "kicker": "GEOPOLITICS · BRIEF",
        "head": "ONE NARROW STRAIT",
        "sub": "Geography decides what headlines miss.",
        "a": "TREATY TEXT",
        "b": "CHOKEPOINT",
        "place_a": "PORT ORIGIN",
        "place_b": "INLAND HUB",
        "date_a": "MAR", "date_b": "APR", "day_a": "04", "day_b": "19", "year": "2024",
        "coords": "12.58°N · 43.33°E",
        "eq": "LEVERAGE = ROUTE ÷ ALT",
        "num": "78",
    },
    "science_proof": {
        "kicker": "SCIENTIFIC PROOF",
        "head": "TEST THE ASSUMPTION",
        "sub": "Controlled measurements break intuition.",
        "a": "HYPOTHESIS",
        "b": "OBSERVED LAW",
        "place_a": "LAB NODE",
        "place_b": "ORBIT TRACK",
        "date_a": "JUN", "date_b": "JUL", "day_a": "08", "day_b": "21", "year": "2025",
        "coords": "46.23°N · 6.05°E",
        "eq": "SIGNAL = DATA ÷ NOISE",
        "num": "64",
    },
    "history_archive": {
        "kicker": "ARCHIVAL RECORD",
        "head": "FORGOTTEN PRECEDENT",
        "sub": "The exact same blueprint ran decades earlier.",
        "a": "OFFICIAL MEMO",
        "b": "ARCHIVED LOG",
        "place_a": "OLD PORT",
        "place_b": "ARCHIVE CITY",
        "date_a": "AUG", "date_b": "SEP", "day_a": "15", "day_b": "29", "year": "1971",
        "coords": "51.51°N · 0.12°W",
        "eq": "HISTORY ≈ PATTERN × 𝑥",
        "num": "52",
    },
    "ai_systems": {
        "kicker": "AI & SYSTEMS",
        "head": "SILENT AUTOMATION",
        "sub": "When throughput doubles, edge cases multiply.",
        "a": "MANUAL RULE",
        "b": "AUTO LOOP",
        "place_a": "DATA NODE",
        "place_b": "EDGE CLUSTER",
        "date_a": "JAN", "date_b": "FEB", "day_a": "03", "day_b": "27", "year": "2026",
        "coords": "37.77°N · 122.42°W",
        "eq": "SCALE = SPEED² × ERROR",
        "num": "87",
    },
    "legal_exhibit": {
        "kicker": "EXHIBIT 14 · LAW",
        "head": "READ THE FOOTNOTE",
        "sub": "Every loophole starts inside one quiet clause.",
        "a": "HEADLINE RULE",
        "b": "CLAUSE 14(B)",
        "place_a": "FILING DESK",
        "place_b": "COURT DOCKET",
        "date_a": "MAY", "date_b": "JUN", "day_a": "06", "day_b": "18", "year": "2023",
        "coords": "38.89°N · 77.04°W",
        "eq": "LIABILITY = FINE ÷ GAIN",
        "num": "43",
    },
    "psychology_bias": {
        "kicker": "HUMAN PSYCHOLOGY",
        "head": "THE DEFAULT TRAP",
        "sub": "People follow frictionless paths, not ideals.",
        "a": "STATED CHOICE",
        "b": "REAL HABIT",
        "place_a": "CUE POINT",
        "place_b": "ACTION BIAS",
        "date_a": "SEP", "date_b": "OCT", "day_a": "02", "day_b": "16", "year": "2025",
        "coords": "40.71°N · 74.01°W",
        "eq": "CHOICE = EFFORT⁻¹ × CUE",
        "num": "73",
    },
    "culture_shift": {
        "kicker": "CULTURAL SHIFT",
        "head": "WHEN NORMS FLIP",
        "sub": "A tiny minority can tip an entire audience.",
        "a": "OLD NORM",
        "b": "NEW DEFAULT",
        "place_a": "NICHE SCENE",
        "place_b": "MAINSTREAM",
        "date_a": "APR", "date_b": "MAY", "day_a": "11", "day_b": "25", "year": "2024",
        "coords": "35.68°N · 139.65°E",
        "eq": "ADOPTION = REACH × TRUST",
        "num": "68",
    },
    "mystery_clue": {
        "kicker": "UNSOLVED CLUE",
        "head": "MISSING 14 MINUTES",
        "sub": "Two independent logs contradict each other.",
        "a": "REPORTED TIME",
        "b": "SIGNAL STAMP",
        "place_a": "LAST PING",
        "place_b": "TRACE SITE",
        "date_a": "NOV", "date_b": "DEC", "day_a": "09", "day_b": "22", "year": "2022",
        "coords": "19.08°N · 72.88°E",
        "eq": "GAP = CLOCK₁ − CLOCK₂",
        "num": "84",
    },
    "hidden_x": {
        "kicker": "HIDDEN VARIABLE · 𝑥",
        "head": "FIND THE REAL 𝑥",
        "sub": "Every story makes sense once 𝑥 is named.",
        "a": "SURFACE CAUSE",
        "b": "HIDDEN 𝑥",
        "place_a": "VISIBLE CLUE",
        "place_b": "ROOT LEVER",
        "date_a": "DEC", "date_b": "JAN", "day_a": "24", "day_b": "01", "year": "2026",
        "coords": "17.39°N · 78.49°E",
        "eq": "OUTCOME = INPUT × 𝑥",
        "num": "99",
    },
}


def build_sample_props(engine: str, arch: dict[str, Any]) -> dict[str, Any]:
    c = TOPIC_COPY[arch["variant"]]
    accent = arch["accent"]
    chrome = arch["chrome"]
    n = int(c["num"])
    base = {"chrome": chrome, "accent": accent}

    if engine == "torn_paper_headline":
        return {**base, "variant": arch["paper_variant"], "label": c["kicker"], "headline": c["head"], "subline": c["sub"]}
    if engine == "news_clipping_highlight":
        return {**base, "source": c["kicker"], "html": f'Primary records confirm <span data-hl="hl_1">{c["head"].lower()}</span> — {c["sub"]}', "highlight_color": "rgba(225,29,46,0.34)", "highlight_at": 0.9}
    if engine == "sticky_note_pin":
        return {**base, "kicker": c["kicker"], "note": f"{c['head']}: {c['sub']}", "tone": arch["tone"]}
    if engine == "index_card_stack":
        return {**base, "heading": c["kicker"], "stagger": 0.45, "cards": [
            {"code": "01", "head": c["a"], "body": c["head"]},
            {"code": "02", "head": c["b"], "body": c["sub"]},
        ]}
    if engine == "redacted_file_reveal":
        return {**base, "doc_id": f"DOC-{arch['domain_tag'].upper()[:4]}-09", "classification": c["kicker"], "reveal_at": 1.0, "lines": [
            {"text": c["head"], "redact": False},
            {"text": c["b"], "redact": True},
            {"text": c["sub"], "redact": False},
        ]}
    if engine == "stamp_seal_badge":
        return {**base, "text": c["b"], "subtext": c["kicker"], "color": accent, "shape": "rect" if arch["domain_tag"] in ("law", "history", "geopolitics") else "circle"}
    if engine == "quote_monolith_card":
        return {**base, "quote": f"{c['head'].capitalize()}. {c['sub']}", "author": c["kicker"], "source": f"{c['coords']} · {c['year']}"}
    if engine == "formula_chalkboard":
        return {**base, "title": c["kicker"], "equation": c["eq"], "steps": [
            f"01  Compare {c['a']} against baseline",
            f"02  Isolate {c['b']} in primary record",
            f"03  {c['sub']}",
        ]}
    if engine == "stat_odometer_counter":
        return {**base, "variant": arch["counter_variant"], "label": c["kicker"], "prefix": "", "suffix": "%", "decimals": 0, "caption": c["head"], "keys": [{"at": 0.2, "v": 12}, {"at": 2.0, "v": n}]}
    if engine == "price_tag_drop":
        return {**base, "variant": arch["price_variant"], "label": c["kicker"], "value": f"{n}%", "sublabel": c["head"], "string": True}
    if engine == "bar_chart_race":
        return {**base, "title": c["head"], "unit": "%", "prefix": "", "bars": [
            {"label": c["b"], "from": 24, "to": n, "color": accent},
            {"label": c["a"], "from": 58, "to": max(18, n - 32), "color": "#D0D4DC"},
            {"label": "BASELINE", "from": 30, "to": 36, "color": "#6B7280"},
        ]}
    if engine == "line_area_trend":
        return {**base, "title": c["head"], "subtitle": c["kicker"], "unit": "", "points": [18, 24, 29, 26, 44, max(50, n - 12), n]}
    if engine == "candlestick_ticker":
        return {**base, "title": c["head"], "subtitle": c["kicker"], "reveal_start": 0.2, "reveal_end": 2.8, "circles": [], "badges": [{"label": c["b"], "x": 0.72, "y": 0.25}]}
    if engine == "ratio_split_meter":
        return {**base, "title": c["head"], "left_label": c["b"], "right_label": c["a"], "left_pct": max(15, min(88, n))}
    if engine == "pie_donut_breakdown":
        return {**base, "title": c["head"], "center_label": f"{n}%", "center_sub": c["b"], "donut": arch["domain_tag"] != "history", "slices": [
            {"label": c["b"], "value": max(35, n - 10), "color": accent},
            {"label": c["a"], "value": 24, "color": "#FFFFFF"},
            {"label": "Other", "value": 16, "color": "#6B7280"},
        ]}
    if engine == "tweet_social_card":
        return {**base, "author": c["kicker"], "handle": "@outofthexbox", "timestamp": f"{c['date_b']} {c['day_b']}, {c['year']}", "body": f"{c['head']}. {c['sub']}", "metrics": f"{n}K views · 4.2K shares"}
    if engine == "chat_thread_bubbles":
        return {**base, "channel": c["kicker"], "messages": [
            {"sender": c["a"], "text": "Did the headline match the record?", "at": 0.3, "side": "left"},
            {"sender": c["b"], "text": c["sub"], "at": 1.1, "side": "right"},
        ]}
    if engine == "notification_stack":
        return {**base, "alerts": [
            {"title": c["kicker"], "body": c["head"], "time": "NOW", "at": 0.3},
            {"title": c["b"], "body": c["sub"], "time": "+2m", "at": 1.1},
        ]}
    if engine == "browser_search_type":
        return {**base, "url": f"archive.local/{arch['domain_tag']}", "query": c["head"].lower(), "result_hint": c["sub"]}
    if engine == "terminal_autonomous_cursor":
        return {**base, "title": f"{arch['domain_tag'].upper()} · LOG TRACE", "pills": [c["a"], c["b"], f"X={n}%"], "cursor_path": [{"x": 0.25, "y": 0.5, "at": 0.4}, {"x": 0.72, "y": 0.5, "at": 1.6}]}
    if engine == "toggle_switch_panel":
        return {**base, "label": c["kicker"], "off_label": c["a"], "on_label": c["b"], "toggle_at": 1.2}
    if engine == "receipt_ledger_roll":
        return {**base, "title": c["head"], "ref": f"{c['kicker']} · {c['year']}", "rows": [
            {"label": c["a"], "value": "BASE"},
            {"label": "Friction Layer", "value": "+18%"},
            {"label": c["b"], "value": f"+{max(12, n - 40)}%"},
        ], "total_label": "TRUE IMPACT", "total_value": f"{n}%"}
    if engine == "calendar_3d_flip":
        return {**base, "month": c["date_a"], "to_month": c["date_b"], "day": c["day_a"], "to_day": c["day_b"], "year": c["year"], "flip_at": 1.0, "flip_duration": 0.75}
    if engine == "stopwatch_precision":
        return {**base, "label": c["kicker"], "max_seconds": n, "max_angle": 280, "start_at": 0.3, "end_at": 2.4}
    if engine == "countdown_clock":
        return {**base, "label": c["kicker"], "from_seconds": 3600 + n * 10, "to_seconds": 420, "caption": c["head"]}
    if engine == "timeline_ribbon_scrub":
        return {**base, "title": c["head"], "milestones": [
            {"date": str(int(c["year"]) - 4), "label": c["a"]},
            {"date": str(int(c["year"]) - 1), "label": "SHIFT"},
            {"date": c["year"], "label": c["b"]},
        ]}
    if engine == "map_coordinate_board":
        return {**base, "title": c["head"], "origin_label": c["place_a"], "dest_label": c["place_b"], "coords": c["coords"], "distance": f"{n * 54:,} KM"}
    if engine == "vector_route_arrow":
        return {**base, "label": f"{c['a']} → {c['b']}", "dashed": arch["domain_tag"] in ("mystery", "history"), "color": accent}
    if engine == "radar_pulse_rings":
        return {**base, "label": c["place_b"]}
    if engine == "conveyor_loop":
        return {**base, "straight": 260, "radius": 135, "belt_width": 84, "speed": 175, "center_strip": {"label": c["kicker"], "headline": c["head"], "variant": arch["paper_variant"]}, "riders": []}
    if engine == "flow_transfer_nodes":
        return {**base, "from_label": c["a"], "to_label": c["b"], "amount": n * 100, "preset": "coin"}
    if engine == "missing_rung_ladder":
        return {**base, "title": c["head"], "missing_index": 2, "rungs": [c["a"], "BOTTLENECK", "MISSING LINK", c["b"]]}
    if engine == "balance_scale_tilt":
        return {**base, "title": c["head"], "left_label": c["a"], "left_value": max(15, 100 - n), "right_label": c["b"], "right_value": n}
    if engine == "domino_chain":
        return {**base, "title": c["head"], "steps": [c["a"], "TRIGGER", "DELAY", c["b"], "OUTCOME"]}
    if engine == "split_versus_card":
        return {**base, "left_kicker": c["a"], "left_title": "SURFACE VIEW", "left_copy": "Conventional wisdom stops at step one.", "right_kicker": c["b"], "right_title": c["head"], "right_copy": c["sub"], "badge": "VS"}
    if engine == "funnel_pyramid_model":
        return {**base, "title": c["head"], "mode": "pyramid" if arch["domain_tag"] in ("history", "psychology", "culture") else "funnel", "tiers": [
            {"label": c["a"], "value": "100%"},
            {"label": "FILTER GATE", "value": "48%"},
            {"label": "BOTTLENECK", "value": "19%"},
            {"label": c["b"], "value": f"{max(2, 100 - n)}%"},
        ]}
    if engine == "venn_overlap_diagram":
        return {**base, "title": c["head"], "left_label": c["a"], "right_label": c["b"], "center_label": "𝑥 ZONE"}
    if engine == "kinetic_title_stamp":
        return {**base, "chapter_num": c["kicker"], "headline": c["head"], "highlight_x": "𝑥", "subtitle": c["sub"]}
    if engine == "spotlight_focus_dim":
        return {**base, "label": c["b"], "radius_pct": 30}
    if engine == "red_string_pin_link":
        return {**base, "from_label": c["a"], "to_label": c["b"], "sag": 36}
    if engine == "pin_callout_marker":
        return {**base, "title": c["head"], "subtitle": c["kicker"]}
    if engine == "underlay_connector_path":
        return {**base, "stops": [c["a"], "SHIFT", c["b"]], "color": accent}
    if engine == "magnifying_glass_scan":
        return {**base, "header": c["kicker"], "body_text": f"{c['head']}: {c['sub']}", "focus_label": c["b"]}
    if engine == "gauge_dial_meter":
        return {**base, "title": c["head"], "value": n, "max": 100, "unit": "%", "status_text": c["b"]}
    if engine == "screenshot_evidence_card":
        return {**base, "kicker": c["kicker"], "caption": c["head"], "attribution": f"User Media Priority #1 · {c['coords']}"}
    if engine == "tabletop_video_card":
        return {**base, "title": c["kicker"], "caption": c["head"]}
    if engine == "fullbleed_video_cutaway":
        return {**base, "kicker": c["kicker"], "caption": c["sub"]}
    if engine == "die_cut_sticker_frame":
        preset_icons = ["coin", "suitcase", "shield", "globe", "bolt", "file", "clock", "target", "key", "scale"]
        idx = ARCHETYPES.index(arch) % len(preset_icons)
        return {**base, "preset": preset_icons[idx], "label": c["b"], "accent": accent}
    if engine == "wallet_slot":
        return {**base, "label": c["kicker"], "prefix": "", "decimals": 0, "keys": [{"at": 0.2, "v": 1000}, {"at": 2.0, "v": n * 100}]}
    if engine == "process_cycle_wheel":
        return {**base, "title": c["head"], "center_label": "LOOP 𝑥", "nodes": [c["a"], "FEEDBACK", "AMPLIFY", c["b"]]}
    return base


def generate_presets() -> list[dict[str, Any]]:
    presets: list[dict[str, Any]] = []
    for engine_id, category, engine_name, size, duration, base_desc in ENGINE_ROSTER:
        for arch in ARCHETYPES:
            preset_id = f"{engine_id}_{arch['variant']}"
            presets.append({
                "id": preset_id,
                "engine": engine_id,
                "variant": arch["variant"],
                "name": f"{engine_name} · {arch['label']}",
                "category": category,
                "beatPurpose": list(arch["beats"]),
                "moodAffinity": list(arch["moods"]),
                "tags": sorted(set([
                    engine_id.replace("_", " "),
                    arch["domain_tag"],
                    category.replace("_", " "),
                    *arch["beats"],
                    *arch["moods"],
                ])),
                "oneLineSummary": f"{arch['label']} framing for {engine_name.lower()}: {base_desc}",
                "defaultEntry": arch["entry"],
                "defaultSfx": arch["sfx"],
                "defaultDuration": duration,
                "defaultSize": size,
                "sampleProps": build_sample_props(engine_id, arch),
            })
    return presets


def main() -> None:
    presets = generate_presets()
    assert len(presets) == 500, f"Expected 500 presets, got {len(presets)}"
    counts: dict[str, int] = {}
    for p in presets:
        counts[p["category"]] = counts.get(p["category"], 0) + 1
    js = (
        "/* AUTO-GENERATED by engine/build_presets.py — 500 curated omni-topic presets (50 engines × 10 variants). */\n"
        "(function () {\n"
        '  "use strict";\n'
        "  if (!window.TabletopPlugins || typeof window.TabletopPlugins.registerPresets !== 'function') return;\n"
        f"  window.TabletopPlugins.registerPresets({json.dumps(presets, ensure_ascii=False, separators=(',', ':'))});\n"
        "})();\n"
    )
    OUT_JS.write_text(js, encoding="utf-8")
    print(f"Generated {len(presets)} presets -> {OUT_JS.name} ({len(js):,} bytes)")
    print("Category balance:", json.dumps(counts, sort_keys=True))


if __name__ == "__main__":
    main()
