"""Fast offline search across all 500 TabletopX animations using catalog_index.json.

Usage:
  python engine/cli.py search-anim "chokepoint map" --mood tension --category time_spatial
  python engine/cli.py search-anim "reveal hidden variable" --beat reveal --limit 10 --json
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Any


INDEX_PATH = Path(__file__).resolve().parent / "plugins" / "catalog_index.json"


def load_index(index_path: Path = INDEX_PATH) -> list[dict[str, Any]]:
    if not index_path.is_file():
        raise FileNotFoundError(f"catalog_index.json not found at {index_path}. Run: python engine/cli.py build-catalog")
    data = json.loads(index_path.read_text(encoding="utf-8"))
    return list(data.get("items", []))


def score_item(item: dict[str, Any], tokens: list[str]) -> int:
    if not tokens:
        return 1
    hay_id = str(item.get("id", "")).lower()
    hay_eng = str(item.get("engine", "")).lower()
    hay_var = str(item.get("variant", "")).lower()
    hay_tags = " ".join(str(t).lower() for t in item.get("tags", []))
    hay_sum = str(item.get("oneLineSummary", "")).lower()
    hay_cat = str(item.get("category", "")).lower()

    score = 0
    for tok in tokens:
        if tok in hay_id:
            score += 6
        if tok in hay_eng or tok in hay_var:
            score += 4
        if tok in hay_tags:
            score += 4
        if tok in hay_cat:
            score += 2
        if tok in hay_sum:
            score += 2
    return score


def search_animations(
    query: str = "",
    mood: str | None = None,
    category: str | None = None,
    beat: str | None = None,
    limit: int = 15,
    index_path: Path = INDEX_PATH,
) -> list[dict[str, Any]]:
    items = load_index(index_path)
    tokens = [t for t in re.split(r"[^a-z0-9]+", query.lower()) if t]
    m_filter = mood.lower().strip() if mood else None
    c_filter = category.lower().strip() if category else None
    b_filter = beat.lower().strip() if beat else None

    ranked: list[tuple[int, dict[str, Any]]] = []
    for item in items:
        if c_filter and str(item.get("category", "")).lower() != c_filter:
            continue
        if m_filter and m_filter not in [str(m).lower() for m in item.get("moodAffinity", [])]:
            continue
        if b_filter and b_filter not in [str(b).lower() for b in item.get("beatPurpose", [])]:
            continue
        sc = score_item(item, tokens)
        if sc > 0:
            ranked.append((sc, item))

    ranked.sort(key=lambda pair: (-pair[0], pair[1].get("id", "")))
    return [pair[1] for pair in ranked[: max(1, limit)]]


def main() -> None:
    parser = argparse.ArgumentParser(description="Query TabletopX catalog_index.json across all 500 animations.")
    parser.add_argument("query", nargs="?", default="", help="Spoken concept, keyword, or visual metaphor")
    parser.add_argument("--mood", default=None, help="Filter by mood: tension|mystery|analytical|reveal|calm")
    parser.add_argument("--category", default=None, help="Filter by category id")
    parser.add_argument("--beat", default=None, help="Filter by beatPurpose: hook|proof|twist|comparison|timeline|reveal|transition")
    parser.add_argument("--limit", type=int, default=15, help="Max results (default: 15)")
    parser.add_argument("--json", action="store_true", help="Emit JSON output")
    args = parser.parse_args()

    results = search_animations(args.query, args.mood, args.category, args.beat, args.limit)
    if args.json:
        print(json.dumps(results, indent=2, ensure_ascii=False))
        return
    if not results:
        print("No matching animations found.")
        return
    print(f"Found {len(results)} matching animation(s):")
    for r in results:
        moods = ",".join(r.get("moodAffinity", []))
        beats = ",".join(r.get("beatPurpose", []))
        print(f"  {r['id']:<42} [{r['category']}]  beats={beats}  moods={moods}")
        print(f"    {r.get('oneLineSummary', '')}")


if __name__ == "__main__":
    main()
