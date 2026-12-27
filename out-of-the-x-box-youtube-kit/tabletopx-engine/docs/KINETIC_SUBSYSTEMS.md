# TabletopX Kinetic Subsystems (17 New + 5 Original)

The **TabletopX** animation engine (`engine/kinetics.js`, exposed as `window.TabletopKinetics` and CommonJS `module.exports`) extends the original 5 kinetics (`underlays`, `coin_piles`, `transfers`, `moves`, `breeze` in `engine/motion.js` — preserved **100% untouched**) with **17 pure, deterministic, composable kinetic subsystems**.

## Shared Primitives (`engine/kinetics.js`)
- `evalEasing(name, u)` — deterministic easing curves (`linear`, `inOutSine`, `outCubic`, `inOutCubic`, `outQuart`, `outBack`, `inOutQuad`).
- `progress(t, start, duration, ease)` — normalized clamped time progress `{ raw, eased, active, done }`.
- `emptyDelta()` / `composeDeltas(list)` — non-destructive additive/multiplicative transform composition (`dx`, `dy`, `rx`, `ry`, `rz`, `scaleX`, `scaleY`, `opacityMul`, `clipPath`, `origin`, `textOverride`).
- `samplePolyline(points, u)` — arc-length-parameterized path sampling for `flow` and `trails`.
- `formatValue(val, cfg)` — floating-point-safe integer, decimal, percentage, and currency formatting for `counter`.
- `parsePolygonPoints(str)` — geometry parser for `morph`.

## Original 5 Kinetics (Unchanged in `engine/motion.js`)
| Subsystem | Purpose |
| --- | --- |
| `underlays` | SVG path & expanding ring floor graphics |
| `coin_piles` | Deterministic stacked coin/token piles |
| `transfers` | Parabolic wallet-to-wallet jumps |
| `moves` | Post-landing item slide/reposition waypoints |
| `breeze` | Anchored single-corner ambient lift/sway |

## New 17 Kinetic Subsystems (`engine/kinetics.js`)
| # | Subsystem | Category | Key Config Fields |
| --- | --- | --- | --- |
| 1 | `parallax` | Spatial & Depth | `depthFactor` (default `1.0`) |
| 2 | `orbit` | Spatial & Depth | `radiusX`, `radiusY`, `speed`, `phase`, `at`, `duration` |
| 3 | `reveal` | Appearance | `mode` (`wipe_left`, `wipe_right`, `wipe_up`, `wipe_down`, `circle`, `radial`), `at`, `duration` |
| 4 | `draw_on` | Appearance | `pathLength`, `at`, `duration`, `ease` |
| 5 | `morph` | Appearance | `fromPoints`, `toPoints`, `at`, `duration` (graceful fallback on mismatched vertex counts) |
| 6 | `split_merge` | Appearance | `mode` (`split` \| `merge`), `count`, `spread`, `at`, `duration` |
| 7 | `flow` | Movement | `points`, `count`, `speed`, `at`, `loop` |
| 8 | `trails` | Movement | `count`, `step`, `at` |
| 9 | `scatter` | Distribution | `count`, `seed`, `distance`, `reverse`, `at`, `duration` |
| 10 | `stack` | Distribution | `layout` (`vertical` \| `horizontal` \| `grid`), `count`, `columns`, `spacing`, `at`, `duration` |
| 11 | `magnet` | Distribution | `targetX`, `targetY`, `radius`, `strength`, `at`, `duration` |
| 12 | `impact` | Physical Response | `at`, `duration`, `intensity` |
| 13 | `bounce` | Physical Response | `at`, `duration`, `height`, `count`, `damping` |
| 14 | `pulse` | Emphasis | `at`, `frequency`, `intensity`, `opacityDip`, `count` |
| 15 | `ripple` | Emphasis | `x`, `y`, `at`, `duration`, `count`, `stagger`, `maxRadius`, `opacity` |
| 16 | `counter` | Emphasis | `from`, `to`, `at`, `duration`, `decimals`, `prefix`, `suffix`, `ease` |
| 17 | `rotate` | Emphasis | `axis` (`z` \| `x` \| `y` \| `flip_x` \| `flip_y`), `direction` (`cw` \| `ccw`), `angle`, `origin`, `at`, `duration` |

## Item-Level Usage Example
Attach a `kinetics` array to any storyboard item in `episode.json`:

```json
{
  "id": "vault_metric",
  "type": "metric_counter_card",
  "x": 960,
  "y": 540,
  "enter_at": 0.2,
  "entry": "air_glide",
  "props": { "label": "TOTAL EXPOSURE", "value": "$0M" },
  "kinetics": [
    { "type": "parallax", "depthFactor": 0.85 },
    { "type": "pulse", "at": 2.0, "frequency": 1.2, "intensity": 0.06, "count": 2 },
    { "type": "rotate", "axis": "z", "angle": -2, "at": 2.2, "duration": 1.0 },
    { "type": "counter", "from": 0, "to": 195, "at": 1.8, "duration": 1.6, "prefix": "$", "suffix": "M" }
  ]
}
```

## Composition Examples
1. **Financial Transaction:** `coin_piles` + `transfers` + `trails` + `impact` + `counter`.
2. **Data Flow:** `draw_on` + `flow` + `orbit` + `pulse` + `ripple`.
3. **Documentary Scene:** `parallax` + `reveal` + `scatter` + `stack` + `morph`.

## Performance Notes
- All 17 calculators are pure functions of `(config, t)` with zero DOM allocation and zero side effects.
- `renderer.js` evaluates `item.kinetics` **only** when `Array.isArray(data.kinetics) && data.kinetics.length > 0`, adding zero overhead to existing EP01 episodes.
- `scatter` uses a deterministic seeded PRNG, guaranteeing frame-accurate reproducibility across multi-worker renders.
