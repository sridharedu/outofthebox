"""Full-screen browser evidence capture with animated yellow highlighter support.

Supports two modes for TabletopX Mode 2 (Semi-Automated):
  - `--format png` (default): captures a clean, un-annotated 1920x1080 full browser
    screenshot (publication header + date + headline + target claim) and records
    exact normalized percentage bounding boxes (`x`, `y`, `w`, `h`) in
    `episodes/<name>/media/highlights.json` so `renderer.js` animates the warm
    yellow highlighter sweep (`rgba(250, 204, 21, 0.52)`) in pure time.
  - `--format video`: records a smooth 5-second 1920x1080 Playwright clip showing
    gentle scroll + animated left-to-right yellow highlighter sweep over the live
    article text, then normalizes to CFR 60fps H.264 yuv420p (`-g 15`) via
    `prep_media.normalize_video` for fast deterministic seeking.

Never bypasses CAPTCHAs or anti-bot gates: HTTP 4xx/5xx or challenge pages are
skipped cleanly with a warning so the beat falls back to its procedural plugin.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import tempfile
from pathlib import Path
from typing import Any

from playwright.sync_api import sync_playwright

from prep_media import normalize_video


DEFAULT_YELLOW = "rgba(250, 204, 21, 0.52)"


def find_browser_executable() -> str | None:
    env_path = os.environ.get("TABLETOPX_BROWSER", "").strip()
    if env_path and Path(env_path).is_file():
        return env_path
    candidates = [
        Path(os.environ.get("PROGRAMFILES", r"C:\Program Files")) / "Google/Chrome/Application/chrome.exe",
        Path(os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)")) / "Google/Chrome/Application/chrome.exe",
        Path(os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)")) / "Microsoft/Edge/Application/msedge.exe",
    ]
    for c in candidates:
        if c.is_file():
            return str(c)
    return shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("microsoft-edge")


def _extract_highlight_rects(page: Any, terms: list[str]) -> list[dict[str, float]]:
    """Skip nav/breadcrumbs/small text, dismiss cookie banners, and return main-content % rects."""
    js = r"""(terms) => {
      // Best-effort dismissal of common cookie/privacy overlays so full article is clean.
      for (const btn of document.querySelectorAll('button, [role="button"]')) {
        const label = (btn.innerText || btn.getAttribute('aria-label') || '').trim().toLowerCase();
        if (label === 'x' || label === 'close' || label === 'dismiss' || label === 'accept all' || label === 'got it') {
          const box = btn.closest('[class*="cookie" i], [class*="privacy" i], [class*="consent" i], [id*="cookie" i]');
          if (box) { try { btn.click(); } catch (_) {} }
        }
      }
      const lowerTerms = terms.map(t => t.toLowerCase());
      const isIgnored = (el) => el.tagName !== 'H1' && Boolean(el.closest('nav, header, footer, [aria-label*="breadcrumb" i], [class*="breadcrumb" i]'));
      const candidates = [];
      for (const el of document.querySelectorAll('h1, h2, h3, main p, article p, p, li, blockquote')) {
        if (isIgnored(el)) continue;
        const txt = (el.innerText || '').trim();
        if (txt.length < 10 || txt.length > 480) continue;
        const low = txt.toLowerCase();
        if (!lowerTerms.some(t => low.includes(t))) continue;
        const fs = parseFloat(window.getComputedStyle(el).fontSize || '14');
        const tagBonus = el.tagName === 'H1' ? 100 : el.tagName === 'H2' ? 60 : el.tagName === 'H3' ? 30 : 0;
        candidates.push({ el, score: tagBonus + fs });
      }
      if (!candidates.length) return { found: false, rects: [] };
      candidates.sort((a, b) => b.score - a.score);
      const target = candidates[0].el;
      target.scrollIntoView({ behavior: 'instant', block: 'center' });
      const vw = window.innerWidth || 1920;
      const vh = window.innerHeight || 1080;
      const range = document.createRange();
      range.selectNodeContents(target);
      const rawRects = Array.from(range.getClientRects()).filter(r => r.width > 18 && r.height > 12);
      const rects = rawRects.slice(0, 6).map(r => ({
        x: Math.max(0, Math.min(100, (r.left / vw) * 100)),
        y: Math.max(0, Math.min(100, (r.top / vh) * 100)),
        w: Math.max(0, Math.min(100, (r.width / vw) * 100)),
        h: Math.max(0, Math.min(100, (r.height / vh) * 100)),
      }));
      return { found: true, rects };
    }"""
    res = page.evaluate(js, terms)
    return list(res.get("rects") or []) if isinstance(res, dict) else []


def _inject_yellow_animation(page: Any, terms: list[str], color: str = DEFAULT_YELLOW) -> None:
    """Inject smooth CSS left-to-right yellow highlighter wipe for video capture."""
    js = r"""({ terms, color }) => {
      const lowerTerms = terms.map(t => t.toLowerCase());
      const nodes = document.querySelectorAll('h1, h2, h3, p, li, blockquote');
      for (const el of nodes) {
        const txt = (el.innerText || '').trim();
        if (txt.length < 8 || txt.length > 500) continue;
        if (lowerTerms.some(t => txt.toLowerCase().includes(t))) {
          el.scrollIntoView({ behavior: 'instant', block: 'center' });
          el.style.position = 'relative';
          el.style.backgroundImage = `linear-gradient(${color}, ${color})`;
          el.style.backgroundRepeat = 'no-repeat';
          el.style.backgroundSize = '0% 100%';
          el.style.transition = 'background-size 1.6s cubic-bezier(0.22, 1, 0.36, 1)';
          el.style.borderRadius = '3px';
          el.style.padding = '2px 4px';
          requestAnimationFrame(() => requestAnimationFrame(() => {
            el.style.backgroundSize = '100% 100%';
          }));
          break;
        }
      }
    }"""
    page.evaluate(js, {"terms": terms, "color": color})


def _extract_substring_rects(page: Any, target_locator_js: str, phrases: list[str], pad_px: int = 24) -> dict[str, Any]:
    """Compute exact normalized % highlight rects for spoken substrings inside a tight element box."""
    js = r"""({ targetJs, phrases, padPx }) => {
      for (const btn of document.querySelectorAll('button, [role="button"]')) {
        const label = (btn.innerText || btn.getAttribute('aria-label') || '').trim().toLowerCase();
        if (label === 'x' || label === 'close' || label === 'dismiss' || label === 'accept all' || label === 'reject all' || label === 'got it') {
          const box = btn.closest('[class*="cookie" i], [class*="privacy" i], [class*="consent" i], [id*="cookie" i]');
          if (box) { try { btn.click(); } catch (_) {} }
        }
      }
      const el = eval(targetJs);
      if (!el) return { found: false };
      el.scrollIntoView({ behavior: 'instant', block: 'center' });
      const eb = el.getBoundingClientRect();
      const clip = {
        x: Math.max(0, eb.left - padPx),
        y: Math.max(0, eb.top - padPx),
        width: Math.min(window.innerWidth - Math.max(0, eb.left - padPx), eb.width + padPx * 2),
        height: Math.min(window.innerHeight - Math.max(0, eb.top - padPx), eb.height + padPx * 2),
      };
      const rects = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const nodes = [];
      let n;
      while ((n = walker.nextNode())) nodes.push(n);
      for (const phrase of phrases) {
        const lowP = phrase.toLowerCase();
        for (const tn of nodes) {
          const txt = tn.nodeValue || '';
          const idx = txt.toLowerCase().indexOf(lowP);
          if (idx === -1) continue;
          const r = document.createRange();
          r.setStart(tn, idx);
          r.setEnd(tn, idx + phrase.length);
          for (const cr of r.getClientRects()) {
            if (cr.width < 4 || cr.height < 6) continue;
            rects.push({
              phrase,
              x: ((cr.left - clip.x) / clip.width) * 100,
              y: ((cr.top - clip.y) / clip.height) * 100,
              w: (cr.width / clip.width) * 100,
              h: (cr.height / clip.height) * 100,
            });
          }
          break;
        }
      }
      return { found: true, clip, rects };
    }"""
    return page.evaluate(js, {"targetJs": target_locator_js, "phrases": phrases, "padPx": pad_px})


def capture_one(
    url: str,
    out_path: Path,
    terms: list[str],
    fmt: str = "png",
    timeout_ms: int = 12_000,
    highlights_json: Path | None = None,
    scale: int = 2,
    mode: str = "page",
    min_width: int = 1800,
) -> dict[str, Any]:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    exe = find_browser_executable()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=exe)
        tmp_video_dir = tempfile.TemporaryDirectory() if fmt == "video" else None
        try:
            ctx_kwargs: dict[str, Any] = {"viewport": {"width": 1920, "height": 1080}, "device_scale_factor": max(1, int(scale))}
            if fmt == "video" and tmp_video_dir is not None:
                ctx_kwargs["record_video_dir"] = tmp_video_dir.name
                ctx_kwargs["record_video_size"] = {"width": 1920, "height": 1080}
            ctx = browser.new_context(**ctx_kwargs)
            page = ctx.new_page()
            resp = page.goto(url, wait_until="domcontentloaded", timeout=timeout_ms)
            status = resp.status if resp else 0
            if status == 0 or status >= 400:
                return {"ok": False, "reason": f"HTTP {status}", "file": out_path.name}
            page.wait_for_timeout(1200)
            title = (page.title() or "").lower()
            body_head = (page.inner_text("body") or "")[:2000].lower()
            if any(k in title or k in body_head for k in ("just a moment", "captcha", "access denied", "verify you are human", "cloudflare")):
                return {"ok": False, "reason": "anti-bot/CAPTCHA gate", "file": out_path.name}

            if fmt == "video":
                page.wait_for_timeout(800)
                _inject_yellow_animation(page, terms)
                page.wait_for_timeout(3200)
                video = page.video
                ctx.close()
                if video is None:
                    return {"ok": False, "reason": "no video recorded", "file": out_path.name}
                raw_webm = Path(video.path())
                normalize_video(raw_webm, out_path.with_suffix(".mp4"), fps=60, gop=15, max_height=1080)
                final = out_path.with_suffix(".mp4")
                digest = hashlib.sha256(final.read_bytes()).hexdigest()
                return {"ok": True, "file": final.name, "format": "video", "sha256": digest, "bytes": final.stat().st_size}

            rects = _extract_highlight_rects(page, terms)
            page.wait_for_timeout(350)
            page.screenshot(path=str(out_path), type="png")
            digest = hashlib.sha256(out_path.read_bytes()).hexdigest()
            if highlights_json is not None:
                data: dict[str, Any] = {}
                if highlights_json.is_file():
                    try:
                        data = json.loads(highlights_json.read_text(encoding="utf-8"))
                    except ValueError:
                        data = {}
                data[f"media/{out_path.name}"] = {
                    "url": url,
                    "terms": terms,
                    "color": DEFAULT_YELLOW,
                    "rects": [
                        {
                            "x": round(r["x"], 2),
                            "y": round(r["y"], 2),
                            "w": round(r["w"], 2),
                            "h": round(r["h"], 2),
                            "start": round(0.75 + i * 0.25, 2),
                            "duration": 0.9,
                            "color": DEFAULT_YELLOW,
                        }
                        for i, r in enumerate(rects)
                    ],
                    "sha256": digest,
                }
                highlights_json.parent.mkdir(parents=True, exist_ok=True)
                highlights_json.write_text(json.dumps(data, indent=2), encoding="utf-8")
            return {"ok": True, "file": out_path.name, "format": "png", "rects": len(rects), "sha256": digest, "bytes": out_path.stat().st_size}
        except Exception as exc:
            return {"ok": False, "reason": f"{type(exc).__name__}: {exc}", "file": out_path.name}
        finally:
            if tmp_video_dir is not None:
                tmp_video_dir.cleanup()
            browser.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Capture full-screen browser evidence (PNG with yellow highlight rects or MP4 clip).")
    parser.add_argument("--episode", type=Path, required=True)
    parser.add_argument("--url", required=True)
    parser.add_argument("--out-name", required=True, help="Output filename inside media/, e.g. 01_epoch_incident.png")
    parser.add_argument("--terms", default="", help="Comma-separated heading/claim terms to locate and highlight in yellow")
    parser.add_argument("--format", choices=("png", "video"), default="png")
    parser.add_argument("--timeout-ms", type=int, default=12_000)
    args = parser.parse_args()

    ep_dir = args.episode.resolve()
    media_dir = ep_dir / "media"
    terms = [t.strip() for t in args.terms.split(",") if t.strip()]
    res = capture_one(
        args.url,
        media_dir / args.out_name,
        terms=terms,
        fmt=args.format,
        timeout_ms=args.timeout_ms,
        highlights_json=media_dir / "highlights.json",
    )
    print(json.dumps(res, indent=2))
    if not res.get("ok"):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
