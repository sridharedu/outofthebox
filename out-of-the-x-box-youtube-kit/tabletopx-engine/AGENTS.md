# TabletopX — Antigravity Offline Engine Instructions

**Single Source of Truth:** `out-of-the-x-box-youtube-kit/tabletopx-engine/`

Copy `out-of-the-x-box-youtube-kit/tabletopx-engine/` straight to your Windows 11 workspace and run everything locally and offline with Python + Playwright + FFmpeg. There is **no** React build, **no** npm runtime dependency, and **no** Gemini/cloud API in this engine.

## Mandatory Episode Inputs
Every new episode lives in `episodes/<name>/`:
- `input/voiceover.wav` — Track 1 master narration (mandatory; Telugu voiceover default).
- `input/script.ssml` — Timed SSML script containing explicit timing comments (`<!-- 00:00.0 - 00:04.2 -->`), timestamps, `<mark name="..."/>`, and `<break time="..."/>` tags (mandatory; **no** Whisper or offline STT required).
- Optional supporting media in `input/` or `media/` (`PNG`, `JPG`, `WebP`, `MP4`, `MOV`, `WebM`).

## 3-Tier Visual Priority & Fallback Rules
1. **Priority 1 — User Input First:** Every image, screenshot, document, or video clip placed in `episodes/<name>/input/` or `media/` must be prioritized first and mapped to its matching spoken beat.
2. **Priority 2 — Optional Online Reference Fetch (Antigravity Only):** When an episode benefits from real-world reference photos, filings, or charts not supplied by the user, Antigravity may fetch them online, save them **locally** inside `episodes/<name>/media/` with source attribution in `media/SOURCES.md`, and reference them via relative paths. The offline renderer itself never calls the network.
3. **Priority 3 — Full Procedural Fallback (50 Engines · 500 Presets):** If no external media exists for a beat, build rich documentary visuals strictly from the **50 self-registering parametric engines** and **500 curated omni-topic presets** inside `engine/plugins/`.
   - **Fast Two-Pass AI Selection:** Scan the compact **`engine/plugins/catalog_index.json`** (`{ id, engine, variant, category, beatPurpose, moodAffinity, tags, oneLineSummary }`) against the episode's SSML narration and mood comments in a single pass first. Then read full `propsSchema` and defaults from `engine/plugins/catalog.json` **only** for the 15–25 animations chosen for that episode.
   - Balanced across all 7 live omni-topic pillars for **ᴏᴜᴛ ᴏғ ᴛʜᴇ 𝑥 ʙᴏx**: `data_finance` (70), `digital_social` (70), `editorial_paper` (80), `time_spatial` (70), `systems_metaphors` (80), `hooks_callouts` (70), `user_media` (60).
   - Categories 8 & 9 (`science_history_objects`, `narrative_psychology`) are registered in `engine/plugins/registry.js` and `TOP_100_ROADMAP.json` as upcoming concept slots (no separate new engines required yet).

## Offline Vendor & Icon Bridge (`engine/vendor/`)
- Loaded automatically in `renderer.html` and `preview.html` via `engine/vendor/vendors.js` (`window.TabletopVendors`) with zero CDN links or runtime network calls.
- Bundles offline `icons-core.json` (Iconify `prefix:name` format across `lucide`, `tabler`, `ph`, `mdi`, `simple-icons`, `circle-flags`) and compact GeoJSON baselines (`maps/world-110m.json`, `maps/india-states.json`).
- Optional heavy UMD bundles (`lucide`, `d3-geo`, `topojson-client`, `katex` + `.woff2` fonts, `roughjs`, `lottie-web`, `chart.js`) are hydrated locally on Windows 11 via `fetch-vendors`.

## Editorial, Language & Visual Direction Rules
- **Audio/Text Split:** Telugu voiceover on Track 1; crisp English on-screen card headlines, numbers, and exported English captions (`.en.srt` + `.chapters.txt`, auto-exported on every render).
- **Seeded Episode DNA & Anti-Repetition:** Every episode uses a seeded serpentine world layout (`new-episode` generates one automatically). **Never** place the same plugin `type` or the same `enter.style` on two consecutive beats.
- **Exact Default Theme Lock (`out_of_the_x_box`):**
  - Matte obsidian `#080709`
  - Matte charcoal `#141418`
  - Glowing crimson `#E11D2E`
  - Crisp white `#FFFFFF`
  - Spider-silk silver `#D0D4DC` with faint grid seams and subtle ghosted corner web / italic `𝑥` accents.
  - Keep slate-teal and amber exclusively inside the separate `slate_newsroom` theme.
- **Scene-Reactive Audio Mixing:**
  - Track 1: `voiceover.wav` normalized to `-14 LUFS`.
  - Track 2: Per-chapter mood BGM from `audio/bgm/{tension,mystery,analytical,reveal,calm}/` with `2.0s` crossfades and sidechain ducking (`-18 to -22 dB` under Track 1).
  - Track 3: Deterministic 11-cue foley bus (`engine/sfx/*.wav`).
  - Track 4: Optional `chapter_stinger.wav` cues, camera whooshes, and subtle room tone (`-32 dB`) from `audio/room_tone/`.
- **Fast-Seek Video Prep:** Always normalize user-supplied or fetched video clips to CFR 60fps H.264 `yuv420p` with `-g 15` keyframes via `prep-media` so Playwright's async `<video>` `currentTime` seek barrier stays fast and frame-accurate.

## CLI Workflow (Run Inside `tabletopx-engine/`)
```powershell
python engine/cli.py new-episode my_ep
python engine/cli.py parse-ssml --ssml episodes/my_ep/input/script.ssml --voiceover episodes/my_ep/input/voiceover.wav --out episodes/my_ep/episode.json
python engine/cli.py prep-media episodes/my_ep
python engine/cli.py remove-bg episodes/my_ep/input/subject.png --out episodes/my_ep/media/subject_cutout.png
python engine/cli.py extract-docs episodes/my_ep/input/filing.pdf --out episodes/my_ep/media/notes.json
python engine/cli.py search-anim "chokepoint map" --mood tension --category time_spatial --limit 5
python engine/cli.py search-icon "shield" --offline
python engine/cli.py pack-icons episodes/my_ep --icons lucide:shield,circle-flags:in
python engine/cli.py validate episodes/my_ep
python engine/cli.py export-subs episodes/my_ep/episode.json --out-prefix episodes/my_ep/output/final
python engine/cli.py fetch-vendors --check
python engine/cli.py build-catalog
python engine/cli.py synth-sfx --check
python engine/cli.py render episodes/my_ep/episode.json --draft
python engine/cli.py render episodes/my_ep/episode.json --vo episodes/my_ep/input/voiceover.wav
```

`render.py` automatically serves the engine and episode over an ephemeral `127.0.0.1` HTTP port during Chromium capture, awaits `window.__renderFrame()` (fonts + image decodes + active `<video>` `seeked`), and exports matching `.en.srt` + `.chapters.txt` alongside the MP4.

## Adding Animations
Follow `docs/ADDING_ANIMATIONS.md`. Drop a single self-registering `.js` file into `engine/plugins/` and run `python engine/cli.py build-catalog`. Do not hardcode animation types in `renderer.js`, `validate.py`, or `render.py`.
