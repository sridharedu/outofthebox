"""Upscale all Kafka 4.0.0 stickers 001-300 4x (~1260px RGBA) with RGB-only unsharp mask.

Keeps original stickers untouched. Writes crisp HD PNGs to episodes/ep03_kafka/media/stickers_hd/
and mirrors them to KAFKA/media/stickers_hd/.
"""

from __future__ import annotations

import argparse
import shutil
from pathlib import Path
from PIL import Image, ImageFilter

ENG_IN = Path(r"C:\Users\sridh\Documents\MY WORLD\OUT OF THE X BOX\out-of-the-x-box-youtube-kit\KAFKA\kafka_4_0_0_300_stickers_pack")
ENG_OUT = Path(r"C:\Users\sridh\Documents\MY WORLD\OUT OF THE X BOX\out-of-the-x-box-youtube-kit\tabletopx-engine\episodes\ep03_kafka\media\stickers_hd")
KAFKA_OUT = Path(r"C:\Users\sridh\Documents\MY WORLD\OUT OF THE X BOX\out-of-the-x-box-youtube-kit\KAFKA\media\stickers_hd")

ENG_OUT.mkdir(parents=True, exist_ok=True)
KAFKA_OUT.mkdir(parents=True, exist_ok=True)

SCALE = 4


def upscale_rgba(src: Path, dst: Path) -> tuple[int, int]:
    with Image.open(src) as raw:
        im = raw.convert("RGBA")
        new_size = (im.width * SCALE, im.height * SCALE)
        r, g, b, a = im.split()
        rgb = Image.merge("RGB", (r, g, b)).resize(new_size, Image.Resampling.LANCZOS)
        # Sharpen ink outlines & text cleanly on RGB only so alpha edges stay smooth with zero halo
        rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1.4, percent=135, threshold=4))
        a_hd = a.resize(new_size, Image.Resampling.LANCZOS)
        out = Image.merge("RGBA", (*rgb.split(), a_hd))
        out.save(dst, "PNG", optimize=True)
        return new_size


def is_valid_4x(src: Path, dst: Path) -> bool:
    if not dst.is_file():
        return False
    try:
        with Image.open(src) as s_im, Image.open(dst) as d_im:
            return d_im.mode == "RGBA" and d_im.size == (s_im.width * SCALE, s_im.height * SCALE)
    except Exception:
        return False


def main() -> None:
    parser = argparse.ArgumentParser(description="Upscale Kafka 001-300 stickers 4x RGBA.")
    parser.add_argument("--force", action="store_true", help="Re-upscale even if valid 4x outputs exist.")
    args = parser.parse_args()

    ENG_OUT.mkdir(parents=True, exist_ok=True)
    KAFKA_OUT.mkdir(parents=True, exist_ok=True)

    targets = sorted(
        p for p in ENG_IN.glob("*.png")
        if len(p.name) >= 3 and p.name[:3].isdigit() and 1 <= int(p.name[:3]) <= 300
    )
    if len(targets) != 300:
        raise RuntimeError(f"Expected 300 source stickers in {ENG_IN}, found {len(targets)}")

    upscaled = 0
    skipped = 0
    for p in targets:
        dst = ENG_OUT / p.name
        mirror = KAFKA_OUT / p.name
        if not args.force and is_valid_4x(p, dst):
            if not is_valid_4x(p, mirror):
                shutil.copy2(dst, mirror)
            skipped += 1
            continue
        w, h = upscale_rgba(p, dst)
        shutil.copy2(dst, mirror)
        upscaled += 1
        print(f"HD 4x: {p.name} -> {w}x{h}")

    print(f"Done: {len(targets)} total stickers ({upscaled} upscaled, {skipped} skipped).")


if __name__ == "__main__":
    main()
