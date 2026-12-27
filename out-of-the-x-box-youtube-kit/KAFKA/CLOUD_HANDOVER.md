# EP03 Apache Kafka 4.0.0 — Cloud Handover Guide (16 GB RAM / 15 GB Free)

Everything heavy in prep is **100% finished**! All **300 stickers** are `4×` HD upscaled, all **16 audio chunks** are sliced, all **16 storyboards** are built, and **Chunks `ch01`–`ch04` (`24.25%` of total frames) are already rendered and verified.**

---

## 1. Current Exact Progress (`2026-12-28 03:31`)

- **Overall:** **24.79%** (`13,909 / 56,118` frames at `1080p 30fps`)
- **Completed (`QA_SHEET_READY`):**
  - `ch01` (`001–005`, `59.0s`, `1,770` frames) — `output/qa/kafka_ch01_sheet.jpg`
  - `ch02` (`006–020`, `119.4s`, `3,582` frames) — `output/qa/kafka_ch02_sheet.jpg`
  - `ch03` (`021–040`, `131.6s`, `3,948` frames) — `output/qa/kafka_ch03_sheet.jpg`
  - `ch04` (`041–060`, `143.6s`, `4,308` frames) — `output/qa/kafka_ch04_sheet.jpg`
- **In-progress (resumable from segment cache!):**
  - `ch05` (`061–080`, `120.2s`, `3,606` frames) — Segment `1/13` complete
- **Remaining (`QUEUED`):** `ch06` through `ch16` (`42,209` frames left)
- **Live dashboard:** `episodes/ep03_kafka/RENDER_PROGRESS.md`
- **Live status log:** `episodes/ep03_kafka/render_status.log`

---

## 2. Clone from GitHub (Everything Needed Is Committed)

```bash
git clone https://github.com/sridharedu/outofthebox.git
cd outofthebox/out-of-the-x-box-youtube-kit/tabletopx-engine
```

Committed assets include:
1. `engine/` (with `.sticker-art` CSS cap removed + `soloAudio` fix + all plugins)
2. `episodes/ep03_kafka/` (all 16 storyboards, `media/audio/` 16 WAVs, `media/stickers_hd/` all 300 `4×` HD RGBA PNGs, `render_supervisor.py` with `--workers`, cross-platform `stitch_master.py`, `RENDER_PROGRESS.md`)
3. `episodes/ep01_agentic_shift/audio_lib/` *(BGM library used by `--audio-root`)*
4. `requirements.txt`, `tests/`, `docs/`, `audio/audio_manifest.json`

*(Generated `output/` MP4s and `.tabletopx-segments/` are gitignored, so the cloud machine renders cleanly from scratch — or copy local `output/kafka_ch01..ch04.mp4` separately to skip the first 4 chunks.)*

---

## 3. Cloud Environment Setup (Linux or Windows, 16 GB RAM)

```bash
pip install -r requirements.txt
playwright install chromium
# Linux only, if Chromium libs are missing:
# playwright install-deps chromium
ffmpeg -version && ffprobe -version
```

---

## 4. Cloud Render Command (16 GB RAM / 15 GB Free)

From `out-of-the-x-box-youtube-kit/tabletopx-engine/`:

```bash
# Fast cloud run (use --workers 2 on 4 vCPUs, or --workers 3 on 6+ vCPUs)
python episodes/ep03_kafka/render_supervisor.py --workers 2 --segment-seconds 20
```

*(If you copied local `output/kafka_ch01..ch04.mp4` into `episodes/ep03_kafka/output/`, it automatically skips verified chunks and resumes at `ch05`.)*

---

## 5. Final Master Stitch & Verification

Once all 16 chunks (`ch01`–`ch16`) finish:
```bash
cd tabletopx-engine
python episodes/ep03_kafka/stitch_master.py
```

Verify final master:
- `ffprobe`: `1920x1080`, `30fps`, `H.264 (yuv420p)` / `AAC 48 kHz stereo`, `|video_dur - audio_dur| <= 0.03s`
- Extract a 4×4 contact sheet and visually inspect before uploading to YouTube.
