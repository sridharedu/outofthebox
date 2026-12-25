# Out of the X Box

This repository contains the Out of the X Box channel brand kit and the reusable TabletopX video engine. Source assets and inputs belong in the repository so the project can be opened on another machine or in a cloud workspace. Generated renders, QA frames, test reports, temporary files, and segment caches are ignored.

## Repository contents

- `out-of-the-x-box-youtube-kit/01-YouTube-Channel-Setup` through `06-Video-Production-Templates`: channel artwork and production templates. See the included `README.txt` for the asset guide.
- `out-of-the-x-box-youtube-kit/tabletopx_engine_specification.md`: engine design and authoring requirements.
- `out-of-the-x-box-youtube-kit/tabletopx-engine`: renderer source, Python requirements, storyboards, reusable foley, local textures, and operating guides.

Keep episode inputs under `tabletopx-engine/episodes/<episode>/assets/`. The ignore rules preserve source media inside `assets/` while excluding final video containers outside those folders and generated output directories.

## Run TabletopX on Windows

Install Python 3.12+, FFmpeg with `ffmpeg`, `ffprobe`, and `libx264` on PATH, then run from this repository root:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r .\out-of-the-x-box-youtube-kit\tabletopx-engine\requirements.txt
python -m playwright install chromium
python .\out-of-the-x-box-youtube-kit\tabletopx-engine\engine\render.py --storyboard episodes\ep01_opening_preview\storyboard.json --out episodes\ep01_opening_preview\output\preview.mp4
```

The renderer resolves relative storyboard and output paths from `tabletopx-engine`, uses local textures and foley from that project, and needs no source files outside the repository. The bundled font files are optional; system fallback fonts work when they are absent. The TabletopX README and performance guide contain render controls and machine-specific limits.

## Commit policy

Commit the brand artwork, renderer code, requirements, storyboards, episode source assets, textures, foley, and documentation. Keep generated MP4/MOV/MKV/WebM/AVI files outside `assets/`, render folders, QA images, caches, logs, Python environments, and test reports ignored. Source media required by a storyboard should live in an `assets/` directory and will remain visible to Git.
