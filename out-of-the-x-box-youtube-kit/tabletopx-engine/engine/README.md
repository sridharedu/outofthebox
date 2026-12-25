# Renderer contract

`renderer.js` reads one validated storyboard and builds its DOM once. `TabletopRenderer.renderAt(t)` updates the camera, items, shadows, underlays, cursor, and highlights from absolute virtual time only. It does not accumulate transforms, read wall-clock time, or mutate frame history.

The browser and export pipeline call `window.__renderFrame(frameIndex, fps)`. `frameIndex` is zero-based; `t = frameIndex / fps`. Capturing the same index twice must produce the same pixels. UI controls are outside `#viewport`, so video capture always crops exactly to the configured frame size.

`render.py` owns segment planning and delivery. It renders absolute frame ranges into independently decodable MP4s, commits verified segment records to an atomic resume manifest, then stream-copies the video timeline and muxes one bounded-memory audio bus. Browser and FFmpeg resources are capped by the measured worker count. Keep the pure-time renderer contract intact when changing scene code; segment order must not affect rendered pixels.

## Motion contract

Load `motion.js` before `renderer.js`. For each item, `TabletopMotion.pose(item, t)` returns separate `item` and `shadow` poses. Apply them directly, with `item.x/y` as the centre of the card:

- Item: translate to `x, y`, then `perspective(1400px)`, `rotateX(rx)`, `rotateY(ry)`, `rotateZ(rz)`, `scale`. Pass `bend` to `strips()` for bending cards.
- Shadow: translate to `x, y`, then `rotateZ(rz)` and `scale`, with `blur` and `opacity`, using the item's outline.
- Hide both while `visible` is false.
- After `landed`, use `applyMoves(item, t)` for position and rotation.
- `render.py` must compute the same landing time as `landTime(item)` for sound cues.

Item/shadow pairs are siblings inside `#layer-items`. Pairs sort by landing time; the render loop temporarily raises every not-yet-landed pair. `render.py` mirrors the four preset durations when it schedules item and generated coin-pile SFX, so audio remains aligned with `TabletopMotion.landTime()`.
