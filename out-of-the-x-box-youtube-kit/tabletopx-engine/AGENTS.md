# TabletopX — Antigravity Offline Engine Instructions

**Single Source of Truth:** `out-of-the-x-box-youtube-kit/tabletopx-engine/`

Copy `out-of-the-x-box-youtube-kit/tabletopx-engine/` straight to your Windows 11 workspace and run everything locally and offline with Python + Playwright + FFmpeg. There is **no** React build, **no** npm runtime dependency, and **no** Gemini/cloud API in this engine.

## Operating Modes & Episode Inputs
Every new episode lives in `episodes/<name>/`:
- **Mode 1 — Fully Automated (`--mode auto`):** `input/voiceover.wav` and `input/script.ssml` are **required** (`validate --mode auto` reports **ERROR** if missing). Uses procedural visuals from the 67-plugin / 500-preset catalog.
- **Mode 2 — Semi-Automated (`--mode semi`):** `input/voiceover.wav` and `input/script.ssml` are **required**. Supply local screenshots, images, PDFs, saved HTML, audio, or video in `input/`, run `ingest-media` to record SHA-256 hashes + `media/SOURCES.md` + `media/beat_mapping.json`, approve/reject uncertain matches, and fall back to procedural animation where unmapped.
- **Preview Mode (`--mode preview`, default for sample fixtures):** Missing voiceover/SSML emit **WARN**ings so silent previews like `ep01_opening_preview` render cleanly.
- `input/voiceover.wav` — Track 1 master narration (Telugu voiceover default in production).
- `input/script.ssml` — Master script with `<mark name="..."/>` beat cues. **Never** rely on global proportional scaling (`scale = wav_dur / raw_dur`) or blind `silencedetect` gap-guessing for final voiceover sync: for real voiceovers, verify spoken phrase timestamps per chunk via `read_file` on the WAV (see `.agents/skills/tabletopx-chunk-production/SKILL.md`).
- Optional supporting media in `input/` or `media/` (`PNG`, `JPG`, `WebP`, `SVG`, `MP4`, `MOV`, `WebM`, `MKV`, `AVI`, `M4V`, `PDF`, `HTML`, `WAV`, `MP3`, `M4A`, `OGG`, `FLAC`).

## 3-Tier Visual Priority & Fallback Rules
1. **Priority 1 — User Input First:** Every image, screenshot, document, or video clip placed in `episodes/<name>/input/` or `media/` must be prioritized first and mapped to its matching spoken beat.
2. **Priority 2 — Optional Explicit URL Intake (`ingest-media --fetch-url` Only):** When an episode benefits from real-world reference photos, filings, or charts not supplied by the user, capture them explicitly via `python engine/cli.py ingest-media --episode episodes/<name> --fetch-url <url>`. Files are saved **locally** inside `episodes/<name>/media/` with SHA-256 hash, license status, and attribution in `media/SOURCES.md` and `media/manifest.json`. Both `validate.py` and `render.py` **reject** remote `http://`/`https://`/`ftp://` URLs and never call the network.
3. **Priority 3 — Full Procedural Fallback (67 Engines · 500 Presets):** If no external media exists for a beat, build rich documentary visuals strictly from the **67 self-registering parametric engines** and **500 curated omni-topic presets** inside `engine/plugins/`.
   - **Fast Two-Pass AI Selection:** Scan the compact **`engine/plugins/catalog_index.json`** (`{ id, engine, variant, category, beatPurpose, moodAffinity, tags, oneLineSummary }`) against the episode's SSML narration and mood comments in a single pass first. Then read full `propsSchema` and defaults from `engine/plugins/catalog.json` **only** for the 15–25 animations chosen for that episode.
   - Balanced across all 7 live omni-topic pillars for **ᴏᴜᴛ ᴏғ ᴛʜᴇ 𝑥 ʙᴏx**: `data_finance` (70), `digital_social` (70), `editorial_paper` (80), `time_spatial` (70), `systems_metaphors` (80), `hooks_callouts` (70), `user_media` (60).
   - Categories 8 & 9 (`science_history_objects`, `narrative_psychology`) are registered in `engine/plugins/registry.js` and `TOP_100_ROADMAP.json` as upcoming concept slots (no separate new engines required yet).

## Offline Vendor & Icon Bridge (`engine/vendor/`)
- Loaded automatically in `renderer.html` and `preview.html` via `engine/vendor/vendors.js` (`window.TabletopVendors`) with zero CDN links or runtime network calls.
- Bundles offline `icons-core.json` (Iconify `prefix:name` format across `lucide`, `tabler`, `ph`, `mdi`, `simple-icons`, `circle-flags`) and compact GeoJSON baselines (`maps/world-110m.json`, `maps/india-states.json`).
- Optional heavy UMD bundles (`lucide`, `d3-geo`, `topojson-client`, `katex` + `.woff2` fonts, `roughjs`, `lottie-web`, `chart.js`) are hydrated locally on Windows 11 via `fetch-vendors`.

## Editorial, Language & Visual Direction Rules
- **Audio/Text Split:** Telugu voiceover on Track 1; crisp English on-screen card headlines, numbers, and exported English captions (`.en.srt` + `.chapters.txt`, auto-exported on every render).
- **2D/3D Tabletop Choreography, Signature Paper Baseline & Exploration:**
  - Move across a true 2D canvas (right, up-right, diagonal, pullback, and callback-pans) with **`>= 800px` clear margin** between clusters and crisp **`0.7–1.2s` `whip_pan` / `curved_arc_pan`** transitions. Keep world canvases as compact 2D grids **`<= 8192px` wide/tall** (avoid 1D strips past `8192px`, where Chromium software compositing can silently drop items).
  - **Baseline Paper Craft (Single Source of Truth):** Default `meta.tableTilt: 10` (`rotateX` inside `perspective: 1400px`, `#layer-table` `600px` bleed), subtle `40%` resting shadow (`opacity: 0.27`, `blur: 4.2px`, `(+4, +6)px`), non-uniform raw-pulp white tear lip (`lipBase: 3.2` colored / `1.6` light; `~30–40%` bare-rip `0px` white, clipped to `pair.outer`), and `style: "torn_clipping"` (tight crop + `published`/`readTime` + inline link icon).
  - **Ultimate Signature Baseline — Close-Up Tabletop + `feather_drop` Silk Final:**
    - **Close-Up Framing ("Sit Close to the Data"):** Default hero clusters to **`zoom: 1.28–1.38×`** with subtle `driftMode: "handheld"` breathing and purposeful overlapping layering (~75–85% frame fill) — never scatter tiny isolated items in empty black voids.
    - **`feather_drop` (alias `feather_camera_drop`, default `duration: 2.8–3.6s`):** Use as the primary signature entrance (`engine/motion.js`). Auto-computes off-screen entry (`autoOffY = -(baseY + halfH * startScale + 36)`) at lens-fill scale (`3.2–5.2×`), continuous C∞ cosine-power altitude retreat (`6.5px → 0px` bokeh), and liquid-silk **single-edge calm sea-wave settle** (`rz = rest`, `inOutSine` onset from `0.00`, `1.45` swells, `e^{-2.15v}` damping) with exact kinematic-matched **`#7A879E`** shadow (`dynamicShadow: true` auto-enabled even on `hasOwnShadow` plugins like `stopwatch_precision`).
    - **Pure Matte Obsidian Desk:** Keep `.table-texture` desaturated (`filter: grayscale(1) contrast(1.05); opacity: .06;`) so `out_of_the_x_box` stays true `#080709` with zero green/teal tint.
    - **Glass-Smooth Airborne Paper Bow:** Paper/cardstock entrances (straight-edged tags, cards, clippings) bend smoothly in mid-air before flattening on landing. Keep `ensureBendPool` in `engine/renderer.js` at **`24` strips** with parabolic `translateY` + exact analytical tangent **`skewY`** (`atan(-4 * bowAmp * u / width)`) — never drop below `24` strips on straight-edged shapes (avoids visible stair-stepping).
    - **Die-Cut White Sticker Borders:** Give physical prop cutouts (`price_tag_drop`, `stopwatch_precision`, tags, stickers) a crisp white die-cut border (`8–10px` `#FFFFFF` or `url(#stickerOutline)`) so silhouettes pop cleanly off matte obsidian in close-up framing.
    - **Non-Rectangular Shadow Silhouette Lock (`needsDomClone`):** Whenever adding a non-rectangular die-cut plugin (pointed tag, circle, polygon, or punched eyelet hole), add its ID to `needsDomClone` in `engine/renderer.js` so its `#7A879E` shadow clones the exact silhouette rather than falling back to a rectangular `.shadow-box`.
    - **Hero `lensCover: true` Hand-Off-Lens Signature (`engine/motion.js`):** Reserve `feather_drop` with **`lensCover: true`** for **2–3 true hero moments per chunk** — starts dead-center over the **active camera `(camX, camY)`** at `100%+` screen-hiding scale (completely covering the desk like a hand over the lens), pulls slowly from `16px` low-focus bokeh to sharp focus (`lensHang: 0.85`, `approachEnd: 0.64`) with our 24-strip parabolic U-bow and liquid-silk single-edge settle. Keep `entryCam` camera-relative (never hardcode `960, 540`) and keep `bendable` auto-enabled for `feather_drop`.
    - **Anti-Repetition Physics Rotation:** Never spam the same drop back-to-back or make every item `lensCover: true`. Blend the full tactile physics palette across beats: edge-entry `feather_drop`, Newton-cooling single-corner `air_glide`, curved `z_drop`, `unroll` (`endCurl: 0.2`), gentle `place`/`slide_in`/`tape_down`, `coin`, and `stamp` — paired with subtle sway, `breeze: true`, and gentle `ripple` settles.
    - **Living Breathing Camera Zoom (In & Out Slowly):** Never stay locked on one flat zoom level. Hold close-ups at **`1.48–1.72×`** with gentle continuous drags (`40–85px`), **slowly zoom in (`1.72–1.85×`)** onto key numbers/evidence/quotes, then **slowly zoom back out (`1.32–1.42×`)** to reveal the surrounding tabletop context before calmly gliding (`2.2–2.5s`) along subtle `underlays` route lines. Keep **`0` unintended overlaps** and retire non-context props cleanly via `fade`/`slide_out`/`drop`.
    - **Highly Animative Mixed Documentary Desk:** Never repeat monotonous `left | right` cutout sticker pairs. Blend real TabletopX plugins (`stopwatch_precision`, `price_tag_drop`, `notification_stack`, `stamp_seal_badge`, `chat_thread_bubbles`, etc.) with select hero cutouts, varied entry corners (`top_left`, `top_right`, `bottom_left`, `bottom_right`, `top`), `breeze: true`, and composable `kinetics` (`parallax`, `impact`, `pulse`, `ripple`).
  - **Signature Option & Entrance Variety:** Overhead zoom-camera drop (`y = baseY - 240px` above, `scale: 1.44–1.58`, soft fade-in, converging shadow) + pixel-locked anchored single-corner Newton-cooling settle (`air_glide` `5.10s`, `z_drop` `5.30s`, `slow_drop` `5.80s`; `approachEnd: 0.44`, `0.00px` outer drift, `0.30–0.48°` lift, zero perpetual wobble) is **one signature option/default** — freely blend it with harmonized calm-speed entrances (`place` `2.00s`, `slide_in` `1.95s`, `slide` `1.85s`, `tape_down` `1.80s`, `unroll` `1.75s`, `throw` `1.55s`, `coin` `1.35s`, `pop` `1.20s`, `stamp` `1.10s`, `slam` `1.05s`, all soft-fading via `coolApproach`/`paperFlow` — never place 3 consecutive items with the same `enter.style`, and avoid repeating the same plugin `type` on consecutive beats).
  - **Active Exploration, Zero-Dust & Ledger Rules (Single Source of Truth):**
    1. **Never Collapse to 1–2 Approved Moves:** Keep the overhead zoom-camera drop + Newton-cooling settle as *one* signature default — never an absolute "always / never" ban on other entrances.
    2. **Active Test-and-Approve Loop:** Actively pull `untested` or `partially_working` plugins and animations on fitting beats, render quick `720p30` proofs, ask targeted feedback questions, fix issues, and move them through `untested` → `partially_working` / `fully_working` → `in_review` → `approved` (or `rejected`). Never use `not_working` or `rejected` items in final episodes.
    3. **Zero-Dust Plugin Quota:** Every episode storyboard MUST cast **3–5 plugins with `use_count == 0`** (or lowest counts in `episodes/usage_ledger.json`) matched naturally to the script's metaphors.
    4. **2-Episode Cooldown & 70/20/10 Balance:** Lead hero plugins/transitions from Episode N cannot lead Episode N+1. Balance every episode at **~70% calm foundation, ~20% contextual accents, ~10% hero showstoppers** (max 1–2 per episode).
    5. **Auto-Update Ledger:** After every proof test or finished episode, update `test_status`, `approval_status`, `use_count`, `last_used_episode`, and `notes` in `episodes/usage_ledger.json` and run `python engine/build_usage_ledger.py` to regenerate `docs/TABLETOPX_MANIFEST.md`.
  - **Flexible Pacing & Highlight Zoom:** Default to calm, breathing choreography — give **reveal beats** the stage solo and drag animations softly across quiet narration/air gaps. Use overlapping/pre-rolled multiplexing *only* when the topic demands simultaneous context or dense narration (minor sync gaps are fine and refined per episode). Default `#FACC15` highlight sweep is **`1.05s`** with optional **`1.045×` focus zoom** (auto-suppressed in `renderer.js` whenever the camera is already panning `> 25px` or zooming `> 0.015` on that beat).
- **Procedural Richness, 4K Macro Evidence & Quality Gates (No Slideshows):**
  - **4K Macro-Evidence Rule:** Important facts require **`>= 1800px` wide (target 4K retina, `device_scale_factor=2–3`) tight element captures** (headline + timestamp OR 1–2 punchline sentences — never full `1600px` abstracts shrunk tiny!). If any source cannot be captured cleanly at high resolution, **stop and ask the user for the image**. Present every hero proof with the 4-step beat: **establish → camera zoom `1.40–1.85×` → slow `1.35–1.60s` `#FACC15` highlight sweep + `sketch_annotation` draw-on → quiet hold & pull back**.
  - **High-Craft Variety Quota:** Every `~2 min` hook/segment MUST use **`>= 22` distinct engines** and never skip matching bespoke hero plugins (e.g., `vault_key_lock_turn`). Never stay stuck on a flat `0.98–1.06` camera zoom.
  - **Signature Brand Frame Lock:** Always preserve `.desk-horizon-stripe`, legible bottom-left `OUT OF THE 𝑥 BOX` lockup, and the opening brand reveal unless explicitly asked otherwise.
  - Use **only** the classic transparent `OUT OF THE 𝑥 BOX` watermark with italic curved serif `𝑥` — no dark pill box, no mini icon, and no right-side `EP01 // XX` beat tag.
- **Proof Annotation & Connector Locks:** Never place red circles overlapping text — use `sketch_annotation` `shape: "straight_underline"` (`#E11D2E`) directly beneath key numbers/words, verified pixel-exact against rendered text baselines via `read_file` (+ Pillow row check when needed). Never draw curved jumping `u_path_*` connector lines between screen regions.
- **BGM Mood Lock:** Prefer `mood: "calm"` (`narration_quiet.wav`) for investigative documentary hooks and closings; avoid `mood: "reveal"` (`discovery_pulse.wav`).
- **Hero Paper-Drop Audit Gate (`ex2` Bible):** Every hero paper layout using `air_glide` (`5.10s`), `z_drop` (`5.30s`), or `slow_drop` (`5.80s`) must have `alive >= drop_dur + 0.8s` and a **still tilted camera during descent** (`drop_cam_dz <= 0.04`, `dp <= 30px`) before starting any macro zoom.
  - Never replace procedural animation plugins with static full-screen PDF/image slide decks, and never bloat narration with `40s+` of silent slide holds (show documents *while* narrating; cap added breathing pauses at `<= 10–12s` total across an 8-minute episode, spliced only at silence midpoints).
  - When bespoke paper cutouts exist in `media/cutouts/`, audit that **100% of cutouts** are placed on their spoken cue words — **without** adding duplicate external cutouts around composite plugins (e.g., `vault_key_lock_turn`) that already render those PNGs internally.
  - Use `fullbleed_video_cutaway` (`noFrame: true, noScrim: true, staticZoom: true`) for full-bleed brand lockups and YouTube end screens — never `die_cut_sticker_frame` (which clamps size and adds a white sticker outline).
  - Strip audio (`-an`) and crop out burned-in captions on external B-roll loops (`tabletop_video_card` with `object-fit: contain`), and mask corner AI watermarks/sparkles on imported slides and brand PNGs.
- **Exact Default Theme Lock (`out_of_the_x_box`):**
  - Matte obsidian `#080709`
  - Matte charcoal `#141418`
  - Glowing crimson `#E11D2E`
  - Crisp white `#FFFFFF`
  - Spider-silk silver `#D0D4DC` with faint grid seams and subtle ghosted corner web / italic `𝑥` accents.
  - Keep slate-teal and amber exclusively inside the separate `slate_newsroom` theme.
- **Scene-Reactive Audio Mixing:**
  - Track 1: `voiceover.wav` normalized to `-14 LUFS`.
  - Track 2: Restrained documentary mood BGM from `audio/bgm/{tension,mystery,analytical,reveal,calm}/` (overrideable with `--audio-root <path>`) with `2.0s` crossfades, `4.8 kHz` low-pass warmth, `-18 dB` ceiling in silent gaps, and smooth sidechain ducking to `~-32 to -34 dB` under speech so music never competes with narration. Chapters without a track emit **timed silence** to preserve chapter alignment.
  - Track 3: Restrained foley bus (`sfx_mode: "sparse"` default, `>= 4s` cooldown, `-24 dB` mix — never slap/whoosh every card or camera pan).
  - Track 4: Optional `chapter_stinger.wav` cues, camera whooshes, and subtle room tone (`-32 dB`) from `audio/room_tone/`.
- **Fast-Seek Video Prep:** Always normalize user-supplied or fetched video clips to CFR 60fps H.264 `yuv420p` with `-g 15` keyframes via `prep-media` so Playwright's async `<video>` `currentTime` seek barrier stays fast and frame-accurate.

## CLI Workflow (Run Inside `tabletopx-engine/`)
```powershell
python engine/cli.py new-episode my_ep
python engine/cli.py parse-ssml --ssml episodes/my_ep/input/script.ssml --voiceover episodes/my_ep/input/voiceover.wav --out episodes/my_ep/episode.json
python engine/cli.py prep-media --episode episodes/my_ep
python engine/cli.py ingest-media --episode episodes/my_ep
python engine/cli.py ingest-media --episode episodes/my_ep --fetch-url https://example.com/ref.jpg --license "CC BY 4.0" --attribution "Source"
python engine/cli.py ingest-media --episode episodes/my_ep --approve asset_001=ch01_hook
python engine/cli.py direct --episode episodes/my_ep --mode auto
python engine/cli.py direct --episode episodes/my_ep --mode auto --resnap-only
python engine/cli.py direct --episode episodes/my_ep --mode semi --commit
python engine/cli.py remove-bg episodes/my_ep/input/subject.png --out episodes/my_ep/media/subject_cutout.png
python engine/cli.py extract-docs episodes/my_ep/input/filing.pdf --out episodes/my_ep/media/notes.json
python engine/cli.py search-anim "chokepoint map" --mood tension --category time_spatial --limit 5
python engine/cli.py search-icon "shield" --offline
python engine/cli.py pack-icons episodes/my_ep --icons lucide:shield,circle-flags:in
python engine/cli.py validate episodes/my_ep --mode auto
python engine/cli.py validate episodes/ep01_opening_preview --mode preview
python engine/cli.py export-subs episodes/my_ep/episode.json --out-prefix episodes/my_ep/output/final
python engine/cli.py fetch-vendors --check
python engine/cli.py build-catalog
python engine/cli.py synth-sfx --check
python engine/cli.py render --storyboard episodes/my_ep/episode.json --draft
python engine/cli.py render --storyboard episodes/my_ep/episode.json --voiceover episodes/my_ep/input/voiceover.wav --strict
python engine/cli.py render --storyboard episodes/ep01_opening_preview/storyboard.json --allow-silent-preview
python engine/cli.py studio
python engine/cli.py studio-thumbs
```

`render.py` automatically serves the engine and episode over an ephemeral `127.0.0.1` HTTP port during Chromium capture, awaits `window.__renderFrame()` (fonts + image decodes + active `<video>` `seeked`), and exports matching `.en.srt` + `.chapters.txt` alongside the MP4.

## Adding Animations
Follow `docs/ADDING_ANIMATIONS.md`. Drop a single self-registering `.js` file into `engine/plugins/` and run `python engine/cli.py build-catalog`. Do not hardcode animation types in `renderer.js`, `validate.py`, or `render.py`.
- **Strict `mount()` & `propsSchema` Check:** Every plugin's `mount(ctx)` **must** return `{ node: <HTMLElement>, ... }` (returning `{ root }` mounts invisibly with no error). Before authoring storyboard items, verify exact prop keys in `engine/plugins/catalog.json` or the plugin `.js` source (e.g., `equation`+`steps` vs `lines`, `headline` vs `title` vs `label`) so plugins never fall back to dummy text (`Y = f(x)`), and visually inspect a 4×4 FFmpeg contact sheet via `read_file` before approving any render.

## Low-Turn Production & Exact Parity Rules (Adapted from `nano-code2video`)
Keep TabletopX's resumable `--workers 1 --segment-seconds 10` pipeline, CLI, and 67-plugin architecture intact, while applying these high-leverage workflow habits on every episode and test:
- **Single Setup Probe & Declarative Tables:** Probe environment/RAM/assets in **one** shell call, then express episode beats, camera moves, highlights, and audio slots as compact declarative tables (`SHOTS` / `ITEMS`) inside `build_*.py` rather than duplicated per-act scripts.
- **Exact Frame/Sample Parity & Clean Multi-Chunk Seams:** Compute exact `N_FRAMES = int(round(DUR * FPS))` and `N_SAMPLES = int(round(DUR * SR))`. When stitching multi-chunk MP4s, use a sample-accurate FFmpeg audio `concat` filter (`-c:v copy`, `aac 192k 48kHz 2ch`, `-t <exact_dur>`) instead of raw `-c:a copy` concat to prevent AAC priming DTS warnings and lock **`DRIFT=0.000000s`**.
- **Contact-Sheet Look-Dev (1–2 Focused Passes):** Inspect **ONE** tiled FFmpeg contact sheet (`tile=4x4` or `4x3` drop strip) + targeted 1:1 macro crops *only* for text/underline alignment checks in a single batched turn — never inspect 10+ solo frames across separate turns.
- **One-Call Final QA & Long Waits:** Bundle `ffprobe` + contact-sheet extraction + 1:1 crop into **one** shell command, rely on background reactive completion notifications (no rapid polling), and keep temporary preview/debug scripts strictly in scratch (never committed to `tabletopx-engine/`).
- **Standalone Micro-Films (`24–60s`):** For one-off procedural intros, bumpers, or explainers outside the episode JSON pipeline, use the installed global `nano-code2video` skill (`~/.gemini/config/skills/nano-code2video/SKILL.md`).
- **Permanent EP01 Verified Safeguards:**
  - Always ear-check chunk WAV language via `read_file` before assuming from SRT/filename labels.
  - Keep `sketch_annotation` / `z_index >= 60` in the dedicated top overlay tier (`200000+` in `renderer.js`, above dropping/settled papers, below cutaways/HUD).
  - For dual-language episodes with identical visuals, render `1080p` **once** and remux the second audio track via `-c:v copy` (`0` extra CPU render).
