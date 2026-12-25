"""Unified offline CLI entry point for TabletopX (Windows 11 / Linux / macOS)."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path


ENGINE_DIR = Path(__file__).resolve().parent
COMMANDS = {
    "render": "render.py",
    "validate": "validate.py",
    "new-episode": "new_episode.py",
    "parse-ssml": "ssml_parser.py",
    "prep-media": "prep_media.py",
    "build-presets": "build_presets.py",
    "build-catalog": "catalog.py",
    "synth-sfx": "foley_synth.py",
}


def main() -> None:
    if len(sys.argv) < 2 or sys.argv[1] in ("-h", "--help"):
        print("TabletopX Offline Engine CLI")
        print("Usage: python engine/cli.py <command> [args...]")
        print("\nCommands:")
        for cmd, script in COMMANDS.items():
            print(f"  {cmd:<15} -> engine/{script}")
        print("\nPreviewer: open engine/preview.html via local server (or run: python -m http.server 3000)")
        return
    cmd = sys.argv[1]
    if cmd not in COMMANDS:
        print(f"Unknown command: {cmd!r}. Valid: {', '.join(COMMANDS)}")
        raise SystemExit(2)
    script = ENGINE_DIR / COMMANDS[cmd]
    raise SystemExit(subprocess.call([sys.executable, str(script), *sys.argv[2:]]))


if __name__ == "__main__":
    main()
