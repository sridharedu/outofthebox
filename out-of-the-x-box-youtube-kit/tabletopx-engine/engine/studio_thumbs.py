"""Single-worker low-RAM thumbnail generator for TabletopX Studio v2 Grid View.

Generates crisp 320x180 PNG snapshots into engine/plugins/.thumbs/<engine_id>.png
by reusing ONE Playwright Chromium page across all engines sequentially.
"""

from __future__ import annotations

import argparse
import functools
import json
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ENGINE_DIR = Path(__file__).resolve().parent
ROOT_DIR = ENGINE_DIR.parent
PLUGINS_DIR = ENGINE_DIR / "plugins"
THUMBS_DIR = PLUGINS_DIR / ".thumbs"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass


def main() -> None:
    ap = argparse.ArgumentParser(description="Generate low-RAM 320x180 engine thumbnails")
    ap.add_argument("--force", action="store_true", help="Re-render existing thumbnails")
    ap.add_argument("--limit", type=int, default=0, help="Optional cap for smoke testing")
    args = ap.parse_args()

    THUMBS_DIR.mkdir(parents=True, exist_ok=True)
    cat = json.loads((PLUGINS_DIR / "catalog.json").read_text(encoding="utf-8"))
    raw_engines = cat.get("plugins") or cat.get("engines") or []
    engines = list(raw_engines.values()) if isinstance(raw_engines, dict) else list(raw_engines)
    if args.limit > 0:
        engines = engines[: args.limit]

    handler = functools.partial(QuietHandler, directory=str(ROOT_DIR))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    done = 0
    skipped = 0
    t0 = time.time()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 640, "height": 360}, device_scale_factor=1)
            page.goto(f"http://127.0.0.1:{port}/engine/renderer.html?manual=1", wait_until="load")
            page.wait_for_function("() => Boolean(window.TabletopEngine && window.TabletopPlugins)", timeout=20000)

            for idx, eng in enumerate(engines, 1):
                eid = eng["id"]
                out = THUMBS_DIR / f"{eid}.png"
                if out.is_file() and out.stat().st_size > 1024 and not args.force:
                    skipped += 1
                    continue
                if eid == "fullbleed_video_cutaway":
                    item_list = []
                    cutaways = [{"id": "cw", "src": "", "caption": "FULLBLEED CUTAWAY", "kicker": "VIDEO SLOT", "start_at": 0.0, "end_at": 5.0, "transition": 0.2}]
                else:
                    dw, dh = eng.get("defaultSize") or [640, 320]
                    props = dict(eng.get("sampleProps") or {})
                    entry = eng.get("defaultEntry") or "z_drop"
                    is_slow = entry in ("air_glide", "z_drop", "slow_drop")
                    settle_t = 3.2 if is_slow else 1.5
                    item = {
                        **props,
                        "id": f"th_{eid}",
                        "type": eid,
                        "x": 1600,
                        "y": 900,
                        "width": int(dw),
                        "height": int(dh),
                        "enter_at": 0.0,
                        "enter": {"style": entry},
                    }
                    item_list = [item]
                    cutaways = []

                sb = {
                    "meta": {"title": eid, "width": 1920, "height": 1080, "fps": 30, "duration": 6.0, "world_width": 3200, "world_height": 1800, "tableTilt": 10},
                    "theme": "out_of_the_x_box",
                    "camera": [{"at": 0, "x": 1600, "y": 900, "zoom": 1.15, "tiltX": 10}],
                    "underlays": [],
                    "items": item_list,
                    "cutaways": cutaways,
                    "actions": [],
                    "transfers": [],
                }
                t_snap = 1.6 if eid == "fullbleed_video_cutaway" else (3.2 if (eng.get("defaultEntry") in ("air_glide", "z_drop", "slow_drop")) else 1.6)
                # Ensure zoom frames wide/tall items comfortably
                page.evaluate(
                    """([sb, t]) => {
                      const vp = document.getElementById('viewport');
                      if (vp) {
                        vp.style.transformOrigin = '0 0';
                        vp.style.transform = 'scale(0.333333)';
                      }
                      const r = new window.TabletopEngine.TabletopRenderer(sb, location.href);
                      r.enableDrift = false;
                      r.renderAt(t);
                    }""",
                    [sb, t_snap],
                )
                page.wait_for_timeout(120)
                page.screenshot(path=str(out), type="png", clip={"x": 0, "y": 0, "width": 640, "height": 360})
                done += 1
                if done % 10 == 0 or idx == len(engines):
                    print(f"[{idx}/{len(engines)}] thumbs generated={done}, skipped={skipped}, elapsed={time.time()-t0:.1f}s", flush=True)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

    # Downscale to crisp 320x180 via Pillow if available to slash disk & browser RAM
    try:
        from PIL import Image
        for p in THUMBS_DIR.glob("*.png"):
            with Image.open(p) as im:
                if im.size != (320, 180):
                    im.resize((320, 180), Image.Resampling.LANCZOS).save(p, optimize=True)
    except Exception:
        pass
    print(f"DONE: generated={done}, skipped={skipped}, dir={THUMBS_DIR}", flush=True)


if __name__ == "__main__":
    main()
