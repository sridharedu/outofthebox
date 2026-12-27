# TabletopX project skill

Use this guide when creating or maintaining an Out of the X Box tabletop video.

## Authoring workflow

1. Make a new `episodes/<episode_name>/` folder and copy the nearest storyboard as a starting point.
2. Put episode-specific source media in that folder's `assets/` directory. Keep reusable engine sounds and renderer code under `engine/`.
3. Edit only `storyboard.json` for scene content, timing, camera positions, theme values, and sound cues. Add a renderer feature only when a reusable component cannot express the scene.
4. Preview through `python engine/render.py --storyboard <path> --live`. The preview can scrub, play, reload manually, and detect saved storyboard changes.
   - **UI-First Iteration (No Premature MP4 Renders):** When tuning motion or storyboards, update `episodes/<ep>/` JSONs directly, run fast checks (`node --check`, `test_kinetics_17.js`, overlap validation), bump `?v=` on `motion.js` in `renderer.html`/`preview.html` after engine edits, and let the user review live in **TabletopX Studio UI** before rendering MP4s.
   - **Cutout Prep Hygiene:** Despill outer 1–2px green chroma fringes, clear trapped interior pure-green holes (e.g., rings), and remove bottom generator watermark tabs into `media/cutouts/` — keeping originals in `input/` untouched.
5. Capture representative keyframes, then render the delivery with `--out`. Production output is split into 20-second segments by default; each segment starts from an absolute frame index and can resume after interruption.
6. Keep the default worker count unless the machine has free memory for more. Use `--workers N` only when the render CLI accepts that count; it calculates a conservative limit from current free RAM and logical CPUs. Increase `--segment-seconds` to reduce segment startup overhead for long episodes, or lower it when faster recovery after interruption matters.

## Editorial Rotation & Ledger Workflow

- **Read Manifest First:** Attach or scan `docs/TABLETOPX_MANIFEST.md` (and `episodes/usage_ledger.json`) before drafting scripts, SSML, or storyboards.
- **Cast for Variety (Zero-Dust + Cooldown):** Include **3–5 plugins with `use_count == 0`** (or lowest usage) on natural narrative fits, avoid repeating Episode N's lead hero plugins/transitions in Episode N+1, and follow the **70/20/10 balance** (70% calm foundation, 20% contextual accents, 10% hero showstoppers — max 1–2/episode).
- **Test-and-Approve Loop:** Pull `untested` / `partially_working` items on fitting beats, render a quick `720p30` proof, visually inspect a 4×4 contact sheet via `read_file`, ask targeted feedback questions, fix defects, and promote statuses (`untested` → `partially_working` / `fully_working` → `in_review` → `approved` / `rejected`). Never ship `not_working` or `rejected` items in final episodes.
- **Sync Ledger After Every Run:** Update `episodes/usage_ledger.json` (`test_status`, `approval_status`, `use_count`, `last_used_episode`, `notes`) and regenerate `docs/TABLETOPX_MANIFEST.md` via `python engine/build_usage_ledger.py`.

## Engineering rules

- Keep scene evaluation pure in `engine/renderer.js`: render state must come from `frameIndex / fps`, with no wall clock, CSS animation, timeout, or transition driving captured frames.
- Keep content declarative in JSON, asset paths relative to the episode, and file output under the episode's `output/` folder.
- Reuse the existing `torn_paper`, `sticker`, `clipping`, `terminal_card`, underlay, highlight, cursor, and foley components before adding new one-off logic.
- Preserve the layer order: table, underlays, items, viewport HUD. Within items, draw each shadow just before its own item, in landing order, so falling paper shades the cards below. Underlay artwork stays beneath all paper and shadows.
- Keep the physical tabletop visible as the scene's continuous anchor. Use the matte obsidian `#080709` desaturated grid, restrained grain, ambient edge props, crisp white-bordered props/warm paper, and silhouette-matched contact shadows to give each episode a material setting.
- Give cards purposeful depth and readable overlap. Small deterministic motion keyframes can slide or rotate an item into its final resting pose; preserve the no-bounce landing rule.
- Use `engine/motion.js` for entrances and movement: `throw`, `place`, `slide`, `coin`, `moves` and `ride`. The shadow is posed separately from the paper and meets it on landing.
- Trigger landing sounds at `enter_at + duration`.
- Keep prop presets generic and series-owned. Do not trace a reference video's exact props, words, logos, or frame composition.
- Keep render and audio responsibilities in the CLI, visual primitives in the browser renderer, and procedural sound generation in `foley_synth.py`.
- Keep reusable surface and grain maps in `engine/textures/`; do not refer to source files outside this project at render time.
- Keep each segment's `start` and `frames` exact, and pass its absolute frame index into `window.__renderFrame`; never restart scene time at a segment boundary.
- Do not rely on an FFmpeg encoder being usable just because it is listed. Probe actual device initialization before adding hardware-encoder selection. The portable baseline is libx264 on CPU.
- Keep segment cache fingerprints tied to storyboard bytes, renderer source (including `motion.js`), visual assets, and output settings. Verify cached frame count, cadence, dimensions, encoding, and file hash before reuse.
- Mix repeated foley cues into one 48 kHz stereo PCM bus in bounded chunks; do not create an FFmpeg input per cue for long episodes.
- Keep all temporary segments, concat lists, manifests, audio buses, locks, and final exports ignored by Git.
- Keep source storyboards, `episode.json`, `input/` media, and `media/manifest.json` + `SOURCES.md` versioned. Never check generated previews, QA frames, logs, caches, or `preview.mp3` into Git.
- Enforce the offline boundary: `validate.py` and `render.py` reject remote `http://`/`https://`/`ftp://` URLs. Use `python engine/cli.py ingest-media --episode <dir> --fetch-url <url>` as an explicit separate step when capturing online references.
- Use the 67-plugin / 500-preset catalog (`engine/plugins/catalog_index.json` for fast selection, `catalog.json` including extracted `propsSchema` and `sampleProps`).
- Preserve the 16 bundled offline `.woff2` fonts in `engine/fonts/` and all 11 procedural foley cues in `engine/sfx/`.

## Delivery checks

- Confirm the storyboard parses and `duration × fps` is a whole frame count.
- Run `python engine/foley_synth.py --check` and confirm all 11 WAVs are nonempty and unclipped.
- Check one frame mid-flight and one on landing for each motion style used.
- Inspect the requested keyframes for legible text, grounded shadows, underlay order, and full scene framing.
- For any new non-rectangular die-cut plugin, confirm its ID is in `needsDomClone` (`engine/renderer.js`) so no rectangular shadow corners peek out behind pointed or circular edges.
- Render the full delivery and let `render.py` validate H.264, AAC, dimensions, frame rate, frame count, duration, and sample rate with FFprobe.
- Check the output's reported worker count, segment times, browser capture time, and FFmpeg pipe wait. If capture time dominates, tune or profile the browser renderer; changing the x264 preset alone will not address that bottleneck.
- Run the same render again to confirm completed segments are reused. Use `--no-resume` only when a clean segment rebuild is needed.
