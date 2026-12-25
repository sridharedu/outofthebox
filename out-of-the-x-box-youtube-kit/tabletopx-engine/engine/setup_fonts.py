"""Optional one-time download of OFL fonts for deterministic offline rendering.

The engine has system-font fallbacks and never fetches fonts during rendering.
Run this setup command while network access is available to cache the fonts.
"""

from __future__ import annotations

import re
import urllib.request
from pathlib import Path


FONT_DIR = Path(__file__).resolve().parent / "fonts"
FAMILIES = {
    "Inter": ("Inter", "inter"),
    "Montserrat": ("Montserrat", "montserrat"),
    "JetBrainsMono": ("JetBrains Mono", "jetbrainsmono"),
}
USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125 Safari/537.36"


def fetch(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read()


def latin_woff2_url(css: str) -> str:
    blocks = re.findall(r"/\*\s*latin\s*\*/\s*(@font-face\s*\{.*?\})", css, flags=re.DOTALL | re.IGNORECASE)
    for block in blocks:
        url = re.search(r"src:\s*url\((https://[^)]+)\)\s*format\(['\"]woff2['\"]\)", block, flags=re.IGNORECASE)
        if url:
            return url.group(1)
    raise RuntimeError("Google Fonts did not return a Latin WOFF2 source.")


def main() -> None:
    FONT_DIR.mkdir(parents=True, exist_ok=True)
    licenses = []
    for filename, (family, license_slug) in FAMILIES.items():
        family_query = family.replace(" ", "+")
        css_url = f"https://fonts.googleapis.com/css2?family={family_query}:wght@100..900&display=swap"
        css = fetch(css_url).decode("utf-8")
        font_url = latin_woff2_url(css)
        destination = FONT_DIR / f"{filename}-Variable.woff2"
        destination.write_bytes(fetch(font_url))
        license_url = f"https://raw.githubusercontent.com/google/fonts/main/ofl/{license_slug}/OFL.txt"
        license_path = FONT_DIR / f"{filename}-OFL.txt"
        license_path.write_bytes(fetch(license_url))
        licenses.append(f"- {family}: [{license_path.name}]({license_url})")
        print(f"Installed {destination.name} ({destination.stat().st_size} bytes)")
    (FONT_DIR / "LICENSES.md").write_text("# Font licenses\n\n" + "\n".join(licenses) + "\n", encoding="utf-8")
    print("Fonts are cached locally. Renderer requests remain fully offline.")


if __name__ == "__main__":
    main()
