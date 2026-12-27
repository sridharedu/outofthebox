# TabletopX Animation Approval Matrix

Living tracker for all built-in plugins, entrances, camera moves, exits, and kinetic subsystems on the **`obsidian` (`out_of_the_x_box`)** theme.

> Exact tabletop tilt, shadow, torn-lip, highlight, SFX, and settle physics constants live solely in [`../AGENTS.md`](../AGENTS.md).

**Status legend:** `APPROVED` (isolated obsidian proof verified & approved) · `TESTED_EP01` (rendered in EP01 chunks, no isolated obsidian realism proof yet) · `NEEDS_POLISH` (visual tweak queued) · `UNTESTED` (0 uses anywhere).

---

## 1. Entrance Styles (`13`)

| Style | Status | Notes |
| --- | --- | --- |
| `air_glide` | `APPROVED` | Overhead zoom-camera drop + Newton-cooling single-corner settle |
| `feather_drop` (`feather_camera_drop`) | `APPROVED` | **Ultimate signature:** close-up off-screen lens-fill (`3.2–5.2×`), C∞ focal retreat, liquid-silk single-edge sea-wave settle, matched `#7A879E` shadow (`feather_drop_silk_final_1080p30.mp4`) |
| `z_drop` | `APPROVED` | Overhead zoom-camera drop from `y = baseY - 240px` + gentle flex + Newton-cooling settle (distinct from gentle flat `place`) |
| `slow_drop` | `APPROVED` | Slowest overhead drop variant (`5.80s`) |
| `coin` | `APPROVED` | 3D orientation-matched rolling shadow verified |
| `slide_in` | `APPROVED` | Detective friction toss from off-table with `2–5°` rotational settle (distinct from straight linear-axis `slide`) |
| `tape_down` | `APPROVED` | Used in EP01 (`14×`); obsidian proof ready in Reel 1 |
| `pop` | `APPROVED` | Proof ready in Reel 1 |
| `place` | `APPROVED` | Gentle low-altitude flat set-down onto the desk (no dramatic overhead zoom drop like `z_drop`) |
| `unroll` | `APPROVED` | Used in EP01 (`15×`); supports opt-in `endCurl` (default `0`, optional `0.2` trailing rim curl) |
| `stamp` | `APPROVED` | Used in EP01 (`14×`); isolated obsidian check in Reel 2 |
| `slam` | `APPROVED` | Heavy fast drop with micro-settle |
| `throw` | `APPROVED` | Used in EP01 (`8×`); tossed entry with spin settle |
| `slide` | `APPROVED` | Clean straight-axis glide without toss rotation (distinct from detective `slide_in`) |

---

## 2. Camera Moves (`13`), Drift Modes (`3`), & Exits (`3`)

| Feature | Status | Notes |
| --- | --- | --- |
| `slow_creep_in` | `TESTED_EP01` | EP01 `39×` |
| `dolly_reveal` | `TESTED_EP01` | EP01 `26×` |
| `curved_arc_pan` | `TESTED_EP01` | EP01 `17×` (with `arcY`) |
| `whip_pan` | `TESTED_EP01` | EP01 `15×` |
| `punch_in` | `TESTED_EP01` | EP01 `8×` (with damped `shake`) |
| `tabletop_glide` | `TESTED_EP01` | EP01 `3×` |
| `whip_tilt` | `TESTED_EP01` | EP01 `3×` |
| `slow_drift_out` | `TESTED_EP01` | EP01 `3×` |
| `rack_focus_glide` | `APPROVED` | EP01 `1×` |
| `handheld_breathe` (+ `driftMode: handheld`) | `APPROVED` | Subtle handheld camera drift |
| `dutch_tilt_in` | `APPROVED` | Rotated dramatic push |
| `orbital_drift` (+ `driftMode: orbit`) | `APPROVED` | Slow orbital sway |
| `snap_zoom_out` | `APPROVED` | Fast zoom-out reveal |
| `dutch_cant_hold` (+ dynamic `tiltX`) | `APPROVED` | Dynamic tabletop tilt hold |
| `exit: fade` | `TESTED_EP01` | EP01 `4×` |
| `exit: slide_out` | `APPROVED` | Slides off frame |
| `exit: drop` | `APPROVED` | Drops off desk edge |

---

## 2b. Easings (`2`)

| Easing | Status | Notes |
| --- | --- | --- |
| `inOutSine` | `APPROVED` | Smooth sinusoidal interpolation curve (not a camera move) |
| `linear` | `APPROVED` | Constant-velocity interpolation curve (not a camera move) |

---

## 3. Engine Kinetic Subsystems (`22`: `5` Original + `17` New)

| Subsystem | Status | Notes |
| --- | --- | --- |
| `underlays` (`path`, `rings`) | `APPROVED` | Original (`motion.js`) · Unused in EP01 |
| `coin_piles` | `APPROVED` | Original (`motion.js`) · Unused in EP01 |
| `transfers` (wallet arcs) | `APPROVED` | Original (`motion.js`) · Unused in EP01 |
| `moves` (post-landing regroup) | `APPROVED` | Original (`motion.js`) · EP01 `1×` |
| `breeze: true` (opt-in corner lift) | `APPROVED` | Original (`motion.js`) · Unused in EP01 |
| `parallax` | `APPROVED` | New (`kinetics.js`) · Camera-relative depth & zoom |
| `orbit` | `APPROVED` | New (`kinetics.js`) · Circular/elliptical orbital motion |
| `reveal` | `APPROVED` | New (`kinetics.js`) · Wipe, circle & radial mask reveals |
| `draw_on` | `APPROVED` | New (`kinetics.js`) · Progressive SVG stroke dash draw |
| `morph` | `APPROVED` | New (`kinetics.js`) · Polygon blend with crossfade fallback |
| `split_merge` | `APPROVED` | New (`kinetics.js`) · Horizontal, vertical & radial split/merge |
| `flow` | `APPROVED` | New (`kinetics.js`) · Polyline particle stream |
| `trails` | `APPROVED` | New (`kinetics.js`) · Fading motion-trail ghosts |
| `scatter` | `APPROVED` | New (`kinetics.js`) · Seeded deterministic dispersion/reverse |
| `stack` | `APPROVED` | New (`kinetics.js`) · Vertical, horizontal & grid stacking |
| `magnet` | `APPROVED` | New (`kinetics.js`) · Radius-bounded smooth target attraction |
| `impact` | `APPROVED` | New (`kinetics.js`) · Collision shake, squash & recoil settle |
| `bounce` | `APPROVED` | New (`kinetics.js`) · Damped parabolic bounce & settle |
| `pulse` | `APPROVED` | New (`kinetics.js`) · Scale/opacity emphasis (one-shot or loop) |
| `ripple` | `APPROVED` | New (`kinetics.js`) · Staggered expanding radial waves |
| `counter` | `APPROVED` | New (`kinetics.js`) · Integer, decimal, % & currency formatting |
| `rotate` | `APPROVED` | New (`kinetics.js`) · 2D/3D cw/ccw & flip rotation |

---

## 4. Parametric Plugins (`55`)

### Editorial & Paper
| Plugin | Status | Notes |
| --- | --- | --- |
| `torn_paper_headline` | `APPROVED` | Non-uniform raw-pulp lip + overhead drop verified |
| `news_clipping_highlight` | `APPROVED` | `torn_clipping` + `published`/`readTime` + link icon + `1.05s` `#FACC15` sweep + `1.045×` focus zoom verified |
| `quote_monolith_card` | `APPROVED` | Untouched |
| `sticky_note_pin` | `APPROVED` | Untouched |
| `stamp_seal_badge` | `TESTED_EP01` | EP01 `6×` |
| `formula_chalkboard` | `TESTED_EP01` | EP01 `1×` |
| `index_card_stack` | `TESTED_EP01` | EP01 `1×` |
| `redacted_file_reveal` | `TESTED_EP01` | EP01 `1×` |

### Digital & Social
| Plugin | Status | Notes |
| --- | --- | --- |
| `browser_search_type` | `APPROVED` | Untouched |
| `tweet_social_card` | `APPROVED` | Untouched |
| `notification_stack` | `APPROVED` | Untouched |
| `terminal_autonomous_cursor` | `APPROVED` | Untouched |
| `toggle_switch_panel` | `APPROVED` | `outBack(p, 1.35)` crisp click verified |
| `chat_thread_bubbles` | `TESTED_EP01` | EP01 `1×` |
| `receipt_ledger_roll` | `TESTED_EP01` | EP01 `1×` |

### Time & Spatial
| Plugin | Status | Notes |
| --- | --- | --- |
| `calendar_3d_flip` | `APPROVED` | Untouched |
| `countdown_clock` | `APPROVED` | Untouched |
| `map_coordinate_board` | `APPROVED` | Untouched |
| `timeline_ribbon_scrub` | `APPROVED` | Untouched |
| `radar_pulse_rings` | `TESTED_EP01` | EP01 `1×` |
| `stopwatch_precision` | `APPROVED` | Verified in 42s EP01 showcase |

### Hooks & Callouts
| Plugin | Status | Notes |
| --- | --- | --- |
| `pin_callout_marker` | `APPROVED` | Untouched |
| `vector_route_arrow` | `APPROVED` | Untouched |
| `underlay_connector_path` | `APPROVED` | Untouched |
| `kinetic_title_stamp` | `TESTED_EP01` | EP01 `5×` |
| `gauge_dial_meter` | `TESTED_EP01` | EP01 `1×` |
| `magnifying_glass_scan` | `TESTED_EP01` | EP01 `1×` |
| `red_string_pin_link` | `TESTED_EP01` | EP01 `1×` |
| `spotlight_focus_dim` | `TESTED_EP01` | EP01 `1×` |

### Data & Finance
| Plugin | Status | Notes |
| --- | --- | --- |
| `candlestick_ticker` | `APPROVED` | Untouched |
| `bar_chart_race` | `TESTED_EP01` | EP01 `2×` |
| `line_area_trend` | `TESTED_EP01` | EP01 `1×` |
| `pie_donut_breakdown` | `TESTED_EP01` | EP01 `1×` |
| `price_tag_drop` | `APPROVED` | Verified in 42s EP01 showcase |
| `ratio_split_meter` | `TESTED_EP01` | EP01 `1×` |
| `stat_odometer_counter` | `TESTED_EP01` | EP01 `1×` |

### Systems & Metaphors
| Plugin | Status | Notes |
| --- | --- | --- |
| `venn_overlap_diagram` | `APPROVED` | Untouched |
| `split_versus_card` | `APPROVED` | Used in realism & highlight tests (`7×`) |
| `balance_scale_tilt` | `TESTED_EP01` | EP01 `1×` |
| `conveyor_loop` | `APPROVED` | Verified in 42s EP01 showcase |
| `domino_chain` | `TESTED_EP01` | EP01 `1×` |
| `flow_transfer_nodes` | `TESTED_EP01` | EP01 `1×` |
| `funnel_pyramid_model` | `TESTED_EP01` | EP01 `1×` |
| `missing_rung_ladder` | `TESTED_EP01` | EP01 `1×` |

### User Media & Core
| Plugin | Status | Notes |
| --- | --- | --- |
| `wallet_slot` | `APPROVED` | Untouched |
| `die_cut_sticker_frame` | `TESTED_EP01` | EP01 `35×` (tests `8×`) |
| `screenshot_evidence_card` | `APPROVED` | `torn_clipping` + metadata + link icon updated |
| `fullbleed_video_cutaway` | `TESTED_EP01` | EP01 `3×` |
| `tabletop_video_card` | `TESTED_EP01` | EP01 `3×` |
| `process_cycle_wheel` | `TESTED_EP01` | EP01 `1×` |
| `speaker_clip_showcase` | `TESTED_EP01` | EP01 `4×` |
| `decision_tree_fork` | `TESTED_EP01` | EP01 `1×` |
| `document_trojan_xray` | `TESTED_EP01` | EP01 `1×` |
| `iceberg_hidden_x` | `TESTED_EP01` | EP01 `1×` |
| `vault_key_lock_turn` | `TESTED_EP01` | EP01 `1×` |
