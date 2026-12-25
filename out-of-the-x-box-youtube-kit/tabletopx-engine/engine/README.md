# Renderer contract

`renderer.js` reads one validated storyboard and builds its DOM once. `TabletopRenderer.renderAt(t)` updates the camera, items, shadows, underlays, cursor, and highlights from absolute virtual time only. It does not accumulate transforms, read wall-clock time, or mutate frame history.

The browser and export pipeline call `window.__renderFrame(frameIndex, fps)`. `frameIndex` is zero-based; `t = frameIndex / fps`. Capturing the same index twice must produce the same pixels. UI controls are outside `#viewport`, so video capture always crops exactly to the configured frame size.

`render.py` owns segment planning and delivery. It renders absolute frame ranges into independently decodable MP4s, commits verified segment records to an atomic resume manifest, then stream-copies the video timeline and muxes one bounded-memory audio bus. Browser and FFmpeg resources are capped by the measured worker count. Keep the pure-time renderer contract intact when changing scene code; segment order must not affect rendered pixels.
