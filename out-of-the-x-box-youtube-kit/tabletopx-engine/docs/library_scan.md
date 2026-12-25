# Local video-library scan and reuse notes

This setup was preceded by a recursive inventory of `C:\Users\sridh\Documents\MY WORLD` (2,378 directories and 19,902 files at scan time), followed by focused inspection of the relevant documentation, source code, and assets. Binary media was catalogued by name/type; only the two directly relevant texture maps were opened and copied into the self-contained kit.

## Reused engineering patterns

| Local source | Useful existing pattern | TabletopX application |
| --- | --- | --- |
| `storypulse-studio/pipeline/reference/ref_export_mp4.py` | Playwright screenshot bytes piped directly to FFmpeg; no giant intermediate frame directory. | `engine/render.py` captures the renderer viewport as JPEG and streams it into FFmpeg. |
| `eezstories_ink_cinema/SKILL.md` and `references/oop_engine_and_export.md` | Pure-time deterministic evaluation, same scene evaluator for browser and export, dependency-injected assets, screenshot-first QA. | The synchronous `window.__renderFrame(frameIndex, fps)` is the only capture entry point; scene state is recomputed from time. |
| `myworld360degree_engine/drivers/playwright_webgl_driver.py` | Headless Chromium launch with local browser fallback and separated browser driver. | `render.py` owns browser capture; the renderer itself has no Python/FFmpeg imports. |
| `myworld360degree_engine/compressors/mp4_encoder.py` | Separate H.264/AAC encoding boundary, `yuv420p`, `+faststart`. | FFmpeg command construction and audio muxing remain isolated in `render.py`. |
| `myworld360degree_engine/config/path_resolver.py` and its master skill | Relative paths, clean responsibility boundaries, no machine-specific paths. | Project-root-relative storyboard, assets, output, and optional browser executable. |
| `Diorama-3D-Engine/CLAY_RELIEF_ESTATE_GUIDE.md` | Tactile paper/clay palette, depth, handmade edge, macro-tabletop craft cues. | Translated into grain, shadows, torn edges, and paper layering without pulling in its unrelated Three.js/3D asset stack. |
| `Diorama-3D-Engine/library/themes/common_surfaces/surf_water_teal_tile.webp` and `surf_paper_grain_bump.webp` | Local teal surface texture and fine paper relief map. | Copied into `engine/textures/` and blended as subtle continuous tabletop and paper material. |
| `storypulse-studio/SKILL.md` and `docs/architecture.md` | Separate data, core logic, pipeline I/O, and generated output; document invariants. | `episodes/`, `engine/`, and ignored render output are separate. |

## Inventory findings

- The moved YouTube kit contains brand assets, templates, its README, and the TabletopX specification; it did not contain a renderer or episode engine.
- Other relevant projects under `MY WORLD` include `Diorama-3D-Engine`, `eezstories_ink_cinema`, `eezstories-3d-engine`, `myworld360degree_engine`, `ramayana-kids`, `ramayana-for-kids`, and `storypulse-studio`. Their local skills and project READMEs were reviewed to locate reusable architecture and capture patterns.
- Python 3.12, NumPy, Playwright, FFmpeg, FFprobe, Node, Chrome, and Edge are installed. The Playwright-managed Chromium cache was absent, so the engine also discovers installed Chrome/Edge; no browser download is needed on this machine.
- No WOFF/WOFF2/TTF/OTF files were found under `MY WORLD`. The runtime therefore uses local system-font fallbacks unless the optional OFL font setup script is run once.
- `RAW-Sounds` contains a pen-click sample but no paper-slap, card-thud, marker-swipe, or whoosh samples. The required signature foley is synthesized locally instead of importing unrelated series/music tracks.
- The Studio root already has extensive unrelated work and pending Git changes. This implementation is isolated in the new `tabletopx-engine/` folder under the moved YouTube kit.

## Deliberate scope boundaries

The engine is HTML/CSS/SVG/Canvas plus Playwright and FFmpeg as specified. It does not import Blender scenes, Ramayana audio policies, 360° diorama actors, or eeZstories creature assets. Those are other domains and would add dependencies without serving this paper-cutout format.
