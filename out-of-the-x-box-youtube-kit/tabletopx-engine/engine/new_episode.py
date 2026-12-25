"""Scaffold a clean local TabletopX episode folder with Episode DNA & timed SSML."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]

SAMPLE_SSML = """<speak>
  <!-- CHAPTER: The Hook | mood=mystery | start=00:00.0 -->
  <mark name="ch1_open" />
  <break time="300ms" />
  Narrate the opening hook here. Replace this file with your timed SSML script.

  <!-- CHAPTER: The Numbers | mood=analytical | start=00:08.0 -->
  <mark name="ch2_stat" />
  Introduce the decisive metric and contrast the claim against reality.
</speak>
"""


def serpentine_origins(count: int, seed: str) -> list[dict[str, int]]:
    h = int(hashlib.sha256(seed.encode("utf-8")).hexdigest()[:8], 16)
    x_step = 2100 + (h % 260)
    y_step = 1350 + ((h >> 8) % 240)
    origins = []
    for i in range(count):
        row = i // 3
        col = i % 3
        if row % 2 == 1:
            col = 2 - col  # Serpentine sweep prevents repetitive left-to-right pans
        origins.append({"x": 1250 + col * x_step, "y": 1000 + row * y_step})
    return origins


def create_episode(name: str, title: str | None = None, seed: str | None = None) -> Path:
    ep_dir = PROJECT_ROOT / "episodes" / name
    for sub in ("input", "media", "audio", "output"):
        (ep_dir / sub).mkdir(parents=True, exist_ok=True)

    dna_seed = seed or name
    origins = serpentine_origins(2, dna_seed)
    ep_json = {
        "meta": {
            "title": title or name.replace("_", " ").title(),
            "width": 1920,
            "height": 1080,
            "fps": 60,
            "world_width": 8000,
            "world_height": 4000,
            "watermark": "ᴏᴜᴛ ᴏғ ᴛʜᴇ 𝑥 ʙᴏx",
            "spokenLanguage": "Telugu",
            "visualTextLanguage": "English",
            "episodeSeed": dna_seed,
            "sources": [],
        },
        "theme": {"id": "out_of_the_x_box"},
        "chapters": [
            {
                "id": "ch01_hook",
                "title": "01. The Hook",
                "mood": "mystery",
                "stinger": "chapter_stinger",
                "duration": 8.0,
                "worldOrigin": origins[0],
                "camera": [
                    {"t": 0.0, "x": 0, "y": 0, "zoom": 0.96, "rotateZ": 0.0},
                    {"t": 7.6, "x": 40, "y": 20, "zoom": 1.02, "rotateZ": -0.2},
                ],
                "items": [
                    {
                        "id": "hook_title",
                        "type": "torn_paper_headline",
                        "variant": "light",
                        "x": -120,
                        "y": -140,
                        "width": 720,
                        "height": 250,
                        "label": "CHAPTER 01",
                        "headline": "WHAT WENT WRONG?",
                        "rest_rotate": -1.6,
                        "enter_at": 0.25,
                        "enter": {"style": "z_drop"},
                        "exit_at": 7.4,
                        "sfx": "paper_slap",
                    },
                    {
                        "id": "hook_stamp",
                        "type": "stamp_seal_badge",
                        "color": "crimson",
                        "text": "UNEXPLAINED",
                        "subtext": "CASE FILE OPENED",
                        "x": 380,
                        "y": 140,
                        "width": 410,
                        "height": 165,
                        "rest_rotate": -4.2,
                        "enter_at": 2.4,
                        "enter": {"style": "stamp"},
                        "exit_at": 7.4,
                        "sfx": "stamp_hit",
                    },
                ],
            },
            {
                "id": "ch02_numbers",
                "title": "02. The Numbers",
                "mood": "analytical",
                "stinger": "chapter_stinger",
                "duration": 8.0,
                "worldOrigin": origins[1],
                "camera": [
                    {"t": 0.0, "x": 0, "y": 0, "zoom": 0.96, "rotateZ": 0.2, "sfx": "soft_whoosh"},
                    {"t": 7.6, "x": 0, "y": 0, "zoom": 1.0, "rotateZ": 0.0},
                ],
                "items": [
                    {
                        "id": "ch2_counter",
                        "type": "stat_odometer_counter",
                        "variant": "dark",
                        "label": "REPORTED GAP",
                        "prefix": "$",
                        "decimals": 0,
                        "keys": [{"t": 0.4, "value": 0}, {"t": 3.5, "value": 48000000}],
                        "x": 0,
                        "y": -60,
                        "width": 600,
                        "height": 230,
                        "rest_rotate": 1.1,
                        "enter_at": 0.3,
                        "enter": {"style": "slide_in"},
                        "sfx": "card_thud",
                    }
                ],
            },
        ],
    }

    (ep_dir / "episode.json").write_text(json.dumps(ep_json, indent=2, ensure_ascii=False), encoding="utf-8")
    (ep_dir / "input" / "script.ssml").write_text(SAMPLE_SSML, encoding="utf-8")
    (ep_dir / "subtitles.en.srt").write_text(
        "1\n00:00:00,250 --> 00:00:07,500\nWhat actually went wrong?\n\n2\n00:00:08,300 --> 00:00:15,500\nA $48 million gap appeared.\n",
        encoding="utf-8",
    )
    print(f"Scaffolded episode: {ep_dir}")
    return ep_dir


def main() -> None:
    parser = argparse.ArgumentParser(description="Scaffold a new local TabletopX episode folder.")
    parser.add_argument("name", help="Folder slug under episodes/, e.g. ep03_market_crash")
    parser.add_argument("--title", default=None)
    parser.add_argument("--seed", default=None)
    args = parser.parse_args()
    create_episode(args.name, title=args.title, seed=args.seed)


if __name__ == "__main__":
    main()
