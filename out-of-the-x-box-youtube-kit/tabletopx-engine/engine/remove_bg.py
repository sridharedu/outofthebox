"""Optional local background-removal helper for TabletopX sticker props.

Converts raw photos in episodes/<name>/input/ (or a single image file) into
transparent PNGs inside media/stickers/ ready for `die_cut_sticker_frame`.
Uses local `rembg` + `Pillow` when installed; falls back gracefully if omitted.

Usage:
  python engine/cli.py remove-bg episodes/my_ep
  python engine/cli.py remove-bg path/to/photo.jpg --out path/to/cutout.png
"""

from __future__ import annotations

import argparse
import shutil
from pathlib import Path


IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}


def has_rembg() -> bool:
    try:
        import rembg  # noqa: F401
        from PIL import Image  # noqa: F401
        return True
    except ImportError:
        return False


def process_image(src: Path, dst: Path) -> str:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if not has_rembg():
        shutil.copy2(src, dst)
        return "copied_fallback"
    from rembg import remove  # type: ignore
    from PIL import Image  # type: ignore

    raw = src.read_bytes()
    out_bytes = remove(raw)
    if dst.suffix.lower() != ".png":
        dst = dst.with_suffix(".png")
    dst.write_bytes(out_bytes)
    # Trim excess transparent border lightly
    with Image.open(dst) as img:
        bbox = img.getbbox()
        if bbox:
            img.crop(bbox).save(dst, "PNG")
    return "removed_bg"


def main() -> None:
    parser = argparse.ArgumentParser(description="Optional local background removal for die_cut_sticker_frame.")
    parser.add_argument("target", type=Path, help="Episode directory or single image file")
    parser.add_argument("--out", type=Path, default=None, help="Output file or directory")
    args = parser.parse_args()

    target = args.target.resolve()
    if not target.exists():
        raise FileNotFoundError(f"Target not found: {target}")

    available = has_rembg()
    if not available:
        print(
            "NOTICE: Optional packages `rembg` and `Pillow` are not installed. "
            "Install later on Windows 11 with: pip install rembg pillow\n"
            "Falling back gracefully to copying source image(s) untouched."
        )

    if target.is_file():
        out_path = args.out.resolve() if args.out else target.with_name(f"{target.stem}_cutout.png")
        status = process_image(target, out_path)
        print(f"OK ({status}): {target.name} -> {out_path}")
        return

    input_dir = target / "input" if (target / "input").is_dir() else target
    out_dir = args.out.resolve() if args.out else (target / "media" / "stickers")
    images = sorted(p for p in input_dir.iterdir() if p.is_file() and p.suffix.lower() in IMAGE_EXTS)
    if not images:
        print(f"No images found in {input_dir}")
        return
    for img_path in images:
        out_path = out_dir / f"{img_path.stem}.png"
        status = process_image(img_path, out_path)
        print(f"OK ({status}): {img_path.name} -> {out_path.relative_to(target) if out_path.is_relative_to(target) else out_path}")


if __name__ == "__main__":
    main()
