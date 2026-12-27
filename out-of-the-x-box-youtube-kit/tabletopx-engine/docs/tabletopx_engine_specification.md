# TabletopX — Reusable Local 2.5D Paper-Cutout Documentary Animation Engine

> **Document Type:** Authoritative Engineering Specification & Reusable AI-Agent Contract  
> **Default Brand Theme:** `ᴏᴜᴛ ᴏғ ᴛʜᴇ 𝑥 ʙᴏx` (`@outofthexbox`)  
> **Target Output:** Deterministic `1920×1080 @ 60fps` MP4 (H.264 / AAC 48 kHz) with synchronized foley, mood BGM, room tone, and narration.  
> **Current Baseline Counts (generated from catalog):** `50` self-registering plugins, `500` presets (`561` valid types), `11` procedural foley WAV cues, `16` bundled offline `.woff2` fonts.

### 0. Authoritative Operating Modes & Offline Boundary (Current Contract)
- **Mode 1 — Fully Automated (`--mode auto`):** Requires `episodes/<name>/input/voiceover.wav` and timed `episodes/<name>/input/script.ssml`. Uses procedural visuals from the 50-plugin / 500-preset catalog (`catalog_index.json` + `catalog.json` with extracted `propsSchema` and `sampleProps`).
- **Mode 2 — Semi-Automated (`--mode semi`):** Requires `input/voiceover.wav` and `input/script.ssml`. Accepts user-supplied images, screenshots, PDFs, saved HTML, audio, and video via `python engine/cli.py ingest-media --episode episodes/<name>`, preserves originals in `input/`, records SHA-256 hashes + license/attribution in `media/manifest.json` and `media/SOURCES.md`, maps candidates to narration beats in `media/beat_mapping.json` with human review (`--approve` / `--reject`), and falls back to procedural animation where unmapped.
- **Preview Mode (`--mode preview`):** Used for sample fixtures without voiceover/SSML (`ep01_opening_preview`, `ep02_reference_showcase`); missing VO/SSML emit `WARN` instead of `ERROR`.
- **Strict Offline Boundary:** `validate.py` and `render.py` reject remote `http://`, `https://`, and `ftp://` media URLs across `items`, `cutaways`, and `coin_piles`. Optional URL capture lives **solely** in `ingest-media --fetch-url <url>`.
- **Canonical Audio Layout (`audio/audio_manifest.json`):** Track 1 VO (`-14 LUFS`), Track 2 mood BGM from `audio/bgm/{tension,mystery,analytical,reveal,calm}/` (overrideable with `--audio-root`) with `2.0s` crossfades, sidechain ducking (`-18 dB` ducked / `-20 dB` unducked), and **timed silence** for missing moods so later chapters never shift; Track 3 procedural 11-cue foley (`engine/sfx/`); Track 4 `audio/room_tone/` (`-32 dB`).
- **Canonical CLI:** `python engine/cli.py render --storyboard <path> --voiceover <path>` (`--strict` / `--allow-silent-preview` / `--draft` / `--audio-root`), `python engine/cli.py prep-media --episode <dir>`, `python engine/cli.py validate <dir> --mode auto|semi|preview`, `python engine/cli.py ingest-media --episode <dir>`.

---

## 1. System Overview & Core Philosophy

**Objective:** Build a **100% local, offline-capable, script-driven 2.5D tabletop animation engine** that renders grounded, minimalist documentary motion graphics directly from declarative JSON storyboards.

The visual language replicates physical, tactile storytelling:
- A **single continuous virtual tabletop** (no hard cuts; the camera glides smoothly from beat to beat).
- **Torn-paper headlines, white-bordered die-cut stickers, editorial news clippings, and dark terminal cards** physically placed onto the surface.
- **Hand-thrown and hand-placed paper motion** with **dynamic contact shadows** that tighten the exact frame an object touches the table.
- **Under-layer surface graphics** (arrows, dashed connectors, concentric pulse rings) painted flat on the table *underneath* all paper cutouts and shadows.
- **Synchronized dry micro-foley** (paper slaps, cardboard thuds, marker swipes, mechanical clicks, soft camera whooshes) triggered automatically at exact landing timestamps.

**Zero-Code Reusability Mandate:**  
Once built, creating a new video or episode must require **zero changes to engine code**. A creator only needs to create a new episode folder containing a `storyboard.json` (and any custom PNG/SVG assets or voiceover `.wav`/`.mp3` files) and run a single CLI command.

---

## 2. Visual Design System & Default Theme (`out_of_the_x_box`)

All colors, textures, and typography must be driven by a swappable `theme` object in `storyboard.json` so future channels or episodes can restyle the entire world effortlessly.

### Default Palette (`out_of_the_x_box`)
| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `table_base` | `#080709` | Outer tabletop matte obsidian edge / vignette falloff |
| `table_spotlight` | `#141418` | Center overhead studio spotlight radial gradient |
| `grid_line` | `rgba(208, 212, 220, 0.045)` | Ultra-faint architectural desk grid seams (`80px × 80px`) |
| `paper_light` | `#F4F1EA` | Matte off-white torn-paper cards & news clippings |
| `paper_dark` | `#141418` | Matte charcoal terminal/UI cards |
| `accent_crimson` | `#E11D2E` | Crimson torn-paper strips, highlighter sweeps, arrows, cursor, active pills |
| `accent_glow` | `rgba(225, 29, 46, 0.35)` | Subtle crimson rim glow on dark cards and cursor |
| `ink_dark` | `#111114` | Primary typography on light paper cards |
| `ink_light` | `#F4F1EA` | Primary typography on dark/crimson cards |
| `silver_ghost` | `rgba(208, 212, 220, 0.08)` | Ghosted ambient spider-web / italic `𝑥` tabletop corner watermarks |

### Typography
- **Headlines / Torn Paper:** `Montserrat` (Weights: `700`, `800`, `900`), tight tracking (`-0.02em`), uppercase or bold title case.
- **Body / Clippings / UI:** `Inter` (Weights: `400`, `500`, `600`).
- **Monospace / Terminal:** `JetBrains Mono` (or system `Consolas` / `Courier New` fallback).
- **Offline Font Handling:** Bundle local `.woff2` files in `engine/fonts/` (or provide a one-time setup script to download them) so headless Chromium never blocks on external network requests.

### Surface & Paper Realism
- **Tabletop Grain:** Full-viewport subtle noise overlay (`opacity: 0.035`, `mix-blend-mode: overlay`) using an inline SVG `<feTurbulence>` filter so gradients never band in H.264 compression.
- **Paper-Fiber Texture:** Every `torn_paper`, `sticker`, and `clipping` element must include a procedural fine paper-grain overlay (`mix-blend-mode: multiply`, `opacity: 0.18`) so whites look like physical matte cardstock, never glowing screen pixels.

---

## 3. Target Local Tech Stack & Dependencies

- **OS:** Windows 11 (cross-platform compatible with macOS/Linux).
- **Python:** Python `3.12+`
- **Browser Frame Renderer:** `playwright` (headless Chromium at exact `1920×1080` viewport, `device_scale_factor=1`).
- **Video Encoder & Audio Muxer:** `ffmpeg` (must be available in system `PATH`).
  - Video codec: `libx264`, `-pix_fmt yuv420p`, `-crf 18`, `-preset slow` (or `-preset ultrafast -crf 24` in `--draft` mode).
  - Audio codec: `aac`, `-b:a 192k`, `48000 Hz` stereo.
- **Procedural Foley Synthesizer:** `numpy` + Python standard `wave` module (optional `scipy.signal` for cleaner bandpass/lowpass filtering).
- **Renderer Frontend:** Vanilla HTML5 + CSS3 3D Transforms + Inline SVG + Canvas (zero npm/Node.js build step required).

---

## 4. Required Directory Structure & CLI Specification

```text
tabletopx-engine/
├── engine/
│   ├── fonts/                     # Local .woff2 fonts (Montserrat, Inter, JetBrains Mono)
│   ├── sfx/                       # Auto-generated or custom .wav foley library
│   ├── renderer.html              # Deterministic 2.5D tabletop renderer + interactive --live UI
│   ├── motion.js                  # Pure throw/place/slide/coin/conveyor motion and shadow poses
│   ├── renderer.js                # Camera rig, SVG torn-paper generator, applies motion.js poses
│   ├── styles.css                 # Matte-dark studio lighting, grain, typography, card styles
│   ├── foley_synth.py             # Synthesizes dry paper_slap, card_thud, marker_swipe, mouse_click, soft_whoosh
│   └── render.py                  # Main CLI: Playwright frame pipe -> FFmpeg MP4 + audio mix
├── episodes/
│   └── ep01_opening_preview/
│       ├── storyboard.json        # Built-in 10-second Episode 1 opening preview
│       └── assets/                # Episode-specific PNGs / SVGs / optional voiceover.wav
├── requirements.txt               # playwright, numpy, scipy
└── README.md                      # Installation, Playwright browser install, and CLI examples
```

### CLI Interface (`engine/render.py`)
```bash
# 1. Full production render (1920x1080 @ 60fps, CRF 18, with procedural foley)
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --out episodes/ep01_opening_preview/preview.mp4

# 2. Fast draft render (1280x720 @ 30fps, ultrafast preset)
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --out episodes/ep01_opening_preview/draft.mp4 --draft

# 3. Interactive live preview in local browser (timeline scrubber, play/pause, frame counter, hot-reload)
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --live

# 4. Render specific keyframe PNGs for visual QA without encoding video
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --keyframes 1.5,4.5,7.6 --out-dir episodes/ep01_opening_preview/qa/

# 5. Optional voiceover track muxing (mixed at 0 dB while foley sits at -18 dB to -22 dB)
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --voiceover episodes/ep01_opening_preview/vo.wav --out episodes/ep01_opening_preview/final.mp4
```

---

## 5. Deterministic Rendering & 2.5D Camera Architecture

### 5.1 Virtual Clock Mandate (Zero Frame Drift)
- **NEVER** use CSS `@keyframes`, CSS `transition`, `setTimeout`, or `performance.now()` to drive animation state during capture.
- Expose a global synchronous function:
  ```javascript
  window.__renderFrame(frameIndex, fps)
  ```
- Compute exact virtual time: `const t = frameIndex / fps;`.
- Every camera position, Z-drop transform, contact shadow, SVG `stroke-dashoffset`, highlighter `clip-path`, and autonomous cursor coordinate must be a **pure mathematical function of `t`**.

### 5.2 World Canvas & 2.5D Camera Rig
- **World Container (`#world`):** `8000px × 4000px` positioned inside a `1920×1080` `#viewport` (`overflow: hidden; perspective: 1400px;`).
- **Camera Transform:** Given interpolated camera state `{ x, y, zoom, rotateZ }` at time `t`:
  - Center the world coordinate `(x, y)` precisely at the viewport center `(960, 540)`:
  ```css
  transform: translate3d(960px, 540px, 0) scale(${zoom}) rotateZ(${rotateZ}deg) translate3d(${-x}px, ${-y}px, 0);
  transform-origin: 0 0;
  ```
- **Camera Keyframe Interpolation:**
  - Keyframes are sorted by `t`. Between `kf[i]` and `kf[i+1]`, compute normalized progress `u = clamp((t - kf[i].t) / (kf[i+1].t - kf[i].t), 0, 1)`.
  - Apply easing (default: `easeOutQuint(u) = 1 - Math.pow(1 - u, 5)` or custom cubic-bezier `(0.22, 1, 0.36, 1)`).

### 5.3 Layering Hierarchy (Strict Z-Order)
Inside `#world`, render these stacked layers:
1. **Layer 0 (`#layer-table`):** Surface, grid, grain and corner marks.
2. **Layer 1 (`#layer-underlays`):** Flat table-painted SVG graphics, under all shadows and paper.
3. **Layer 2 (`#layer-items`):** Shadow and item pairs in landing order (see 6.2), plus cursors.
4. **Layer 3 (`#layer-hud`, viewport-locked outside `#world`):** Vignette and optional watermark.

---

## 6. Component & Physics Specifications (Inch-by-Inch)

### 6.1 Paper Motion (throw, place, slide, coin toss)
The reference implementation is `engine/motion.js`. All values are pure functions of `t`.

Each item takes an `enter` object: `{ "style", "duration", "from": [dx, dy], "height", "spin", "flex" }`. Only `style` is normally needed.

| Style | Duration | Behaviour | Use for |
| :--- | :--- | :--- | :--- |
| `throw` (default) | `0.38s` | Flies in from off-frame, rotating and curling, then lands flat | Labels, price tags, headlines |
| `place` | `0.30s` | Short lowering move, as if set down by hand | Clippings, large cards |
| `slide` | `0.45s` | Skims along the surface | Strips, documents |
| `coin` | `0.55s` | Arcs and flips, ends face up | Coins, tokens |

- **Landing:** decelerate and stop. No bounce.
- **Paper flex:** `bend` peaks mid-flight and is zero on landing. Draw bending cards as 10 vertical strips using `strips()`.
- **Height:** show it with position, scale and shadow. Do not use `translateZ` or `preserve-3d` for stacking.
- **Moves after landing:** `moves: [{ "at", "duration", "x", "y", "rz" }]`, eased in and out.
- **Coin piles:** `coinPile()` staggers coins by `0.06s` with seeded resting spots.
- **Conveyor:** `ride()` carries an item and its shadow around a loop.
- **Pacing:** leave at least `0.3s` between one landing and the next headline's entry. Coins within a pile may overlap.

### 6.2 Contact Shadow
The shadow is a separate element with the item's own outline (torn edge included), placed on the point of the table below the paper.
- In the air: far from the paper, soft (`blur` up to about `37px`) and faint (`0.2`). It may appear before the paper enters the frame.
- On landing: offset `3px, 5px`, `blur 6px`, `opacity 0.6`.
- The paper and shadow converge as the paper falls.
- **A falling item's shadow must darken the cards already under it.** Draw in the order `shadow 1, item 1, shadow 2, item 2`, sorted by landing time. An airborne item is always on top.

### 6.3 Component Types

#### A. `torn_paper`
- **Procedural Jagged Edge:** Use a deterministic PRNG seeded by `item.id` to generate an SVG `<clipPath>` (or `<polygon>`) around the card perimeter with organic micro-tears along the left/right (or all 4) edges (amplitude `3px–7px`, step `6px–12px`).
- **Variants:** `light` (`#F4F1EA` fill, `#111114` ink), `crimson` (`#E11D2E` fill, `#F4F1EA` ink), `dark` (`#1A1A20` fill, `#F4F1EA` ink).
- **Optional Top Label:** Small uppercase crimson or muted kicker above the main bold headline.

#### B. `sticker`
- Wraps any custom PNG (`src`) or built-in SVG preset (e.g., `chat_box`, `cursor_icon`, `office_chair`) with an `8px` matte white (`#F4F1EA`) die-cut outline using SVG `<feMorphology operator="dilate" radius="8">` + `<feFlood flood-color="#F4F1EA">` + `<feComposite>`.
- Overlays subtle paper grain so icons feel printed and cut out.

#### C. `clipping`
- Editorial news/report card (`#F4F1EA` background, subtle thin top/bottom hairline rules, optional source header like `REPORT // 2026`).
- Supports inline `<span data-hl="id">target phrase</span>` segments that can be swept by `highlight` actions.

#### D. `terminal_card`
- Matte charcoal (`#141418`) card with `1.5px` crimson border (`#E11D2E`), subtle crimson box-shadow glow, dark header bar with 3 minimal dots.
- Supports stacked `pills` (e.g., `BOOKED`, `NEGOTIATED`, `DEPLOYED`) that transition from muted charcoal to glowing crimson-checked state at specified `activate_at` timestamps.
- Supports an **Autonomous Cursor** (`cursor_path` keyframes: `[{ t, x, y, click }]`) rendered as a crisp glowing crimson pointer that glides between pills and triggers a brief `scale(0.85)` click pulse + `mouse_click` SFX.

#### E. Under-Layer Surface Graphics (`underlays`)
- **`arrow` / `path`:** SVG `<path>` drawn flat on `#layer-underlays` with `stroke-dasharray` / `stroke-dashoffset` animated deterministically from `enter_at` to `enter_at + duration`. Supports arrowheads (`<marker>`).
- **`rings`:** Concentric expanding circles painted flat on the table (`stroke: #E11D2E`), pulsing outward with fading opacity.

#### F. `highlight` Action
- Targets a `data-hl` span inside a `clipping` or `torn_paper` card.
- Animates a translucent crimson (`rgba(225, 29, 46, 0.38)`) or amber marker bar from `width: 0%` to `100%` over `duration` (default `0.35s`, `easeOutCubic`), with `mix-blend-mode: multiply` and a slight `-0.8deg` hand-drawn skew.

---

## 7. Procedural Foley & Audio Mixing (`engine/foley_synth.py`)

If custom `.wav` files are not found in `engine/sfx/`, `foley_synth.py` must procedurally generate clean, dry, realistic `48kHz 16-bit mono` WAVs:
1. **`paper_slap.wav` (~120ms):** Short burst of bandpass-filtered white noise (`800Hz–4500Hz`) with a sharp `4ms` attack and fast exponential decay (`tau = 25ms`), layered with a faint `140Hz` low-end desk tap.
2. **`card_thud.wav` (~140ms):** Soft low-passed noise (`200Hz–1200Hz`) + damped `110Hz -> 65Hz` sine pitch-drop for heavier cardstock/terminal cards.
3. **`marker_swipe.wav` (~320ms):** Bandpass-filtered noise (`1200Hz–3200Hz`) with gentle `40ms` fade-in/out mimicking a felt-tip highlighter gliding across matte paper.
4. **`mouse_click.wav` (~45ms):** Crisp `2ms` high-frequency transient (`3500Hz–7000Hz`) followed by a `15ms` quiet release click.
5. **`soft_whoosh.wav` (~550ms):** Smooth low-pass swept pink noise (`180Hz -> 650Hz -> 220Hz`) for subtle camera pans.

**Auto-Sync Mixing in `render.py`:**
- Play each landing sound at `enter_at + duration` (the landing frame), not at `enter_at`.
- Parse every landing time, `click`, `highlight`, and camera-pan `sfx` trigger from `storyboard.json`.
- Build an FFmpeg `filter_complex` using `adelay` (in milliseconds) and `volume` (`-18dB` to `-22dB` for foley; `0dB` for optional `--voiceover`) and `amix=inputs=N:normalize=0`.

---

## 8. Built-In 10-Second Demo: `episodes/ep01_opening_preview/storyboard.json`

Pre-populate this exact 10.0-second Episode 1 opening shot (**"The Year AI Stopped Talking and Started Acting"**):

```json
{
  "meta": {
    "title": "EP01 Opening Preview - Agentic AI",
    "width": 1920,
    "height": 1080,
    "fps": 60,
    "duration": 10.0,
    "world_width": 8000,
    "world_height": 4000,
    "watermark": "ᴏᴜᴛ ᴏғ ᴛʜᴇ 𝑥 ʙᴏx"
  },
  "theme": {
    "name": "out_of_the_x_box",
    "table_base": "#080709",
    "table_spotlight": "#141418",
    "accent_crimson": "#E11D2E",
    "paper_light": "#F4F1EA",
    "paper_dark": "#141418"
  },
  "camera": [
    { "t": 0.0, "x": 1200, "y": 1000, "zoom": 1.05, "rotateZ": 0.0 },
    { "t": 2.6, "x": 1200, "y": 1000, "zoom": 1.05, "rotateZ": 0.0 },
    { "t": 3.3, "x": 2600, "y": 1000, "zoom": 1.02, "rotateZ": 0.4, "sfx": "soft_whoosh" },
    { "t": 5.6, "x": 2600, "y": 1000, "zoom": 1.02, "rotateZ": 0.4 },
    { "t": 6.25, "x": 3600, "y": 1550, "zoom": 1.06, "rotateZ": -0.3, "sfx": "soft_whoosh" },
    { "t": 8.0, "x": 3600, "y": 1550, "zoom": 1.06, "rotateZ": -0.3 },
    { "t": 9.2, "x": 2450, "y": 1250, "zoom": 0.56, "rotateZ": 0.0, "sfx": "soft_whoosh" },
    { "t": 10.0, "x": 2450, "y": 1250, "zoom": 0.55, "rotateZ": 0.0 }
  ],
  "underlays": [
    {
      "id": "arrow_shift",
      "type": "arrow",
      "d": "M 1580 1000 C 1850 960, 2020 1040, 2240 1000",
      "color": "#E11D2E",
      "stroke_width": 6,
      "dashed": true,
      "enter_at": 2.6,
      "duration": 0.65
    },
    {
      "id": "arrow_twist",
      "type": "arrow",
      "d": "M 2940 1080 C 3150 1180, 3220 1350, 3360 1440",
      "color": "#E11D2E",
      "stroke_width": 6,
      "dashed": true,
      "enter_at": 5.6,
      "duration": 0.55
    },
    {
      "id": "pulse_x",
      "type": "rings",
      "x": 2450,
      "y": 1250,
      "max_radius": 620,
      "count": 3,
      "color": "#E11D2E",
      "enter_at": 8.1,
      "duration": 1.9
    }
  ],
  "items": [
    {
      "id": "card_2023",
      "type": "torn_paper",
      "variant": "light",
      "x": 1200,
      "y": 870,
      "width": 640,
      "label": "2023 – 2025",
      "headline": "AI ONLY TALKED.",
      "rest_rotate": -1.8,
      "enter_at": 0.3,
      "enter": { "style": "throw" },
      "sfx": "paper_slap"
    },
    {
      "id": "sticker_chat",
      "type": "sticker",
      "preset": "chat_box",
      "x": 1200,
      "y": 1140,
      "width": 480,
      "rest_rotate": 2.1,
      "enter_at": 1.2,
      "enter": { "style": "place" },
      "sfx": "card_thud"
    },
    {
      "id": "card_agentic",
      "type": "terminal_card",
      "x": 2600,
      "y": 1000,
      "width": 600,
      "title": "AGENTIC_RUNNER // 2026",
      "rest_rotate": 1.2,
      "enter_at": 3.2,
      "enter": { "style": "place" },
      "sfx": "card_thud",
      "pills": [
        { "id": "p1", "text": "BOOKED", "activate_at": 3.85 },
        { "id": "p2", "text": "NEGOTIATED", "activate_at": 4.45 },
        { "id": "p3", "text": "DEPLOYED", "activate_at": 5.05 }
      ],
      "cursor_path": [
        { "t": 3.55, "x": 480, "y": 290, "click": false },
        { "t": 3.85, "x": 300, "y": 115, "click": true },
        { "t": 4.45, "x": 300, "y": 185, "click": true },
        { "t": 5.05, "x": 300, "y": 255, "click": true }
      ]
    },
    {
      "id": "clip_80pct",
      "type": "clipping",
      "x": 3600,
      "y": 1460,
      "width": 660,
      "source": "WORKFORCE BRIEF // 2026",
      "html": "Entry-level tasks: <span data-hl='hl_80'>80% AUTOMATED.</span>",
      "rest_rotate": -1.4,
      "enter_at": 6.1,
      "enter": { "style": "place" },
      "sfx": "paper_slap"
    },
    {
      "id": "strip_stopped",
      "type": "torn_paper",
      "variant": "crimson",
      "x": 3600,
      "y": 1680,
      "width": 620,
      "headline": "IT STOPPED ASKING.",
      "rest_rotate": 2.0,
      "enter_at": 7.2,
      "enter": { "style": "throw" },
      "sfx": "paper_slap"
    }
  ],
  "actions": [
    {
      "type": "highlight",
      "target_id": "hl_80",
      "color": "rgba(225, 29, 46, 0.38)",
      "enter_at": 6.7,
      "duration": 0.35,
      "sfx": "marker_swipe"
    }
  ]
}
```

---

## 9. Verification & Quality Assurance Checklist

Before finishing implementation, the build agent must verify all of the following end-to-end:
1. **Foley Synthesis Check:** Run `python engine/foley_synth.py` and confirm all 5 `.wav` files exist in `engine/sfx/` with non-zero duration and no clipping.
2. **Keyframe Visual QA:** Render PNGs at `t=1.5s`, `t=4.5s`, `t=7.6s`, and `t=9.5s`. Inspect to confirm:
   - Crisp jagged torn-paper edges and subtle paper grain.
   - Tight contact shadows directly beneath landed cards.
   - At mid-flight, paper and shadow are clearly apart; on the landing frame they meet.
   - A falling card's shadow crosses the cards below it.
   - Each landing sound starts on the landing frame.
   - Underlay arrows and pulse rings render *behind* cards and shadows.
   - No clipped text or exposed world edges at `zoom: 0.55`.
3. **Full MP4 Render:** Run the full `1920×1080 @ 60fps` CLI command to produce `episodes/ep01_opening_preview/preview.mp4` and verify via `ffprobe` that the output is `10.0s`, `60fps`, `yuv420p`, with an active `aac` audio stream.