"""Safe media-ingest and deterministic beat-mapping CLI for TabletopX (Mode 2).

Handles local screenshots, images, PDFs, saved HTML pages, audio, and video clips
without mutating originals in `input/`. Remote URL fetching is DISABLED unless
explicitly requested via `--fetch-url`, keeping `validate.py` and `render.py`
strictly offline.

Usage:
  python engine/cli.py ingest-media --episode episodes/my_ep
  python engine/cli.py ingest-media --episode episodes/my_ep --fetch-url https://example.com/photo.jpg --license "CC BY 4.0" --attribution "Author"
  python engine/cli.py ingest-media --episode episodes/my_ep --approve asset_01=ch01_hook
  python engine/cli.py ingest-media --episode episodes/my_ep --reject asset_02
"""

from __future__ import annotations

import argparse
import hashlib
import json
import mimetypes
import re
import shutil
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from extract_docs import extract_html, extract_pdf
from ssml_parser import parse_ssml


IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".svg"}
VIDEO_EXTS = {".mp4", ".mov", ".webm", ".mkv", ".avi", ".m4v"}
AUDIO_EXTS = {".wav", ".mp3", ".m4a", ".ogg", ".flac"}
DOC_EXTS = {".pdf", ".html", ".htm"}
ALL_SUPPORTED = IMAGE_EXTS | VIDEO_EXTS | AUDIO_EXTS | DOC_EXTS

STOPWORDS = {
    "the", "and", "for", "that", "this", "with", "from", "into", "your", "have",
    "will", "what", "when", "where", "which", "about", "there", "their", "then",
    "than", "also", "more", "some", "such", "only", "over", "just", "here", "does",
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def classify_media(path: Path) -> str:
    ext = path.suffix.lower()
    if ext in IMAGE_EXTS:
        return "image"
    if ext in VIDEO_EXTS:
        return "video"
    if ext in AUDIO_EXTS:
        return "audio"
    if ext == ".pdf":
        return "pdf"
    if ext in (".html", ".htm"):
        return "html"
    return "unsupported"


def tokenize(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9]{3,}", text.lower())
    return {w for w in words if w not in STOPWORDS}


def load_json(path: Path, default: dict[str, Any]) -> dict[str, Any]:
    if path.is_file():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            pass
    return default


def save_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")


def extract_doc_text(path: Path, kind: str) -> str:
    if kind == "html":
        info = extract_html(path)
    elif kind == "pdf":
        info = extract_pdf(path)
    else:
        return ""
    parts = list(info.get("headings") or []) + list(info.get("quotes") or []) + list(info.get("numbers") or [])
    return " ".join(str(p) for p in parts)


def fetch_url_to_media(
    url: str,
    media_dir: Path,
    filename: str | None = None,
    license_name: str | None = None,
    attribution: str | None = None,
    timeout: float = 20.0,
) -> dict[str, Any]:
    parsed = urllib.parse.urlparse(url.strip())
    if parsed.scheme.lower() not in ("http", "https"):
        raise ValueError(f"Only http:// or https:// URLs are supported for explicit intake: {url!r}")
    if not parsed.netloc:
        raise ValueError(f"Invalid URL (missing host): {url!r}")

    media_dir.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "TabletopX-MediaIngest/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        content_type = (resp.headers.get("Content-Type") or "").split(";", 1)[0].strip().lower()
        data = resp.read()

    if filename:
        out_name = Path(filename).name
    else:
        url_name = Path(urllib.parse.unquote(parsed.path)).name
        ext = Path(url_name).suffix.lower()
        if not ext and content_type:
            guessed = mimetypes.guess_extension(content_type) or ""
            ext = ".jpg" if guessed == ".jpe" else guessed
        stem = re.sub(r"[^a-zA-Z0-9._-]+", "_", Path(url_name).stem or "fetched_asset").strip("_") or "fetched_asset"
        out_name = f"{stem}{ext or '.bin'}"

    dest = media_dir / out_name
    if dest.exists():
        digest_short = hashlib.sha256(data).hexdigest()[:8]
        dest = media_dir / f"{dest.stem}_{digest_short}{dest.suffix}"
    dest.write_bytes(data)

    return {
        "source_type": "fetched_url",
        "source_url": url,
        "local_path": f"media/{dest.name}",
        "kind": classify_media(dest),
        "bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "content_type": content_type or None,
        "license": license_name or "UNVERIFIED — confirm before publish",
        "attribution": attribution or "UNVERIFIED — add creator/source credit",
        "fetched_at": datetime.now(timezone.utc).isoformat(),
    }


def write_sources_md(episode_dir: Path, manifest: dict[str, Any]) -> Path:
    lines = [
        "# Episode Media Sources & Attribution",
        "",
        "Generated by `python engine/cli.py ingest-media`. Verify every `UNVERIFIED` license before publishing.",
        "",
        "| ID | File | Type | Origin | License | Attribution | SHA-256 (prefix) |",
        "| --- | --- | --- | --- | --- | --- | --- |",
    ]
    for asset in manifest.get("assets", []):
        origin = asset.get("source_url") or asset.get("original_path") or "local"
        lines.append(
            f"| `{asset['id']}` | `{asset['local_path']}` | {asset['kind']} | "
            f"{origin} | {asset.get('license', 'UNVERIFIED')} | {asset.get('attribution', '—')} | "
            f"`{asset['sha256'][:12]}` |"
        )
    out = episode_dir / "media" / "SOURCES.md"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return out


def collect_beats(episode_dir: Path, ssml_path: Path | None) -> list[dict[str, Any]]:
    beats: list[dict[str, Any]] = []
    if ssml_path and ssml_path.is_file():
        parsed = parse_ssml(ssml_path.read_text(encoding="utf-8"))
        for ch in parsed.get("chapters", []):
            ch_text = f"{ch.get('title', '')} {ch.get('mood', '')}"
            marks = ch.get("marks") or []
            if marks:
                for mk in marks:
                    beats.append({
                        "beat_id": mk["name"],
                        "chapter_id": ch["id"],
                        "at": mk.get("at", ch.get("start", 0.0)),
                        "text": f"{ch_text} {mk.get('name', '').replace('_', ' ')} {mk.get('text', '')}",
                    })
            else:
                beats.append({
                    "beat_id": ch["id"],
                    "chapter_id": ch["id"],
                    "at": ch.get("start", 0.0),
                    "text": ch_text,
                })
        return beats

    ep_json = episode_dir / "episode.json"
    if not ep_json.is_file():
        ep_json = episode_dir / "storyboard.json"
    if ep_json.is_file():
        data = load_json(ep_json, {})
        for ch in data.get("chapters", []):
            snippet = " ".join(
                str(it.get("headline") or it.get("title") or it.get("label") or "")
                for it in ch.get("items", [])
            )
            beats.append({
                "beat_id": ch.get("id", "ch"),
                "chapter_id": ch.get("id", "ch"),
                "at": ch.get("start_at", ch.get("start", 0.0)),
                "text": f"{ch.get('title', '')} {snippet}",
            })
        if not beats and data.get("items"):
            for it in data["items"]:
                beats.append({
                    "beat_id": it.get("id", "item"),
                    "chapter_id": "storyboard",
                    "at": it.get("enter_at", 0.0),
                    "text": f"{it.get('id', '')} {it.get('headline', '')} {it.get('title', '')} {it.get('caption', '')}",
                })
    return beats


def propose_beat_mapping(
    assets: list[dict[str, Any]],
    beats: list[dict[str, Any]],
    existing: dict[str, Any],
) -> dict[str, Any]:
    prev_by_id = {m["asset_id"]: m for m in existing.get("mappings", []) if isinstance(m, dict) and "asset_id" in m}
    beat_tokens = [(b, tokenize(b["text"])) for b in beats]
    mappings: list[dict[str, Any]] = []

    for asset in assets:
        aid = asset["id"]
        if asset["kind"] in ("unsupported", "audio"):
            continue
        prev = prev_by_id.get(aid)
        if prev and prev.get("human_decision") in ("approved", "rejected"):
            mappings.append(prev)
            continue

        asset_text = f"{Path(asset['local_path']).stem.replace('_', ' ').replace('-', ' ')} {asset.get('extracted_preview', '')}"
        a_toks = tokenize(asset_text)
        best_beat: dict[str, Any] | None = None
        best_score = 0.0
        best_overlap: list[str] = []
        for beat, b_toks in beat_tokens:
            overlap = sorted(a_toks & b_toks)
            if not overlap:
                continue
            score = len(overlap) / max(1, min(len(a_toks), len(b_toks)))
            if score > best_score:
                best_score = score
                best_beat = beat
                best_overlap = overlap

        if best_beat and best_score >= 0.5 and len(best_overlap) >= 2:
            status = "auto_matched"
            fallback = None
        elif best_beat and best_score > 0:
            status = "needs_review"
            fallback = "procedural"
        else:
            status = "unmapped"
            fallback = "procedural"

        mappings.append({
            "asset_id": aid,
            "local_path": asset["local_path"],
            "kind": asset["kind"],
            "beat_id": best_beat["beat_id"] if best_beat else None,
            "chapter_id": best_beat["chapter_id"] if best_beat else None,
            "at": best_beat["at"] if best_beat else None,
            "confidence": round(best_score, 3),
            "matched_terms": best_overlap,
            "status": status,
            "fallback": fallback,
            "human_decision": None,
        })

    return {
        "schema": "tabletopx-beat-mapping-v1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "beat_count": len(beats),
        "needs_review_count": sum(1 for m in mappings if m["status"] == "needs_review"),
        "mappings": mappings,
    }


def ingest_local_inputs(episode_dir: Path, manifest: dict[str, Any]) -> int:
    media_dir = episode_dir / "media"
    media_dir.mkdir(parents=True, exist_ok=True)
    input_dir = episode_dir / "input"
    existing_hashes = {a["sha256"]: a for a in manifest.get("assets", []) if "sha256" in a}
    added = 0

    scan_dirs: list[tuple[Path, str]] = []
    if input_dir.is_dir():
        scan_dirs.append((input_dir, "local_input"))
    if media_dir.is_dir():
        scan_dirs.append((media_dir, "local_media"))

    for folder, source_type in scan_dirs:
        for path in sorted(folder.iterdir()):
            if not path.is_file():
                continue
            if path.name in ("script.ssml", "script.xml", "voiceover.wav", "manifest.json", "beat_mapping.json", "SOURCES.md", "extracted_snippets.json"):
                continue
            kind = classify_media(path)
            if kind == "unsupported":
                continue
            digest = sha256_file(path)
            if digest in existing_hashes:
                continue

            if source_type == "local_input":
                dest = media_dir / path.name
                if dest.exists() and sha256_file(dest) != digest:
                    dest = media_dir / f"{path.stem}_{digest[:8]}{path.suffix}"
                if not dest.exists():
                    shutil.copy2(path, dest)
                rel_path = f"media/{dest.name}"
                orig_path = f"input/{path.name}"
            else:
                rel_path = f"media/{path.name}"
                orig_path = rel_path

            asset_id = f"asset_{len(manifest['assets']) + 1:03d}"
            entry: dict[str, Any] = {
                "id": asset_id,
                "source_type": source_type,
                "original_path": orig_path,
                "local_path": rel_path,
                "kind": kind,
                "bytes": path.stat().st_size,
                "sha256": digest,
                "license": "USER_SUPPLIED — confirm rights before publish",
                "attribution": "User-supplied local file",
                "ingested_at": datetime.now(timezone.utc).isoformat(),
            }
            if kind in ("pdf", "html"):
                entry["extracted_preview"] = extract_doc_text(path, kind)[:600]
            manifest["assets"].append(entry)
            existing_hashes[digest] = entry
            added += 1
    return added


def apply_decision(mapping: dict[str, Any], approve: str | None, reject: str | None) -> None:
    if approve:
        if "=" not in approve:
            raise ValueError("--approve requires format <asset_id>=<beat_id>")
        aid, target_beat = approve.split("=", 1)
        aid, target_beat = aid.strip(), target_beat.strip()
        for m in mapping.get("mappings", []):
            if m.get("asset_id") == aid:
                m["beat_id"] = target_beat
                m["status"] = "auto_matched"
                m["fallback"] = None
                m["human_decision"] = "approved"
                print(f"Approved {aid} -> beat {target_beat}")
                return
        raise ValueError(f"Asset id not found in beat_mapping.json: {aid!r}")
    if reject:
        aid = reject.strip()
        for m in mapping.get("mappings", []):
            if m.get("asset_id") == aid:
                m["beat_id"] = None
                m["status"] = "unmapped"
                m["fallback"] = "procedural"
                m["human_decision"] = "rejected"
                print(f"Rejected {aid} -> procedural fallback")
                return
        raise ValueError(f"Asset id not found in beat_mapping.json: {aid!r}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest local episode media (or explicitly fetch a URL) and propose narration beat mappings.")
    parser.add_argument("--episode", type=Path, required=True, help="Path to episodes/<name>/ directory")
    parser.add_argument("--ssml", type=Path, default=None, help="Optional timed SSML script path (default: <episode>/input/script.ssml)")
    parser.add_argument("--fetch-url", default=None, help="Explicit opt-in URL to download into <episode>/media/ and record in SOURCES.md")
    parser.add_argument("--filename", default=None, help="Optional local filename override for --fetch-url")
    parser.add_argument("--license", default=None, help="License note for --fetch-url")
    parser.add_argument("--attribution", default=None, help="Attribution credit for --fetch-url")
    parser.add_argument("--approve", default=None, help="Approve a beat mapping: <asset_id>=<beat_id>")
    parser.add_argument("--reject", default=None, help="Reject a beat mapping and use procedural fallback: <asset_id>")
    args = parser.parse_args()

    episode_dir = args.episode.resolve()
    if not episode_dir.is_dir():
        raise FileNotFoundError(f"Episode directory not found: {episode_dir}")

    media_dir = episode_dir / "media"
    manifest_path = media_dir / "manifest.json"
    mapping_path = media_dir / "beat_mapping.json"
    manifest = load_json(manifest_path, {"schema": "tabletopx-media-manifest-v1", "assets": []})

    if args.approve or args.reject:
        mapping = load_json(mapping_path, {"schema": "tabletopx-beat-mapping-v1", "mappings": []})
        apply_decision(mapping, args.approve, args.reject)
        mapping["needs_review_count"] = sum(1 for m in mapping.get("mappings", []) if m.get("status") == "needs_review")
        save_json(mapping_path, mapping)
        return

    if args.fetch_url:
        fetched = fetch_url_to_media(
            args.fetch_url,
            media_dir,
            filename=args.filename,
            license_name=args.license,
            attribution=args.attribution,
        )
        fetched["id"] = f"asset_{len(manifest['assets']) + 1:03d}"
        manifest["assets"].append(fetched)
        print(f"Fetched -> {fetched['local_path']} (sha256={fetched['sha256'][:12]})")

    added = ingest_local_inputs(episode_dir, manifest)
    save_json(manifest_path, manifest)
    sources_md = write_sources_md(episode_dir, manifest)

    ssml_path = args.ssml.resolve() if args.ssml else (episode_dir / "input" / "script.ssml")
    beats = collect_beats(episode_dir, ssml_path if ssml_path.is_file() else None)
    existing_mapping = load_json(mapping_path, {})
    mapping = propose_beat_mapping(manifest["assets"], beats, existing_mapping)
    save_json(mapping_path, mapping)

    print(
        f"Ingested {added} new local file(s); total={len(manifest['assets'])} asset(s), "
        f"{len(beats)} beat(s), {mapping['needs_review_count']} needing review. "
        f"Manifest -> {manifest_path} | Sources -> {sources_md} | Mapping -> {mapping_path}"
    )


if __name__ == "__main__":
    main()
