"""Unified offline CLI entry point for TabletopX (Windows 11 / Linux / macOS)."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path


ENGINE_DIR = Path(__file__).resolve().parent
COMMANDS: dict[str, tuple[str, list[str]]] = {
    "render": ("render.py", []),
    "validate": ("validate.py", []),
    "new-episode": ("new_episode.py", []),
    "ingest-media": ("ingest_media.py", []),
    "capture-evidence": ("capture_evidence.py", []),
    "direct": ("auto_director.py", []),
    "parse-ssml": ("ssml_parser.py", []),
    "prep-media": ("prep_media.py", []),
    "build-presets": ("build_presets.py", []),
    "build-catalog": ("catalog.py", []),
    "synth-sfx": ("foley_synth.py", []),
    "search-anim": ("search_anim.py", []),
    "search-icon": ("icon_tools.py", ["search"]),
    "pack-icons": ("icon_tools.py", ["pack"]),
    "remove-bg": ("remove_bg.py", []),
    "extract-docs": ("extract_docs.py", []),
    "export-subs": ("export_subs.py", []),
    "fetch-vendors": ("fetch_vendors.py", []),
    "studio": ("studio.py", []),
    "studio-thumbs": ("studio_thumbs.py", []),
}


def main() -> None:
    if len(sys.argv) < 2 or sys.argv[1] in ("-h", "--help"):
        print("TabletopX Offline Engine CLI")
        print("Usage: python engine/cli.py <command> [args...]")
        print("\nCommands:")
        for cmd, (script, prefix) in COMMANDS.items():
            extra = (" " + " ".join(prefix)) if prefix else ""
            print(f"  {cmd:<15} -> engine/{script}{extra}")
        print("\nPreviewer: open engine/preview.html via local server (or run: python -m http.server 3000)")
        return
    cmd = sys.argv[1]
    if cmd not in COMMANDS:
        print(f"Unknown command: {cmd!r}. Valid: {', '.join(COMMANDS)}")
        raise SystemExit(2)
    script_name, prefix = COMMANDS[cmd]
    script = ENGINE_DIR / script_name
    raise SystemExit(subprocess.call([sys.executable, str(script), *prefix, *sys.argv[2:]]))


if __name__ == "__main__":
    main()
