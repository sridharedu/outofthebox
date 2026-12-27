# TabletopX Motion Library Manifest

Attach this file in future chats when writing scripts, SSML, and motion direction for **Out of the X Box**.

## Deployment Rules
- **70 / 20 / 10 Rule:**
  - **70% Calm Foundation:** `air_glide`, `z_drop`, `place`, `slide_in`, `slow_creep_in`, `dolly_reveal`, `tabletop_glide`.
  - **20% Contextual Accents:** `unroll` (`endCurl: 0.2`), `tape_down`, `stamp`, `reveal`, `draw_on`, `pulse`, `counter`, `parallax`, `orbit`.
  - **10% Hero Showstoppers (max 1–2 per episode):** `map_unfold`, `popup_hinge`, `tear_extract`, `paper_riffle`, `split_tear_vs`, `match_cut_dive`, `freeze_parallax_zoom`.
- **Active Exploration Rule:** Never default only to the same 1–2 approved moves; actively pick `untested` or underused animations on fitting beats and promote them after visual proof review.

---

## 1. Entrances

| ID | Key Params | Status | Best Storytelling Beat |
| --- | --- | --- | --- |
| `air_glide` | `enter_at`, `breeze: true` | `approved` | Calm Foundation · Evidence / headline drop |
| `z_drop` | `enter_at`, `scale: 1.44–1.58` | `approved` | Hero Proof · Overhead zoom-camera drop |
| `slow_drop` | `enter_at` (`5.80s`) | `approved` | Heavy Reveal · Solemn or dramatic fact |
| `coin` | `enter_at` | `approved` | Financial Beat · Coins, payouts, values |
| `slide_in` | `enter_at`, settle `2–5°` | `approved` | Detective Toss · Friction toss with rotational settle |
| `slide` | `enter_at` | `approved` | Clean Layout · Straight-axis glide (no toss spin) |
| `place` | `enter_at` | `approved` | Calm Hold · Low-altitude flat set-down |
| `tape_down` | `enter_at` | `approved` | Archival Proof · Taping a clue or clipping |
| `unroll` | `enter_at`, `endCurl: 0 \| 0.2` | `approved` | Timeline / Scroll · Documents & receipts |
| `stamp` | `enter_at` | `approved` | Verdict / Seal · Approvals, denials, labels |
| `slam` | `enter_at` | `approved` | Shock / Hook · Hard impact beat |
| `throw` | `enter_at` | `approved` | Rapid Evidence · Energetic tossed scrap |
| `pop` | `enter_at` | `approved` | Micro Callout · Badges, icons, tags |
| `map_unfold` | `folds: 2–3` | `untested` | Geography / Scope · Big-picture map reveal |
| `popup_hinge` | `angle: 90` | `untested` | Scale / Landmark · Buildings, charts, ships |
| `tear_extract` | `edge: jagged` | `untested` | Deep Dive · Ripping a paragraph off a page |
| `paper_riffle` | `count: 5–8`, `dur < 1.2s` | `untested` | Volume / Scale · Hundreds of filings or leaks |
| `pin_anchor` | `color: crimson \| metal` | `untested` | Investigation Lock · Pinning key evidence |
| `ticker_feed` | `speed` | `untested` | Breaking News · Live quotes, numbers, headlines |

## 2. Camera Moves & Drift Modes

| ID | Key Params | Status | Best Storytelling Beat |
| --- | --- | --- | --- |
| `slow_creep_in` | `zoom` | `in_review` | Suspense Hold · Building quiet tension |
| `dolly_reveal` | `x`, `y`, `zoom` | `in_review` | Context Expand · Pulling back to show more |
| `curved_arc_pan` | `arcY` | `in_review` | Smooth Transition · Linking adjacent clusters |
| `whip_pan` | `duration` | `in_review` | Plot Twist · Fast beat jump |
| `punch_in` | `shake` | `in_review` | Key Quote / Number · Sharp emphasis |
| `tabletop_glide` | `x`, `y` | `in_review` | Calm Scan · Across a lineup of cards |
| `whip_tilt` | `tiltX` | `in_review` | Contrast · Quick angle shift |
| `slow_drift_out` | `zoom` | `in_review` | Resolution · Stepping back at beat end |
| `rack_focus_glide` | `x`, `y` | `approved` | Focus Shift · Foreground to background clue |
| `handheld_breathe` | `driftMode: handheld` | `approved` | Documentary Realism · Subtle living camera |
| `dutch_tilt_in` | `rotateZ` | `approved` | Tension / Anomaly · Uneasy reveal |
| `orbital_drift` | `driftMode: orbit` | `approved` | Analysis Hold · Circling a central object |
| `snap_zoom_out` | `zoom` | `approved` | Scale Reveal · Seeing the whole system |
| `dutch_cant_hold` | `tiltX` | `approved` | Dramatic Hold · Angled investigation board |
| `match_cut_dive` | `targetA`, `targetB` | `untested` | Hero Transition · Shape-to-shape zoom cut |
| `letterbox_bars` | `aspect: 2.39` | `untested` | CEO / Speaker Quote · Cinematic framing |
| `freeze_parallax_zoom` | `layers` | `untested` | B-Roll Callout · Frozen frame parallax push |

## 3. Exits

| ID | Key Params | Status | Best Storytelling Beat |
| --- | --- | --- | --- |
| `exit: fade` | `exit_at` | `in_review` | Soft Clear · Quiet transition out |
| `exit: slide_out` | `exit_at`, `dir` | `approved` | Scene Clear · Sliding off-table |
| `exit: drop` | `exit_at` | `approved` | Discard · Dropping off the desk edge |
| `exit: page_peel` | `corner: br` | `untested` | Page Turn · Peeling diagonally off-screen |
| `exit: desk_sweep` | `dir`, `weight` | `untested` | Cluster Clear · Sweeping scraps off desk |
| `exit: fold_away` | `axis` | `untested` | Beat Close · Folding into a 3D crease |
| `exit: stack_tuck` | `targetId` | `untested` | Continuity · Tucking under incoming hero card |
| `exit: redact_wipe_out` | `color` | `untested` | Censorship / Reset · Ink bar erasing beat |

## 4. Kinetic Subsystems (22 Implemented + 7 Planned)

### Implemented (5 Original in `motion.js` + 17 New in `kinetics.js`)
| ID | Key Params | Status | Best Storytelling Beat |
| --- | --- | --- | --- |
| `underlays` | `type: path \| rings` | `approved` | Spatial Link · Floor rings & connectors |
| `coin_piles` | `count`, `item` | `approved` | Accumulation · Growing stacks of money |
| `transfers` | `from`, `to` | `approved` | Money Flow · Wallet-to-wallet arcs |
| `moves` | `waypoints` | `approved` | Regroup · Post-landing slide rearrangement |
| `breeze` | `breeze: true` | `approved` | Calm Hold · Gentle single-corner lift |
| `parallax` | `depth` | `approved` | Depth Layer · Foreground vs background |
| `orbit` | `radiusX`, `radiusY`, `speed` | `approved` | Systems · Nodes circling a core |
| `reveal` | `mode`, `at`, `duration` | `approved` | Progressive Uncover · Wipes & radial masks |
| `draw_on` | `at`, `duration` | `approved` | Network / Route · Hand-drawn SVG stroke |
| `morph` | `fromPoints`, `toPoints` | `approved` | Transformation · Shape-to-shape blend |
| `split_merge` | `mode: split \| merge`, `count` | `approved` | Breakdown / Synthesis · Divide or combine |
| `flow` | `points`, `count`, `speed` | `approved` | Data Stream · Continuous path particles |
| `trails` | `length`, `step`, `fade` | `approved` | Speed / Path · Motion ghosts behind objects |
| `scatter` | `count`, `seed`, `reverse` | `approved` | Chaos / Cleanup · Deterministic dispersion |
| `stack` | `mode: vertical \| horizontal \| grid` | `approved` | Organization · Structured formation |
| `magnet` | `targetX`, `targetY`, `radius` | `approved` | Attraction · Pulling clues toward center |
| `impact` | `at`, `intensity` | `approved` | Contact · Collision shake & squash |
| `bounce` | `height`, `count`, `damping` | `approved` | Playful / Physical · Damped landing bounce |
| `pulse` | `frequency`, `intensity`, `count` | `approved` | Emphasis · Subtle attention beat |
| `ripple` | `count`, `stagger`, `maxRadius` | `approved` | Signal Spread · Expanding wave rings |
| `counter` | `from`, `to`, `prefix`, `suffix` | `approved` | Data Reveal · Animated numeric count |
| `rotate` | `axis`, `direction`, `angle` | `approved` | Flip / Tilt · 2D/3D rotation |

### Planned Documentary Subsystems (Phase 2 Backlog)
| ID | Key Params | Status | Best Storytelling Beat |
| --- | --- | --- | --- |
| `redaction_peel` | `mode: hide \| reveal` | `untested` | Censorship / Leak · Black bar peel |
| `subject_z_pop` | `zOffset` | `untested` | Hero Isolation · Foreground cutout Z-lift |
| `red_string_tether` | `pinA`, `pinB` | `untested` | Conspiracy / Link · Elastic crimson thread |
| `magnifying_loupe` | `zoom`, `radius` | `untested` | Fine Print · Magnified glass inspection |
| `paper_boil` | `fps: 12` | `untested` | Hand-Crafted Feel · Stop-motion edge jitter |
| `split_tear_vs` | `gap`, `edge` | `untested` | Comparison · Claim vs Reality rip |
| `audio_reactive` | `band`, `gain` | `untested` | Voice Emphasis · VO-envelope micro-glow |

## 5. Easings (Not Camera Moves)

| ID | Status | Notes |
| --- | --- | --- |
| `inOutSine` | `approved` | Smooth sinusoidal curve |
| `linear` | `approved` | Constant-velocity curve |
| `outCubic` | `approved` | Decelerating settle |
| `inOutCubic` | `approved` | Symmetric smooth ease |
| `outQuart` | `approved` | Crisp landing ease |
| `outBack` | `approved` | Slight mechanical overshoot |
| `inOutQuad` | `approved` | Gentle ramp in/out |
