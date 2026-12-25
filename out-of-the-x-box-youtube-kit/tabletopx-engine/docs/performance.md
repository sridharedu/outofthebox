# Render capacity and performance

## Host profile observed

The current Windows render environment exposes 12 logical CPUs and 7.33 GiB of physical RAM (the 8 GB class machine). Available RAM varied from 0.64 to 1.97 GiB during the checks; Windows reported about 89% memory in use at one snapshot. The process view available to this render environment does not expose the user's full desktop process list, so this is not enough to name which application owns the rest.

The worker limit leaves about 3 GiB available per extra Chromium plus FFmpeg worker and always permits one serial worker. This host therefore selects one worker. A second worker is enabled only when the measured free-RAM budget reaches the next 3 GiB threshold; worker count is also capped by logical CPUs. A higher-memory workstation can use `--workers N` up to that limit.

FFmpeg listed NVENC, QSV, and AMF encoders, but none initialized on this host: NVENC could not load `nvcuda.dll`, QSV could not create an MFX session, and AMF failed encoder initialization. The validated export path is libx264 on CPU. An encoder name in FFmpeg's build is not proof that its device runtime is usable.

## Pipeline safeguards and optimizations

- Render by absolute frame ranges. A segment at frame 1,200 starts scene time at `1200 / fps`, so segmentation does not restart animation.
- Keep one Chromium and local server alive per worker while that worker renders its assigned segments.
- Use 20-second segments by default. Every segment is an independently decodable H.264 MP4, checked with FFprobe before it is committed.
- Fingerprint storyboard data, renderer source (including `motion.js`), visual assets, and output settings. Resume only if the cached file's hash, codec, dimensions, frame rate, and frame count all match.
- Atomically write the manifest after each finished segment. A failed run keeps completed segments available for retry.
- Limit worker count using current available RAM and CPU count. Divide FFmpeg threads among workers.
- Capture the fixed viewport directly, avoiding per-element locator resolution and stability waits.
- Mix recurring foley cues to a stereo PCM audio bus in five-second chunks. This keeps memory use bounded and avoids a growing FFmpeg command with one input per cue.
- Concatenate video segments with stream copy, then encode/mux the episode audio once. Video is not re-encoded during final assembly.
- Lock one output directory to prevent concurrent jobs from corrupting a shared manifest or final file.

## Measured result

The motion-integrated 10-second opening storyboard was rendered at 1920×1080, 60 fps, 600 frames, libx264 medium, with four segments of about three seconds each. The first full run took 68.2 seconds wall time. Browser frame evaluation and capture used 47.4 seconds across the segments; FFmpeg pipe backpressure used 1.3 seconds. Browser capture remains the current bottleneck. The renderer verified H.264/yuv420p, AAC/48 kHz, 600 frames, 60 fps, and 10.000 seconds.

A second run reused all four verified segments and completed final mux and validation in 8.6 seconds. The cache fingerprint includes `motion.js`, so changing a motion preset or pose invalidates the affected render cache.

At the measured rate, a five-minute timeline projects to about 34 minutes, and a ten-minute timeline to about 68 minutes. This is a straight-line estimate from a short, relatively simple scene; longer storyboards with more visible animated elements can take longer. The pipeline is resumable and can use several workers on a machine with more free memory, but this 8 GB host is not a real-time 60 fps render machine. Moving to a workstation with a working GPU encoder may shorten encoding, though browser capture remains the dominant measured cost here.

## Run and inspect

```powershell
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --out episodes/ep01_opening_preview/output/final.mp4
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --segment-seconds 30 --out episodes/ep01_opening_preview/output/final.mp4
python engine/render.py --storyboard episodes/ep01_opening_preview/storyboard.json --no-resume --out episodes/ep01_opening_preview/output/final.mp4
```

The renderer prints the hardware snapshot, selected worker count, number of cached and pending segments, per-segment capture and pipe timing, and total render speed relative to real time. Segment manifests and caches live under the output directory and are ignored by Git.
