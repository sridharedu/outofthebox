"""Unified Iconify search & offline episode icon packer for TabletopX.

Supports unified "prefix:name" format across open-source collections:
  lucide, tabler, ph, mdi, simple-icons, circle-flags

Resolution priority:
  1. Bundled offline core: engine/vendor/icons-core.json
  2. Local Iconify cache:  engine/vendor/iconify_cache/<prefix>.json (or node_modules/@iconify/json)
  3. Optional online Iconify API fetch during CLI pack (NEVER during Playwright rendering).

Usage:
  python engine/cli.py search-icon "shield" [--offline] [--limit 20]
  python engine/cli.py pack-icons episodes/my_ep [--icons lucide:shield,tabler:atom] [--offline]
"""

from __future__ import annotations

import argparse
import json
import re
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any


ENGINE_DIR = Path(__file__).resolve().parent
VENDOR_DIR = ENGINE_DIR / "vendor"
CORE_ICONS_PATH = VENDOR_DIR / "icons-core.json"
CACHE_DIR = VENDOR_DIR / "iconify_cache"
ICONIFY_API = "https://api.iconify.design"
ALLOWED_PREFIXES = ("lucide", "tabler", "ph", "mdi", "simple-icons", "circle-flags")


def load_core_icons() -> dict[str, Any]:
    if not CORE_ICONS_PATH.is_file():
        return {"icons": {}, "aliases": {}}
    return json.loads(CORE_ICONS_PATH.read_text(encoding="utf-8"))


def build_svg(entry: dict[str, Any], width: int = 24, height: int = 24) -> str:
    w = entry.get("width", width)
    h = entry.get("height", height)
    vb = entry.get("viewBox") or f"0 0 {w} {h}"
    body = entry.get("body", "")
    # Preserve multicolor flags without forcing outer stroke
    is_flag = "fill=\"#" in body and "stroke=\"none\"" in body
    if is_flag:
        return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{vb}">{body}</svg>\n'
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{vb}" '
        f'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{body}</svg>\n'
    )


def load_local_collection(prefix: str) -> dict[str, Any] | None:
    candidates = [
        CACHE_DIR / f"{prefix}.json",
        ENGINE_DIR.parent / "node_modules" / "@iconify" / "json" / "json" / f"{prefix}.json",
    ]
    for path in candidates:
        if path.is_file():
            try:
                return json.loads(path.read_text(encoding="utf-8"))
            except ValueError:
                continue
    return None


def search_icons(query: str, limit: int = 20, offline: bool = False) -> list[dict[str, str]]:
    q = query.strip().lower()
    results: list[dict[str, str]] = []
    seen: set[str] = set()

    # 1. Bundled core icons
    core = load_core_icons()
    for icon_id, meta in (core.get("icons") or {}).items():
        hay = " ".join([icon_id, " ".join(meta.get("tags", []))]).lower()
        if not q or q in hay:
            results.append({"id": icon_id, "source": "core"})
            seen.add(icon_id)

    # 2. Local @iconify/json cache collections
    if CACHE_DIR.is_dir():
        for cpath in sorted(CACHE_DIR.glob("*.json")):
            prefix = cpath.stem
            data = load_local_collection(prefix)
            if not data:
                continue
            for name in (data.get("icons") or {}):
                icon_id = f"{prefix}:{name}"
                if icon_id in seen:
                    continue
                if not q or q in name.lower() or q in icon_id.lower():
                    results.append({"id": icon_id, "source": "local_cache"})
                    seen.add(icon_id)
                    if len(results) >= limit * 2:
                        break

    # 3. Optional online Iconify search
    if not offline and len(results) < limit and q:
        url = f"{ICONIFY_API}/search?query={urllib.parse.quote(q)}&limit={limit}"
        try:
            with urllib.request.urlopen(url, timeout=6) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
            for icon_id in payload.get("icons", []):
                if icon_id in seen:
                    continue
                prefix = icon_id.split(":", 1)[0]
                if prefix in ALLOWED_PREFIXES:
                    results.append({"id": icon_id, "source": "iconify_api"})
                    seen.add(icon_id)
        except (urllib.error.URLError, TimeoutError, ValueError, OSError):
            pass

    return results[: max(1, limit)]


def resolve_icon_svg(icon_id: str, offline: bool = False) -> tuple[str | None, str]:
    raw = icon_id.strip().lower()
    core = load_core_icons()
    aliases = core.get("aliases") or {}
    if raw in aliases:
        raw = aliases[raw]
    elif ":" not in raw:
        raw = f"lucide:{raw}"

    if raw in (core.get("icons") or {}):
        return build_svg(core["icons"][raw]), "core"

    prefix, name = raw.split(":", 1)
    collection = load_local_collection(prefix)
    if collection and name in (collection.get("icons") or {}):
        icon = dict(collection["icons"][name])
        icon.setdefault("width", collection.get("width", 24))
        icon.setdefault("height", collection.get("height", 24))
        return build_svg(icon), "local_cache"

    if not offline:
        url = f"{ICONIFY_API}/{urllib.parse.quote(prefix)}/{urllib.parse.quote(name)}.svg"
        try:
            with urllib.request.urlopen(url, timeout=6) as resp:
                svg = resp.read().decode("utf-8")
            if "<svg" in svg:
                return svg, "iconify_api"
        except (urllib.error.URLError, TimeoutError, ValueError, OSError):
            pass

    return None, "missing"


def collect_episode_icons(data: dict[str, Any]) -> set[str]:
    found: set[str] = set()
    icon_pat = re.compile(r"^(lucide|tabler|ph|mdi|simple-icons|circle-flags):[a-z0-9-]+$")

    def walk(obj: Any) -> None:
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k in ("icon", "iconify", "icon_id") and isinstance(v, str) and icon_pat.match(v.strip().lower()):
                    found.add(v.strip().lower())
                else:
                    walk(v)
        elif isinstance(obj, list):
            for x in obj:
                walk(x)

    walk(data)
    return found


def pack_episode_icons(ep_dir: Path, extra_icons: list[str] | None = None, offline: bool = False) -> dict[str, Any]:
    ep_json = ep_dir / "episode.json" if (ep_dir / "episode.json").is_file() else ep_dir / "storyboard.json"
    if not ep_json.is_file():
        raise FileNotFoundError(f"Episode JSON not found inside {ep_dir}")

    data = json.loads(ep_json.read_text(encoding="utf-8"))
    requested = collect_episode_icons(data)
    for icon in extra_icons or []:
        t = icon.strip().lower()
        if t:
            requested.add(t)

    icons_dir = ep_dir / "media" / "icons"
    icons_dir.mkdir(parents=True, exist_ok=True)

    icon_assets = dict(data.get("icon_assets") or {})
    packed: list[dict[str, str]] = []
    missing: list[str] = []

    for icon_id in sorted(requested):
        svg, source = resolve_icon_svg(icon_id, offline=offline)
        if svg is None:
            missing.append(icon_id)
            continue
        norm_id = icon_id if ":" in icon_id else f"lucide:{icon_id}"
        safe_name = re.sub(r"[^a-zA-Z0-9_-]+", "__", norm_id) + ".svg"
        out_path = icons_dir / safe_name
        out_path.write_text(svg, encoding="utf-8")
        rel_path = f"media/icons/{safe_name}"
        icon_assets[norm_id] = rel_path
        packed.append({"id": norm_id, "path": rel_path, "source": source})

    if packed:
        data["icon_assets"] = icon_assets
        ep_json.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")

    return {"episode": str(ep_json), "packed": packed, "missing": missing}


def main() -> None:
    parser = argparse.ArgumentParser(description="TabletopX Iconify search & offline episode icon packer.")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_search = sub.add_parser("search", help="Search Iconify icons across core, local cache, and optional API")
    p_search.add_argument("query", help="Icon keyword, e.g. shield, brain, clock")
    p_search.add_argument("--limit", type=int, default=20)
    p_search.add_argument("--offline", action="store_true", help="Disable online Iconify API fallback")
    p_search.add_argument("--json", action="store_true")

    p_pack = sub.add_parser("pack", help="Pack episode icons into episodes/<name>/media/icons/ and register in episode.json")
    p_pack.add_argument("episode_dir", type=Path, help="Episode directory path")
    p_pack.add_argument("--icons", default="", help="Optional comma-separated icon IDs, e.g. lucide:shield,circle-flags:in")
    p_pack.add_argument("--offline", action="store_true", help="Disable online Iconify API fallback")

    args = parser.parse_args()
    if args.cmd == "search":
        hits = search_icons(args.query, limit=args.limit, offline=args.offline)
        if args.json:
            print(json.dumps(hits, indent=2))
            return
        if not hits:
            print("No matching icons found.")
            return
        for h in hits:
            print(f"  {h['id']:<32} ({h['source']})")
    elif args.cmd == "pack":
        extras = [s.strip() for s in args.icons.split(",") if s.strip()]
        res = pack_episode_icons(args.episode_dir.resolve(), extra_icons=extras, offline=args.offline)
        print(f"Packed {len(res['packed'])} icon(s) into {res['episode']}.")
        for item in res["packed"]:
            print(f"  OK  {item['id']} -> {item['path']} ({item['source']})")
        for m in res["missing"]:
            print(f"  MISS {m} (not in core/cache or offline)")


if __name__ == "__main__":
    main()
