"""Windows 11 / Local Offline Vendor Hydration Script for TabletopX.

Downloads pinned third-party UMD JavaScript bundles, KaTeX local .woff2 fonts,
and full world-110m TopoJSON directly into engine/vendor/ so final Playwright
1080p60 MP4 rendering stays 100% offline with zero CDN links.

Usage:
  python engine/cli.py fetch-vendors [--with-iconify lucide,tabler] [--check]
"""

from __future__ import annotations

import argparse
import urllib.error
import urllib.request
from pathlib import Path


VENDOR_DIR = Path(__file__).resolve().parent / "vendor"

PINNED_ASSETS: list[tuple[str, str]] = [
    ("lucide.min.js", "https://unpkg.com/lucide@0.469.0/dist/umd/lucide.min.js"),
    ("d3-geo.min.js", "https://unpkg.com/d3-geo@3.1.1/dist/d3-geo.min.js"),
    ("topojson-client.min.js", "https://unpkg.com/topojson-client@3.1.0/dist/topojson-client.min.js"),
    ("katex.min.js", "https://unpkg.com/katex@0.16.11/dist/katex.min.js"),
    ("katex.min.css", "https://unpkg.com/katex@0.16.11/dist/katex.min.css"),
    ("rough.min.js", "https://unpkg.com/roughjs@4.6.6/bundled/rough.js"),
    ("lottie.min.js", "https://unpkg.com/lottie-web@5.12.2/build/player/lottie.min.js"),
    ("chart.umd.min.js", "https://unpkg.com/chart.js@4.4.7/dist/chart.umd.min.js"),
    ("maps/world-110m.json", "https://unpkg.com/world-atlas@2.0.2/countries-110m.json"),
    ("fonts/KaTeX_Main-Regular.woff2", "https://unpkg.com/katex@0.16.11/dist/fonts/KaTeX_Main-Regular.woff2"),
    ("fonts/KaTeX_Main-Bold.woff2", "https://unpkg.com/katex@0.16.11/dist/fonts/KaTeX_Main-Bold.woff2"),
    ("fonts/KaTeX_Math-Italic.woff2", "https://unpkg.com/katex@0.16.11/dist/fonts/KaTeX_Math-Italic.woff2"),
    ("fonts/KaTeX_Size1-Regular.woff2", "https://unpkg.com/katex@0.16.11/dist/fonts/KaTeX_Size1-Regular.woff2"),
    ("fonts/KaTeX_Size2-Regular.woff2", "https://unpkg.com/katex@0.16.11/dist/fonts/KaTeX_Size2-Regular.woff2"),
    ("fonts/KaTeX_AMS-Regular.woff2", "https://unpkg.com/katex@0.16.11/dist/fonts/KaTeX_AMS-Regular.woff2"),
]

ICONIFY_CDN = "https://unpkg.com/@iconify/json@2.2.286/json/{prefix}.json"


def download(url: str, dest: Path) -> bool:
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "TabletopX-Offline-Fetcher/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            dest.write_bytes(resp.read())
        return True
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        print(f"  WARN: Could not download {dest.name} ({exc})")
        return False


def main() -> None:
    parser = argparse.ArgumentParser(description="Fetch pinned offline UMD vendor bundles into engine/vendor/.")
    parser.add_argument("--with-iconify", default="", help="Comma-separated Iconify sets to cache locally, e.g. lucide,tabler,ph")
    parser.add_argument("--check", action="store_true", help="Only report which bundles are present locally")
    args = parser.parse_args()

    VENDOR_DIR.mkdir(parents=True, exist_ok=True)
    if args.check:
        for rel, _url in PINNED_ASSETS:
            p = VENDOR_DIR / rel
            status = f"OK ({p.stat().st_size:,} B)" if p.is_file() else "MISSING (run fetch-vendors)"
            print(f"  {rel:<26} {status}")
        return

    print("Hydrating TabletopX offline vendor bundles into engine/vendor/...")
    ok = 0
    for rel, url in PINNED_ASSETS:
        dest = VENDOR_DIR / rel
        if download(url, dest):
            print(f"  OK   {rel} ({dest.stat().st_size:,} bytes)")
            ok += 1

    if args.with_iconify:
        cache_dir = VENDOR_DIR / "iconify_cache"
        for prefix in [s.strip() for s in args.with_iconify.split(",") if s.strip()]:
            dest = cache_dir / f"{prefix}.json"
            if download(ICONIFY_CDN.format(prefix=prefix), dest):
                print(f"  OK   iconify_cache/{prefix}.json ({dest.stat().st_size:,} bytes)")

    print(f"Done: {ok}/{len(PINNED_ASSETS)} pinned UMD/map assets hydrated locally.")


if __name__ == "__main__":
    main()
