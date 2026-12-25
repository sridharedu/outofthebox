"""Offline document & saved-HTML snippet extractor for TabletopX episodes.

Scans PDFs and saved HTML web pages inside episodes/<name>/input/ (or a single file)
and pulls clean quotes, headings, and notable numbers into extracted_snippets.json.
Uses `pypdf` for PDFs and `beautifulsoup4` for HTML when installed, with built-in
Python stdlib html.parser fallback so HTML extraction always works offline.

Usage:
  python engine/cli.py extract-docs episodes/my_ep
  python engine/cli.py extract-docs path/to/article.html --out snippets.json
"""

from __future__ import annotations

import argparse
import html.parser
import json
import re
from pathlib import Path
from typing import Any


NUM_RE = re.compile(r"(?:[$€£₹]\s?\d[\d,.]*(?:\s?(?:billion|million|trillion|crore|lakh|B|M|K|%))?|\b\d+(?:\.\d+)?%|\b(?:19|20)\d{2}\b)", re.IGNORECASE)
SENT_RE = re.compile(r"(?<=[.!?])\s+")


class _SimpleHTMLText(html.parser.HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self._skip = False
        self._in_head = False
        self.headings: list[str] = []
        self.chunks: list[str] = []
        self._cur_heading: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        if t in ("script", "style", "noscript"):
            self._skip = True
        elif t in ("h1", "h2", "h3"):
            self._in_head = True
            self._cur_heading = []

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t in ("script", "style", "noscript"):
            self._skip = False
        elif t in ("h1", "h2", "h3") and self._in_head:
            text = " ".join("".join(self._cur_heading).split())
            if text:
                self.headings.append(text)
            self._in_head = False

    def handle_data(self, data: str) -> None:
        if self._skip:
            return
        if self._in_head:
            self._cur_heading.append(data)
        self.chunks.append(data)


def extract_html(path: Path) -> dict[str, Any]:
    raw = path.read_text(encoding="utf-8", errors="replace")
    headings: list[str] = []
    text = ""
    parser_used = "stdlib_html_parser"
    try:
        from bs4 import BeautifulSoup  # type: ignore

        soup = BeautifulSoup(raw, "html.parser")
        for tag in soup(["script", "style", "noscript"]):
            tag.decompose()
        headings = [" ".join(h.get_text(" ", strip=True).split()) for h in soup.find_all(["h1", "h2", "h3"])]
        text = " ".join(soup.get_text(" ", strip=True).split())
        parser_used = "beautifulsoup4"
    except ImportError:
        p = _SimpleHTMLText()
        p.feed(raw)
        headings = p.headings
        text = " ".join(" ".join(p.chunks).split())

    return summarize_text(path.name, "html", parser_used, text, headings)


def extract_pdf(path: Path) -> dict[str, Any]:
    try:
        from pypdf import PdfReader  # type: ignore

        reader = PdfReader(str(path))
        pages = [page.extract_text() or "" for page in reader.pages[:40]]
        text = " ".join(" ".join(pages).split())
        return summarize_text(path.name, "pdf", "pypdf", text, [])
    except ImportError:
        return {
            "source": path.name,
            "type": "pdf",
            "parser": "missing_pypdf",
            "note": "Install optional PDF support with: pip install pypdf",
            "headings": [],
            "quotes": [],
            "numbers": [],
        }


def summarize_text(source: str, kind: str, parser_used: str, text: str, headings: list[str]) -> dict[str, Any]:
    sentences = [s.strip() for s in SENT_RE.split(text) if 35 <= len(s.strip()) <= 260]
    quotes: list[str] = []
    for s in sentences:
        if any(ch in s for ch in ('"', "“", "”", "%", "$", "₹")) or len(quotes) < 6:
            quotes.append(s)
        if len(quotes) >= 12:
            break

    numbers_seen: set[str] = set()
    numbers: list[str] = []
    for m in NUM_RE.finditer(text):
        tok = m.group(0).strip()
        if tok not in numbers_seen:
            numbers_seen.add(tok)
            numbers.append(tok)
        if len(numbers) >= 24:
            break

    return {
        "source": source,
        "type": kind,
        "parser": parser_used,
        "headings": headings[:12],
        "quotes": quotes,
        "numbers": numbers,
    }


def extract_target(target: Path) -> list[dict[str, Any]]:
    if target.is_file():
        files = [target]
    else:
        in_dir = target / "input" if (target / "input").is_dir() else target
        files = sorted(p for p in in_dir.iterdir() if p.is_file() and p.suffix.lower() in {".pdf", ".html", ".htm"})
    out: list[dict[str, Any]] = []
    for f in files:
        if f.suffix.lower() == ".pdf":
            out.append(extract_pdf(f))
        else:
            out.append(extract_html(f))
    return out


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract quotes, headings, and numbers from local PDFs/HTML.")
    parser.add_argument("target", type=Path, help="Episode directory or single PDF/HTML file")
    parser.add_argument("--out", type=Path, default=None, help="Output JSON path")
    args = parser.parse_args()

    target = args.target.resolve()
    if not target.exists():
        raise FileNotFoundError(f"Target not found: {target}")
    results = extract_target(target)
    if args.out:
        out_path = args.out.resolve()
    elif target.is_dir():
        out_dir = target / "input" if (target / "input").is_dir() else target
        out_path = out_dir / "extracted_snippets.json"
    else:
        out_path = target.with_suffix(".snippets.json")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps({"schema": "tabletopx-snippets-v1", "sources": results}, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Extracted {len(results)} document(s) -> {out_path}")


if __name__ == "__main__":
    main()
