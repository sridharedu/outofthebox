# TabletopX

TabletopX is a local, deterministic 2.5D tabletop video engine for the **Out of the X Box** channel. It stages paper cutouts, terminal cards, printed clippings, and generic desk props on a lit blue tile surface. It renders declarative JSON storyboards in Chromium, captures exact frames with Playwright, and encodes H.264/AAC with FFmpeg. Long renders are split into independently checked segments, can resume after interruption, and are joined without re-encoding video. A storyboard can be revised without changing engine code.

## Quick start

Requirements: Python 3.12+, FFmpeg with `libx264`, and Chrome/Chromium. Playwright is already installed on the source machine; if its managed Chromium is missing, TabletopX also discovers local Chrome or Edge. To install dependencies in a clean Python environment:

```powershell
python -m pip install -r requirements.txt
python -m playwright install chromium
```

Render the full 10-second preview:

```powershell
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --out episodes/ep01_opening_preview/preview.mp4
```

Fast draft, interactive preview, and keyframe capture:

```powershell
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --out episodes/ep01_opening_preview/draft.mp4 --draft
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --live
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --keyframes 1.5,4.5,7.6,9.5 --out-dir episodes/ep01_opening_preview/qa
```

Production renders use 20-second segments by default. The engine selects a safe worker count from currently free RAM and CPU count; one worker is the expected choice on the source 8 GB machine. Completed segments are verified and retained for resume. Set a different segment duration or force a full rebuild when needed:

```powershell
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --segment-seconds 30 --out episodes/ep01_opening_preview/output/final.mp4
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --workers 2 --out episodes/ep01_opening_preview/output/final.mp4
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --no-resume --out episodes/ep01_opening_preview/output/final.mp4
```

`--workers` is rejected when current free memory is below the conservative per-worker allowance. The full-quality default is libx264 `medium` at CRF 18. `--draft` uses 30 fps, 1280×720, and ultrafast encoding. See [docs/performance.md](docs/performance.md) for measured host capacity, scale estimates, and current limits.

Add a voiceover without changing the storyboard:

```powershell
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --voiceover episodes/ep01_opening_preview/assets/voiceover.wav --out episodes/ep01_opening_preview/preview.mp4
```

The renderer is offline after Python, a browser, and FFmpeg are installed. It only serves files from this project over loopback; it makes no remote requests. Fonts fall back to Arial/Segoe UI/Consolas until the optional one-time `python engine/setup_fonts.py` setup downloads OFL fonts for consistent typography.

## Paper motion

`engine/motion.js` is loaded before `renderer.js` and drives all item motion as a pure function of virtual time. Set `"enter": { "style": "throw" }` on an item. Styles are `throw`, `place`, `slide` and `coin`; `duration`, `from`, `height`, `spin` and `flex` can override a preset. `moves` handles eased motion after landing, `ride` carries an item and its shadow around a loop, and `coin_piles` expands deterministic token piles. Torn-paper and clipping cards flex as ten rendered strips during flight.

Each item has its own shadow and paper pair in the same layer. The pair stack follows landing order; an airborne item temporarily rises above landed items. Foley cues for an item play at `enter_at + motion duration`, which matches `TabletopMotion.landTime(item)`.

## Project map

- `engine/renderer.js` is the single pure-time scene evaluator exposed as `window.__renderFrame(frameIndex, fps)`.
- `engine/motion.js` provides deterministic entrance, landing, shadow, move, coin-pile, conveyor and card-bend calculations.
- `engine/renderer.html` and `engine/styles.css` contain the paper, tabletop, controls, and fixed viewport.
- `engine/foley_synth.py` creates the 11 deterministic dry foley sounds in `engine/sfx/` (`paper_slap`, `card_thud`, `marker_swipe`, `mouse_click`, `soft_whoosh`, `page_flip`, `tape_rip`, `stamp_hit`, `coin_clink`, `switch_click`, `chapter_stinger`).
- `engine/ingest_media.py` handles safe local media intake (images, PDFs, saved HTML, audio, video), optional explicit `--fetch-url` capture with SHA-256 + `SOURCES.md`, and deterministic beat mapping with human review (`--approve` / `--reject`).
- `audio/audio_manifest.json` defines canonical Track 2 mood BGM (`bgm/{tension,mystery,analytical,reveal,calm}/`), Track 4 `room_tone/`, target levels, ducking, crossfades, and timed-silence fallback when a mood has no track.
- `engine/textures/` contains local teal tabletop and paper-relief texture maps used by the renderer.
- `engine/render.py` validates the storyboard strictly offline (rejecting remote URLs), captures frame-addressed segments, resumes hash-verified work, mixes the bounded-memory foley bus + timeline-aware BGM mood bed + room tone + narration, and exports `.en.srt` + `.chapters.txt`.
- `episodes/` stores declarative storyboards and their source assets.
- `docs/library_scan.md` records the reusable local engines and pipelines reviewed before this build.
- `docs/reference_breakdown.md` records visual lessons from the user-provided reference and how this project applies them with original assets.
- `docs/tabletopx_engine_specification.md` is the current engine requirements source. `docs/spec_coverage.md` maps each requirement to its implementation.
- MP4s, QA images, and per-episode render folders are generated output and ignored by Git.

## Determinism and limits

Every captured frame is derived from `t = frameIndex / fps`; seeking, segment boundaries, and render order do not change the scene. Full delivery is 1920×1080 at 60 fps, H.264/yuv420p with AAC at 48 kHz. `--draft` uses 1280×720 at 30 fps. The 8,000×4,000 world coordinates and layer order are part of the renderer contract. The browser renderer and Python audio scheduler both follow the paper-motion and landing-time rules in section 6 of `docs/tabletopx_engine_specification.md`.
