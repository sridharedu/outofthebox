# TabletopX — Next Episode Animation & Asset Palette (Feather Drop Edition)

Use this sheet as your **exact asset menu** when writing the next episode's **SSML**. Every ID below is verified live in the engine (`67` plugins · `14` entrances · `14` camera moves · `3` core exits · `22` kinetics · `2` easings).

---

## 1. Primary Hero Signature Asset (Use First!)

### `feather_drop` (alias: `feather_camera_drop`) — **Feather Drop Silk Final**
- **What it does:** Starts **off-screen zoomed near the lens** (`3.2–5.2×` auto lens-fill), glides down through soft optical bokeh (`6.5px → 0px`), **bends along a glass-smooth 24-strip parabolic U-bow** (zero rigid cardboard look, zero stair-steps), lands flat, and finishes with a **liquid-silk single-edge calm sea-wave settle** (`inOutSine` onset, `1.45` gentle swells, strictly locked rotation) + **matched `#7A879E` silhouette shadow**.
- **Recommended SSML Duration:** **`2.8–3.6s`** (give key hero drops breathing room after a `<break time="350ms"/>`–`500ms` pause).
- **Best Paired Props (Crisp White Die-Cut Borders on Obsidian `#080709`):**
  - `price_tag_drop` — Pointed die-cut paper price tag with crisp white border, punched eyelet hole (`variant`: `crimson` / `light` / `dark`), `bendable: true`.
  - `stopwatch_precision` — Analog stopwatch with white die-cut sticker outline (`whiteBorder: true`), sweeping crimson wedge, and live seconds readout.
  - `torn_paper_headline` — Seeded jagged torn-paper editorial headline card with multiply paper grain.
  - `news_clipping_highlight` — Newspaper excerpt with animated `#FACC15` highlighter sweep.
  - `die_cut_sticker_frame` — Thick matte white die-cut prop cutouts (`chat_box`, `coffee_mug`, `cash_note`, `brand_token`, etc.).
  - `stamp_seal_badge` — Heavy distressed rubber verdict stamp.
  - `screenshot_evidence_card` — Real local evidence screenshots/images in a grounded frame.

---

## 2. Custom Paper Cutouts (User-Supplied Die-Cut Assets)

You can also supply **bespoke paper cutouts** for any episode — **transparent PNGs, ripped clippings, photos, logos, or object cutouts** dropped into `episodes/<name>/input/` or `media/cutouts/`. The engine treats them as real physical tabletop pieces with **crisp white die-cut borders**, **24-strip curved airborne bowing**, and **exact `#7A879E` silhouette shadows**.

### Abstract Types of Paper Cuts to Plan For in SSML
| Paper Cut Type | What It Represents | Engine Wrapper & Default Entrance |
| :--- | :--- | :--- |
| **Die-Cut Object / Icon** | Coins, phones, locks, servers, chips, coffee mugs, rockets, vehicles, flags | `die_cut_sticker_frame` + `feather_drop` or `place` |
| **Person / Brand Portrait** | CEOs, founders, regulators, company logos, bank emblems (isolated silhouette) | `die_cut_sticker_frame` (white sticker border) + `feather_drop` |
| **Torn Paper Headline / Quote** | Ripped newspaper/article strip with bold key words or numbers | `torn_paper_headline` / `news_clipping_highlight` + `feather_drop` |
| **Real Screenshot / Document Cut** | Filing excerpt, chart crop, tweet, app screen, headline + date (`>= 1800px` wide) | `screenshot_evidence_card` + `feather_drop` → `1.40–1.85×` macro zoom |
| **Pointed Price / Data Tag** | Key cost, loss, valuation, or comparison figure with eyelet hole | `price_tag_drop` (`crimson`/`light`/`dark`) + `feather_drop` |
| **Verdict Stamp / Seal** | `PAID`, `LEAKED`, `FALSE`, `BLOCKED`, `EXPOSED` | `stamp_seal_badge` + `stamp` |

### How to Direct Paper Cuts in SSML
- **Use explicit `<mark>` cues** wherever a physical cutout should drop onto the table (e.g., `<mark name="cutout_bank_vault"/>`, `<mark name="cutout_ceo_portrait"/>`).
- **One visual star per spoken beat:** Give a custom paper cut **`2.8–3.6s`** to glide in via `feather_drop` and settle cleanly, while 1–2 older cutouts stay softly visible underneath for depth.
- **Keep labels minimal on cutouts:** Let the cutout image + **1 short bold word or number** carry the frame in zoomed `1.28–1.38×` view.
- **Pre-prep support:** If you drop a flat photo with a background into `input/`, the engine can strip the background locally (`python engine/cli.py remove-bg`) and wrap it in a crisp white die-cut border automatically.

---

## 3. Close-Up Tabletop & Camera Proportions ("Sit Close to the Data")

- **Desk Surface:** Pure matte obsidian **`#080709`** (desaturated faint grid — zero green/teal tint).
- **Default Zoom:** **`1.28–1.38×`** hero framing (**never** scatter tiny unreadable cards or small letters across an empty black void).
- **Frame Fill:** ~**75–85%** purposeful overlapping tabletop layering; `meta.tableTilt: 10`.
- **Macro Evidence Zoom:** **`1.40–1.85×`** when reading a key number, quote, or highlighted sentence.
- **Shadow Color:** Locked theme **`#7A879E`**, cloned cleanly to match pointed/circular/hole silhouettes.
- **Rule for Hero Drops:** Keep the camera **still** during `feather_drop` / `air_glide` descent (`dz <= 0.04`), then gently creep or highlight after landing.

---

## 4. All Entrances (14)

| ID | Feel / Physics | Typical Duration | Best SSML Beat |
| :--- | :--- | :---: | :--- |
| **`feather_drop`** ⭐ | **Signature:** Off-screen lens-fill zoom (`3.2–5.2×`), 24-strip parabolic U-bow, bokeh retreat, liquid-silk single-edge sea-wave settle, matched `#7A879E` shadow | `2.8–3.6s` | Hero tags, numbers, headlines, key evidence |
| `air_glide` | Overhead zoom-camera drop + single-corner Newton-cooling settle | `5.10s` | Slow editorial reveals |
| `z_drop` | Overhead drop from `y - 240px` + gentle flex settle | `5.30s` | Layered evidence sheets |
| `slow_drop` | Slowest overhead drop variant | `5.80s` | Calm, dramatic pauses |
| `place` | Gentle low-altitude flat set-down onto the desk | `2.00s` | Supporting notes / calm beats |
| `slide_in` | Detective friction toss with `2–5°` rotational settle | `1.95s` | Investigation cards / twists |
| `slide` | Clean straight-axis glide (no toss spin) | `1.85s` | Sequential comparisons |
| `tape_down` | Lands and tapes cleanly onto desk | `1.80s` | Clippings / pinned proof |
| `unroll` | Paper unroll (opt-in `endCurl: 0.2` trailing rim curl) | `1.75s` | Receipts / documents / ledgers |
| `throw` | Tossed entry with spin settle | `1.55s` | Rapid escalation / surprise |
| `coin` | 3D rolling coin/token with matched shadow | `1.35s` | Money / fees / crypto beats |
| `pop` | Crisp quick scale-in | `1.20s` | Badges / pins / icons |
| `stamp` | Firm downward ink-stamp press | `1.10s` | Verdicts (`TRUE`, `FALSE`, `PAID`) |
| `slam` | Heavy fast drop with micro-settle | `1.05s` | Shock reveal / twist |

> **Variety Rule:** Never use the same `enter.style` 3 times in a row, and never repeat the same plugin `type` on consecutive beats.

---

## 5. All Camera Moves (14) & Easings (2)

**Camera Moves:**
- **Calm / Macro Reading:** `slow_creep_in`, `handheld_breathe`, `tabletop_glide`, `slow_drift_out`, `rack_focus_glide`
- **Transitions Between Clusters (`>= 800px` apart):** `curved_arc_pan`, `whip_pan`, `whip_tilt`, `dolly_reveal`
- **Drama / Emphasis:** `punch_in` (with damped shake), `dutch_tilt_in`, `dutch_cant_hold`, `orbital_drift`, `snap_zoom_out`

**Exits (Core Verified):**
- `exit: fade` · `exit: slide_out` · `exit: drop`

**Easings (Interpolation Curves, Not Camera Moves):**
- `inOutSine` · `linear`

---

## 6. All Kinetic Subsystems (22)

- **Original 5 (`motion.js`):**
  - `underlays` (background grid/route connectors) · `coin_piles` (accumulating coins) · `transfers` (money/token arcs) · `moves` (post-land position/rotation keyframes) · `breeze: true` (subtle tabletop air lift)
- **Expanded 17 (`kinetics.js`):**
  - **Spatial & Depth:** `parallax`, `orbit`
  - **Appearance & Shape:** `reveal`, `draw_on`, `morph`, `split_merge`
  - **Flow & Motion Trails:** `flow`, `trails`
  - **Accumulation & Force:** `scatter`, `stack`, `magnet`
  - **Physical Response:** `impact`, `bounce`
  - **Emphasis & Data:** `pulse`, `ripple`, `counter`, `rotate`

---

## 7. All 67 Visual Plugins by Storytelling Role

### Hooks, Callouts & Annotations (`hooks_callouts`)
`kinetic_title_stamp` · `sketch_annotation` *(underline/circle/box/arrow)* · `magnifying_glass_scan` · `pin_callout_marker` · `red_string_pin_link` · `spotlight_focus_dim` · `gauge_dial_meter` · `underlay_connector_path` · `vector_route_arrow`

### Editorial Paper, Print & Evidence (`editorial_paper` / `editorial`)
`torn_paper_headline` · `news_clipping_highlight` · `quote_monolith_card` · `redacted_file_reveal` · `document_trojan_xray` · `index_card_stack` · `sticky_note_pin` · `stamp_seal_badge` · `formula_chalkboard` · `law_gazette_amendment` · `myth_bust_shredder` · `my_custom_card` *(untested)*

### Numbers, Money & Data (`data_finance`)
`price_tag_drop` ⭐ · `stat_odometer_counter` · `bar_chart_race` · `line_area_trend` · `candlestick_ticker` · `pie_donut_breakdown` · `ratio_split_meter` · `sankey_money_flow` · `election_seat_hemicycle` · `heatmap_matrix_grid`

### Time, Maps & Investigation (`time_spatial`)
`stopwatch_precision` ⭐ · `calendar_3d_flip` · `countdown_clock` · `timeline_ribbon_scrub` · `map_coordinate_board` · `shipping_manifest_ledger`

### Systems, Conflicts & Metaphors (`systems_metaphors` / `systems`)
`split_versus_card` · `balance_scale_tilt` · `domino_chain` · `conveyor_loop` · `flow_transfer_nodes` · `wallet_slot` · `decision_tree_fork` · `funnel_pyramid_model` · `iceberg_hidden_x` · `missing_rung_ladder` · `org_chart_hierarchy` · `blueprint_exploded_layers` · `process_cycle_wheel` · `radar_pulse_rings` · `toggle_switch_panel` · `vault_key_lock_turn` · `venn_overlap_diagram`

### Digital, Chat & Social (`digital_social`)
`browser_search_type` · `chat_thread_bubbles` · `notification_stack` · `receipt_ledger_roll` · `terminal_autonomous_cursor` · `tweet_social_card`

### User Media, Cutouts & Video (`user_media`)
`die_cut_sticker_frame` · `screenshot_evidence_card` · `tabletop_video_card` · `fullbleed_video_cutaway` · `speaker_clip_showcase` · `before_after_wipe` · `audio_waveform_quote`

---

## 8. Quick SSML Planning Cheat Sheet

When writing your SSML, keep **3 pacing habits** in mind:
1. **Mark Hero Drop Cues:** Drop a `<break time="400ms"/>` right before major numbers/reveals so `feather_drop` (`2.8–3.6s`) completes its graceful curve and silk settle cleanly.
2. **Keep It Close-Up & Chunked:** Plan **1 hero prop + 1–2 supporting props per beat** in zoomed `1.28–1.38×` view — bold headlines and big numbers only (never dense tiny paragraphs).
3. **Name Your Visual Intent Inline (Optional):** Add brief comments or `<mark name="beat_01_price_tag"/>` tags if you want exact plugin/entrance lock-in (e.g., `price_tag_drop` + `feather_drop`, `stopwatch_precision` + `place`).

*Full JSON property schemas for every plugin remain in [TABLETOPX_FULL_JSON_REFERENCE.md](TABLETOPX_FULL_JSON_REFERENCE.md). Live test/approval counts remain in [TABLETOPX_MANIFEST.md](TABLETOPX_MANIFEST.md).*
