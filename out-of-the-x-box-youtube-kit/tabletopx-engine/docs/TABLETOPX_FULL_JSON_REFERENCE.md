# TabletopX Full JSON Reference (Auto-Generated from Live Engine)

> Attach this file alongside any `chunkNN.json` / `episode.json` for exact verified JSON property names.

## 1. Entrance Styles (`enter.style` — 19 Total)
| Style | Default Dur | Key Options |
| --- | --- | --- |
| `feather_drop` | `2.8–3.6s` | **Approved signature** (`fromCorner`: `top_right`/`top_left`/`top`, `startScale`, matched `#7A879E` shadow, sea-wave settle) |
| `feather_camera_drop` | `2.8–3.6s` | Alias for `feather_drop` |
| `ex1_tag_drop` | `0.68s` | Brisk `ex1.mp4` tag drop with contact-shadow spike |
| `air_glide` | `5.10s` | `from`, `windAngle`, `breeze: true` |
| `z_drop` | `5.30s` | `from`, `scale`, `windAngle`, `breeze: true` |
| `slow_drop` | `5.80s` | `from`, `windAngle`, `breeze: true` |
| `place` | `2.00s` | gentle flat set-down |
| `slide_in` | `1.95s` | detective friction toss (`2–5°` settle) |
| `slide` | `1.85s` | clean straight-axis glide |
| `tape_down` | `1.80s` | archival tape placement |
| `unroll` | `1.75s` | `endCurl: 0 \| 0.2` |
| `throw` | `1.55s` | energetic tossed scrap |
| `coin` | `1.35s` | 3D rolling shadow |
| `pop` | `1.20s` | micro callout pop |
| `stamp` | `1.10s` | verdict stamp drop |
| `slam` | `1.05s` | heavy fast impact |
| `map_unfold` | `1.65s` | 3D multi-crease unfold |
| `popup_hinge` | `1.35s` | 90° upright hinge from desk |
| `tear_extract` | `1.45s` | jagged rip lift toward camera |
| `paper_riffle` | `1.10s` | rapid fan/flip settle |
| `pin_anchor` | `0.90s` | crisp top-center pin lock |
| `ticker_feed` | `1.25s` | vertical strip feed-out |

## 2. Exit Styles (`exit.style` — 8 Total)
`fade` · `slide_out` (`to: [dx, dy]`) · `drop` · `hold_world` · `page_peel` · `desk_sweep` (`dir`, `weight`) · `fold_away` · `stack_tuck` (`dx`, `dy`) · `redact_wipe_out`

## 3. Original 5 Kinetics (`engine/motion.js`)
- `underlays`: `{ id, type: "path" | "rings", d, enter_at, duration, exit_at, max_radius, color }`
- `coin_piles`: `{ id, x, y, count, radius, stagger, enter_at, exit_at, exit, item }`
- `transfers`: `{ from, to, enter_at, duration, ... }`
- `moves`: `[{ at, duration, x, y, rz }]` (per-item post-landing waypoints)
- `breeze`: `breeze: true` (per-item opt-in single-corner lift)

## 4. Composable Item Kinetics (`item.kinetics[]` — `engine/kinetics.js`)
| `type` | Exact JSON Properties |
| --- | --- |
| `parallax` | `depth`, `zoomFactor` |
| `orbit` | `at`, `duration`, `radiusX`, `radiusY`, `speed`, `angleOffset`, `alignTangent` |
| `reveal` | `at`, `duration`, `mode` (`wipe_left`/`wipe_right`/`wipe_top`/`wipe_bottom`/`circle`/`radial`), `originX`, `originY`, `ease` |
| `draw_on` | `at`, `duration`, `ease` (standalone helper takes `totalLength`) |
| `morph` | `at`, `duration`, `fromPoints`, `toPoints`, `ease` |
| `split_merge` | `at`, `duration`, `mode` (`split`/`merge`), `count`, `spread`, `direction`, `partScale` |
| `flow` | `at`, `duration`, `points`, `count`, `speed`, `loop`, `direction` |
| `trails` | `length`, `step`, `opacity`, `fade`, `minTime` |
| `scatter` | `at`, `duration`, `count`, `distance`, `seed`, `spreadDeg`, `directionDeg`, `reverse`, `endOpacity` |
| `stack` | `at`, `duration`, `count`, `mode` (`vertical`/`horizontal`/`grid`), `spacing`, `cols`, `unstack` |
| `magnet` | `at`, `duration`, `targetX`, `targetY`, `radius`, `strength`, `ease` |
| `impact` | `at`, `duration`, `intensity`, `recoilY` |
| `bounce` | `at`, `duration`, `height`, `count`, `damping` |
| `pulse` | `at`, `frequency`, `intensity`, `opacityDip`, `count` |
| `ripple` | `at`, `duration`, `count`, `stagger`, `maxRadius`, `opacity`, `x`, `y` |
| `counter` | `at`, `duration`, `from`, `to`, `decimals`, `prefix`, `suffix`, `ease` |
| `rotate` | `at`, `duration`, `axis` (`z`/`x`/`y`/`flip_x`/`flip_y`), `direction` (`cw`/`ccw`), `angle`, `origin`, `ease` |
| `redaction_peel` | `at`, `duration`, `mode` (`reveal`/`hide`), `ease` |
| `subject_z_pop` | `at`, `duration`, `lift`, `liftY`, `tilt`, `ease` |
| `red_string_tether` | `at`, `duration`, `ax`, `ay`, `bx`, `by`, `tension` |
| `magnifying_loupe` | `at`, `duration`, `fromX`, `fromY`, `toX`, `toY`, `radius`, `zoom` |
| `paper_boil` | `fps`, `amplitude`, `rotateAmp`, `seed` |
| `split_tear_vs` | `at`, `duration`, `gap`, `tilt` |
| `audio_reactive` | `envelope`, `sampleRate`, `gain`, `opacityDip` |
| `match_cut_dive` | `at`, `duration`, `maxZoom` |
| `letterbox_bars` | `at`, `duration`, `mode` (`in`/`out`), `barHeightPct` |
| `freeze_parallax_zoom` | `at`, `duration`, `endZoom`, `panX` |

## 5. Camera & Easings
- **Camera keyframe:** `{ t, x, y, zoom, rotateZ, tiltX, drift, driftMode: "calm" | "handheld" | "orbit", arcY, shake }`
- **Easings:** `linear`, `inOutSine`, `outCubic`, `inOutCubic`, `outQuart`, `outBack`, `inOutQuad`

## 6. All Registered Plugins & Exact `propsSchema` Keys (67 Engines)
| Plugin ID | Category | Default Size | Default Entry | Exact JSON Prop Keys |
| --- | --- | --- | --- | --- |
| `bar_chart_race` | data_finance | 740×390 | `slide_in` | `title`, `unit`, `decimals`, `bars` |
| `candlestick_ticker` | data_finance | 900×520 | `z_drop` | `title`, `subtitle`, `reveal_start`, `reveal_end`, `badges`, `circles` |
| `election_seat_hemicycle` | data_finance | 680×360 | `place` | `title`, `majorityLabel` |
| `heatmap_matrix_grid` | data_finance | 680×360 | `place` | `title`, `rows`, `cols` |
| `line_area_trend` | data_finance | 780×410 | `unroll` | `title`, `subtitle`, `points`, `unit` |
| `pie_donut_breakdown` | data_finance | 640×340 | `pop` | `title`, `center_label`, `center_sub`, `slices`, `donut` |
| `price_tag_drop` | data_finance | 580×230 | `feather_drop` | `variant`, `label`, `headline` |
| `ratio_split_meter` | data_finance | 680×210 | `slide_in` | `title`, `left_label`, `right_label`, `left_pct` |
| `sankey_money_flow` | data_finance | 740×380 | `unroll` | `title`, `source`, `flows` |
| `stat_odometer_counter` | data_finance | 540×230 | `z_drop` | `variant`, `label`, `prefix`, `suffix`, `decimals`, `caption`, `keys` |
| `browser_search_type` | digital_social | 720×210 | `slide_in` | `url`, `query`, `result_hint` |
| `chat_thread_bubbles` | digital_social | 520×420 | `slide_in` | `channel`, `messages` |
| `notification_stack` | digital_social | 520×340 | `z_drop` | `alerts` |
| `receipt_ledger_roll` | digital_social | 460×400 | `unroll` | `title`, `ref`, `rows`, `total_label`, `total_value`, `accent` |
| `terminal_autonomous_cursor` | digital_social | 630×460 | `z_drop` | `title`, `pills`, `cursor_path` |
| `tweet_social_card` | digital_social | 640×290 | `z_drop` | `author`, `handle`, `timestamp`, `body`, `metrics` |
| `document_trojan_xray` | editorial | 960×560 | `tape_down` | `visibleTitle`, `visibleBody`, `hiddenInstruction`, `hijackedToolCall`, `envelopeSrc`, `scannerSrc` |
| `formula_chalkboard` | editorial_paper | 700×310 | `z_drop` | `title`, `equation`, `steps`, `accent` |
| `index_card_stack` | editorial_paper | 600×380 | `slide_in` | `heading`, `cards`, `stagger` |
| `law_gazette_amendment` | editorial_paper | 700×320 | `unroll` | `section`, `oldText`, `newText` |
| `my_custom_card` | editorial_paper | 620×300 | `z_drop` | `kicker`, `headline`, `accent` |
| `myth_bust_shredder` | editorial_paper | 680×300 | `slam` | `claim`, `fact` |
| `news_clipping_highlight` | editorial_paper | 700×290 | `tape_down` | `source`, `html`, `highlight_color`, `highlight_at` |
| `quote_monolith_card` | editorial_paper | 760×290 | `slide_in` | `quote`, `author`, `source`, `accent` |
| `redacted_file_reveal` | editorial_paper | 680×390 | `unroll` | `doc_id`, `classification`, `lines`, `reveal_at` |
| `stamp_seal_badge` | editorial_paper | 420×170 | `stamp` | `text`, `subtext`, `color`, `shape` |
| `sticky_note_pin` | editorial_paper | 340×340 | `tape_down` | `note`, `kicker`, `tone` |
| `torn_paper_headline` | editorial_paper | 680×260 | `z_drop` | `variant`, `label`, `headline`, `subline` |
| `gauge_dial_meter` | hooks_callouts | 520×320 | `z_drop` | `title`, `value`, `max`, `unit`, `status_text`, `accent` |
| `kinetic_title_stamp` | hooks_callouts | 820×290 | `stamp` | `chapter_num`, `headline`, `highlight_x`, `subtitle`, `accent` |
| `magnifying_glass_scan` | hooks_callouts | 680×320 | `z_drop` | `header`, `body_text`, `focus_label`, `accent` |
| `pin_callout_marker` | hooks_callouts | 300×150 | `stamp` | `title`, `subtitle` |
| `red_string_pin_link` | hooks_callouts | 520×220 | `z_drop` | `from_label`, `to_label`, `sag` |
| `sketch_annotation` | hooks_callouts | 280×120 | `pop` | `shape`, `color`, `stroke_width`, `draw_duration`, `label`, `seed` |
| `spotlight_focus_dim` | hooks_callouts | 460×320 | `z_drop` | `label`, `radius_pct` |
| `underlay_connector_path` | hooks_callouts | 540×200 | `unroll` | `stops`, `color` |
| `vector_route_arrow` | hooks_callouts | 520×180 | `unroll` | `label`, `dashed`, `color` |
| `decision_tree_fork` | systems | 980×560 | `slide_in` | `rootLabel`, `leftPathTitle`, `leftOutcome`, `rightPathTitle`, `rightOutcome`, `signpostSrc` |
| `iceberg_hidden_x` | systems | 960×580 | `stamp` | `surfaceTitle`, `surfaceSub`, `deepTitle`, `deepPoints`, `xLabel`, `icebergSrc` |
| `vault_key_lock_turn` | systems | 960×560 | `z_drop` | `title`, `lockedLabel`, `grantedLabel`, `keySrc`, `lockSrc`, `stampSrc`, `keyTagSrc`, `pinCardSrc`, `permissions` |
| `balance_scale_tilt` | systems_metaphors | 680×340 | `z_drop` | `title`, `left_label`, `left_value`, `right_label`, `right_value`, `unit`, `accent` |
| `blueprint_exploded_layers` | systems_metaphors | 680×400 | `place` | `title`, `layers` |
| `conveyor_loop` | systems_metaphors | 1160×560 | `z_drop` | `straight`, `radius`, `belt_width`, `speed`, `riders`, `center_strip` |
| `domino_chain` | systems_metaphors | 720×290 | `slide_in` | `title`, `steps`, `accent` |
| `flow_transfer_nodes` | systems_metaphors | 740×290 | `z_drop` | `from_label`, `to_label`, `amount`, `preset` |
| `funnel_pyramid_model` | systems_metaphors | 680×350 | `z_drop` | `title`, `mode`, `tiers`, `accent` |
| `missing_rung_ladder` | systems_metaphors | 460×440 | `unroll` | `title`, `rungs`, `missing_index` |
| `org_chart_hierarchy` | systems_metaphors | 700×360 | `place` | `title`, `root`, `children` |
| `process_cycle_wheel` | systems_metaphors | 600×380 | `pop` | `title`, `center_label`, `nodes`, `accent` |
| `radar_pulse_rings` | systems_metaphors | 340×340 | `z_drop` | `label` |
| `split_versus_card` | systems_metaphors | 740×320 | `slide_in` | `left_kicker`, `left_title`, `left_copy`, `right_kicker`, `right_title`, `right_copy`, `badge`, `accent` |
| `toggle_switch_panel` | systems_metaphors | 250×310 | `z_drop` | `label`, `off_label`, `on_label`, `toggle_at` |
| `venn_overlap_diagram` | systems_metaphors | 680×350 | `pop` | `title`, `left_label`, `right_label`, `center_label`, `accent` |
| `wallet_slot` | systems_metaphors | 290×185 | `pop` | `label`, `prefix`, `decimals`, `keys` |
| `calendar_3d_flip` | time_spatial | 260×300 | `z_drop` | `month`, `to_month`, `day`, `to_day`, `year`, `to_year`, `flip_at`, `flip_duration` |
| `countdown_clock` | time_spatial | 480×210 | `stamp` | `label`, `from_seconds`, `to_seconds`, `caption` |
| `map_coordinate_board` | time_spatial | 740×380 | `unroll` | `title`, `origin_label`, `dest_label`, `coords`, `distance`, `accent` |
| `shipping_manifest_ledger` | time_spatial | 720×340 | `unroll` | `title`, `route`, `tonnage`, `flag` |
| `stopwatch_precision` | time_spatial | 300×330 | `z_drop` | `label`, `max_seconds`, `max_angle`, `start_at`, `end_at` |
| `timeline_ribbon_scrub` | time_spatial | 960×260 | `unroll` | `title`, `milestones` |
| `audio_waveform_quote` | user_media | 700×260 | `place` | `speaker`, `quote` |
| `before_after_wipe` | user_media | 720×400 | `place` | `beforeLabel`, `afterLabel` |
| `die_cut_sticker_frame` | user_media | 300×260 | `z_drop` | `preset`, `label`, `src` |
| `fullbleed_video_cutaway` | user_media | 780×440 | `unroll` | `src`, `kicker`, `caption` |
| `screenshot_evidence_card` | user_media | 740×440 | `tape_down` | `src`, `kicker`, `caption`, `attribution` |
| `speaker_clip_showcase` | user_media | 1600×920 | `z_drop` | `src`, `speaker`, `org`, `role`, `quote`, `duration`, `accent`, `soloAudio` |
| `tabletop_video_card` | user_media | 780×460 | `z_drop` | `src`, `title`, `caption` |