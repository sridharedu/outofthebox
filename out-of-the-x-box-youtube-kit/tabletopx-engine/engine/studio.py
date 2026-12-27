"""Zero-dependency offline localhost server & API for TabletopX Studio v2.

Usage:
  python engine/cli.py studio [--port 8765] [--no-open]
"""

from __future__ import annotations

import argparse
import functools
import json
import mimetypes
import re
import socket
import subprocess
import sys
import threading
import time
import urllib.parse
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

ENGINE_DIR = Path(__file__).resolve().parent
ROOT_DIR = ENGINE_DIR.parent
PLUGINS_DIR = ENGINE_DIR / "plugins"
THUMBS_DIR = PLUGINS_DIR / ".thumbs"
VENDOR_DIR = ENGINE_DIR / "vendor"
THEMES_DIR = ENGINE_DIR / "themes"
SFX_DIR = ENGINE_DIR / "sfx"
FONTS_DIR = ENGINE_DIR / "fonts"
TEXTURES_DIR = ENGINE_DIR / "textures"
EPISODES_DIR = ROOT_DIR / "episodes"
MATRIX_MD = ROOT_DIR / "docs" / "ANIMATION_APPROVAL_MATRIX.md"

PLUGIN_ID_RE = re.compile(r"^[a-z][a-z0-9_]{2,40}$")
ALLOWED_CATEGORIES = {
    "data_finance",
    "digital_social",
    "editorial_paper",
    "time_spatial",
    "systems_metaphors",
    "hooks_callouts",
    "user_media",
    "science_history_objects",
    "narrative_psychology",
}
ALLOWED_ENTRIES = {
    "air_glide", "z_drop", "slow_drop", "slide_in", "tape_down", "stamp",
    "unroll", "throw", "slam", "place", "slide", "coin", "pop",
    "map_unfold", "popup_hinge", "tear_extract", "paper_riffle", "pin_anchor", "ticker_feed",
    "ex1_tag_drop", "feather_camera_drop", "feather_drop",
}
VENDOR_CHECKS = [
    ("lucide", "Lucide Icons UMD", "lucide.min.js", "Icon pack runtime"),
    ("d3Geo", "D3-Geo UMD", "d3-geo.min.js", "Map projections"),
    ("topojson", "TopoJSON Client", "topojson-client.min.js", "Vector map decoding"),
    ("katex", "KaTeX", "katex.min.js", "Math typesetting"),
    ("rough", "Rough.js", "rough.min.js", "Hand-drawn SVG strokes"),
    ("lottie", "Lottie Web", "lottie.min.js", "Vector animation playback"),
    ("chart", "Chart.js", "chart.umd.min.js", "Canvas charts"),
    ("iconsCore", "Offline Icons Core", "icons-core.json", "Bundled Iconify glyphs"),
    ("worldMap", "World Map GeoJSON", "maps/world-110m.json", "World baseline map"),
    ("indiaMap", "India States GeoJSON", "maps/india-states.json", "India state boundaries"),
]


def parse_approval_matrix() -> dict[str, list[dict[str, str]]]:
    sections: dict[str, list[dict[str, str]]] = {
        "entrances": [],
        "camera": [],
        "subsystems": [],
        "plugins": [],
    }
    if not MATRIX_MD.is_file():
        return sections
    current_key = ""
    for raw in MATRIX_MD.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw.strip()
        if line.startswith("## 1."):
            current_key = "entrances"
        elif line.startswith("## 2."):
            current_key = "camera"
        elif line.startswith("## 3."):
            current_key = "subsystems"
        elif line.startswith("## 4."):
            current_key = "plugins"
        elif line.startswith("## "):
            current_key = ""
        elif current_key and line.startswith("|") and not line.startswith("|---") and not line.startswith("| ---"):
            parts = [p.strip().strip("`") for p in line.strip("|").split("|")]
            if len(parts) >= 2 and parts[0] not in ("Style", "Feature", "Subsystem", "Plugin"):
                name = parts[0]
                status = parts[1].upper()
                notes = parts[2] if len(parts) >= 3 else ""
                if status in ("APPROVED", "TESTED_EP01", "NEEDS_POLISH", "UNTESTED"):
                    sections[current_key].append({"id": name, "status": status, "notes": notes})
    return sections


def build_inventory() -> dict[str, Any]:
    cat_index = {}
    idx_path = PLUGINS_DIR / "catalog_index.json"
    if idx_path.is_file():
        try:
            cat_index = json.loads(idx_path.read_text(encoding="utf-8"))
        except Exception:
            cat_index = {}

    vendors = []
    for key, label, rel, purpose in VENDOR_CHECKS:
        p = VENDOR_DIR / rel
        exists = p.is_file()
        vendors.append({
            "key": key,
            "label": label,
            "file": f"vendor/{rel}",
            "purpose": purpose,
            "installed": exists,
            "sizeKB": round(p.stat().st_size / 1024.0, 1) if exists else 0.0,
        })

    themes = []
    for p in sorted(THEMES_DIR.glob("*.json")):
        try:
            t = json.loads(p.read_text(encoding="utf-8"))
            tokens = t.get("tokens") or t.get("colors") or t
            swatch_keys = ("table_base", "surface_card", "accent_crimson", "accent_amber", "accent_positive", "ink_light")
            swatches = [str(tokens[k]) for k in swatch_keys if isinstance(tokens.get(k), str) and tokens[k].startswith("#")]
            if not swatches:
                swatches = [str(v) for v in tokens.values() if isinstance(v, str) and v.startswith("#")][:6]
            themes.append({"id": p.stem, "name": t.get("name", p.stem), "swatches": swatches})
        except Exception:
            themes.append({"id": p.stem, "name": p.stem, "swatches": []})

    sfx = [
        {"id": p.stem, "file": f"/engine/sfx/{p.name}", "sizeKB": round(p.stat().st_size / 1024.0, 1)}
        for p in sorted(SFX_DIR.glob("*.wav"))
    ]

    font_groups: dict[str, list[str]] = {}
    for p in sorted(FONTS_DIR.glob("*.woff2")):
        fam = re.sub(r"_\d+$", "", p.stem)
        font_groups.setdefault(fam, []).append(p.name)
    fonts = [{"family": k, "files": len(v), "weights": v} for k, v in sorted(font_groups.items())]

    textures = [
        {"file": p.name, "sizeKB": round(p.stat().st_size / 1024.0, 1)}
        for p in sorted(TEXTURES_DIR.iterdir())
        if p.is_file() and p.suffix.lower() in (".webp", ".png", ".jpg")
    ]

    thumbs = (
        sorted(p.stem for p in THUMBS_DIR.glob("*.png"))
        if THUMBS_DIR.is_dir()
        else []
    )

    episodes = []
    if EPISODES_DIR.is_dir():
        for d in sorted(EPISODES_DIR.iterdir()):
            if not d.is_dir():
                continue
            m4k = len(list((d / "media" / "4k").glob("*.png"))) if (d / "media" / "4k").is_dir() else 0
            cuts = len(list((d / "media" / "cutouts").glob("*.png"))) if (d / "media" / "cutouts").is_dir() else 0
            mp4s = len(list((d / "output").glob("*.mp4"))) if (d / "output").is_dir() else 0
            sbs = len(list(d.glob("*.json")))
            episodes.append({"id": d.name, "storyboards": sbs, "media4k": m4k, "cutouts": cuts, "renders": mp4s})

    return {
        "engineCount": cat_index.get("engineCount", 0),
        "presetCount": cat_index.get("presetCount", 0),
        "categoryCounts": cat_index.get("categoryCounts", {}),
        "vendors": vendors,
        "themes": themes,
        "sfx": sfx,
        "fonts": fonts,
        "textures": textures,
        "approvalMatrix": parse_approval_matrix(),
        "thumbs": thumbs,
        "episodes": episodes,
    }


def list_episodes() -> list[dict[str, Any]]:
    items: list[tuple[float, dict[str, Any]]] = []
    if not EPISODES_DIR.is_dir():
        return []
    for d in EPISODES_DIR.iterdir():
        if not d.is_dir():
            continue
        for p in d.glob("*.json"):
            if p.name in ("beat_mapping.json", "manifest.json", "director_plan.json") or p.name.startswith("audio_profile"):
                continue
            if p.name.endswith("_slot_map.json"):
                continue
            try:
                mtime = p.stat().st_mtime
            except OSError:
                mtime = 0.0
            items.append((mtime, {
                "id": f"{d.name}/{p.stem}",
                "title": f"{d.name} — {p.name}",
                "storyboard": f"/episodes/{d.name}/{p.name}",
            }))
    items.sort(key=lambda pair: (-pair[0], pair[1]["id"]))
    return [entry for _, entry in items]


def js_str(val: Any) -> str:
    return json.dumps(str(val), ensure_ascii=False)


def render_plugin_js(payload: dict[str, Any]) -> str:
    pid = payload["id"]
    name = payload.get("name") or pid.replace("_", " ").title()
    category = payload.get("category") or "editorial_paper"
    entry = payload.get("defaultEntry") or "z_drop"
    sfx = payload.get("defaultSfx") or "paper_slap"
    w = max(160, min(1600, int(payload.get("width") or 620)))
    h = max(120, min(900, int(payload.get("height") or 300)))
    dur = max(1.5, min(20.0, float(payload.get("defaultDuration") or 4.5)))
    desc = payload.get("description") or "Custom TabletopX deterministic animation plugin."
    moods = payload.get("moodAffinity") or ["analytical"]
    beats = payload.get("beatPurpose") or ["proof"]
    tags = payload.get("tags") or [pid.replace("_", " ")]
    bendable = bool(payload.get("bendable", False))
    has_own_shadow = bool(payload.get("hasOwnShadow", False))
    is_overlay = bool(payload.get("isOverlay", False))
    template = payload.get("template") or "paper_card"
    props_list = payload.get("props") or [
        {"key": "headline", "type": "string", "default": "NEW EVIDENCE FOUND"},
        {"key": "accent", "type": "string", "default": "#E11D2E"},
    ]

    schema_obj: dict[str, Any] = {}
    sample_obj: dict[str, Any] = {}
    for row in props_list:
        k = re.sub(r"[^a-zA-Z0-9_]", "", str(row.get("key", "")))
        if not k:
            continue
        t = row.get("type", "string")
        dv = row.get("default", "")
        if t == "number":
            try:
                dv = float(dv)
            except Exception:
                dv = 0
        elif t == "boolean":
            dv = str(dv).lower() in ("true", "1", "yes")
        schema_obj[k] = {"type": t, "default": dv}
        sample_obj[k] = dv

    if template == "svg_stroke":
        body = """    mount(ctx) {
      const { item, width, height } = ctx;
      const wrap = U.el("div", { className: "tx-custom-svg" });
      wrap.style.cssText = "position:relative;width:100%;height:100%;display:grid;place-items:center;";
      const svg = U.svgEl("svg", { viewBox: `0 0 ${width} ${height}`, width: String(width), height: String(height) });
      const path = U.svgEl("path", {
        d: `M 24 ${height * 0.65} Q ${width * 0.5} ${height * 0.12} ${width - 24} ${height * 0.58}`,
        fill: "none",
        stroke: item.accent || "#E11D2E",
        "stroke-width": "6",
        "stroke-linecap": "round",
      });
      const approx = width + height;
      path.style.strokeDasharray = `${approx} ${approx}`;
      path.style.strokeDashoffset = String(approx);
      svg.appendChild(path);
      wrap.appendChild(svg);
      const label = U.el("div", {}, String(item.headline || "STROKE CALLOUT"));
      label.style.cssText = "position:absolute;bottom:14px;left:24px;font:800 22px/1.1 var(--font-head);color:#FFFFFF;";
      wrap.appendChild(label);
      return { node: wrap, path, label, length: approx, measured: false };
    },
    update(ctx, t, state) {
      if (!state.measured && state.path.getTotalLength) {
        try {
          state.length = state.path.getTotalLength();
          state.path.style.strokeDasharray = `${state.length} ${state.length}`;
          state.measured = true;
        } catch {}
      }
      const p = U.outCubic(U.phase(t, U.num(ctx.item.enter_at, 0) + 0.15, 1.35));
      state.path.style.strokeDashoffset = (state.length * (1 - p)).toFixed(2);
      state.label.style.opacity = U.clamp(p * 1.4).toFixed(3);
    }"""
    elif template == "data_metric":
        body = """    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "paper-card paper-dark" });
      card.style.cssText = "width:100%;height:100%;padding:26px 30px;display:flex;flex-direction:column;justify-content:space-between;background:var(--surface-card);border:1px solid rgba(208,212,220,.2);border-top:4px solid " + (item.accent || "#E11D2E") + ";";
      const title = U.el("div", {}, String(item.headline || "KEY METRIC"));
      title.style.cssText = "font:700 16px/1.2 var(--font-mono);letter-spacing:.1em;text-transform:uppercase;color:#D0D4DC;";
      const numEl = U.el("div", {}, "0%");
      numEl.style.cssText = "font:900 72px/1 var(--font-head);color:#FFFFFF;font-variant-numeric:tabular-nums;";
      const track = U.el("div", {});
      track.style.cssText = "width:100%;height:14px;background:rgba(255,255,255,.1);overflow:hidden;border-radius:3px;";
      const fill = U.el("div", {});
      fill.style.cssText = "height:100%;width:0%;background:" + (item.accent || "#E11D2E") + ";";
      track.appendChild(fill);
      card.append(title, numEl, track);
      return { node: card, numEl, fill };
    },
    update(ctx, t, state) {
      const target = U.num(ctx.item.value, 74);
      const p = U.outCubic(U.phase(t, U.num(ctx.item.enter_at, 0) + 0.25, 1.4));
      const v = target * p;
      state.numEl.textContent = `${v.toFixed(target % 1 ? 1 : 0)}%`;
      state.fill.style.width = `${U.clamp(v, 0, 100).toFixed(2)}%`;
    }"""
    elif template == "blank":
        body = """    mount(ctx) {
      const node = U.el("div", { className: "paper-card paper-dark" });
      node.style.cssText = "width:100%;height:100%;display:grid;place-items:center;padding:20px;background:var(--surface-card);border:1px solid rgba(208,212,220,.22);color:#FFFFFF;font:700 26px/1.2 var(--font-head);";
      node.textContent = String(ctx.item.headline || "CUSTOM PLUGIN");
      return { node };
    },
    update(ctx, t, state) {
      const p = U.outCubic(U.phase(t, U.num(ctx.item.enter_at, 0), 1.0));
      state.node.style.opacity = p.toFixed(3);
    }"""
    else:
        body = """    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "paper-card paper-dark" });
      card.style.cssText = "width:100%;height:100%;padding:28px 32px;display:flex;flex-direction:column;justify-content:center;gap:14px;background:var(--surface-card);border-left:6px solid " + (item.accent || "#E11D2E") + ";border-top:1px solid rgba(208,212,220,.18);";
      const kicker = U.el("div", {}, String(item.kicker || "OUT OF THE X BOX"));
      kicker.style.cssText = "font:700 13px/1 var(--font-mono);letter-spacing:.14em;color:" + (item.accent || "#E11D2E") + ";text-transform:uppercase;";
      const h = U.el("h3", {}, String(item.headline || "NEW EVIDENCE FOUND"));
      h.style.cssText = "margin:0;font:800 34px/1.15 var(--font-head);color:#FFFFFF;";
      card.append(kicker, h);
      return { node: card, h };
    },
    update(ctx, t, state) {
      const p = U.outCubic(U.phase(t, U.num(ctx.item.enter_at, 0) + 0.15, 1.1));
      state.h.style.opacity = (0.3 + 0.7 * p).toFixed(3);
      state.h.style.transform = `translateY(${((1 - p) * 10).toFixed(1)}px)`;
    }"""

    return f"""/* Plugin: {pid} (created via TabletopX Studio v2) */
(function () {{
  "use strict";
  const U = window.TabletopUtils;

  window.TabletopPlugins.register({{
    id: {js_str(pid)},
    name: {js_str(name)},
    category: {js_str(category)},
    tags: {json.dumps(tags, ensure_ascii=False)},
    moodAffinity: {json.dumps(moods, ensure_ascii=False)},
    beatPurpose: {json.dumps(beats, ensure_ascii=False)},
    defaultDuration: {dur},
    defaultEntry: {js_str(entry)},
    defaultSfx: {js_str(sfx)},
    defaultSize: [{w}, {h}],
    bendable: {"true" if bendable else "false"},
    hasOwnShadow: {"true" if has_own_shadow else "false"},
    isOverlay: {"true" if is_overlay else "false"},
    description: {js_str(desc)},
    propsSchema: {json.dumps(schema_obj, indent=6, ensure_ascii=False).replace(chr(10), chr(10) + "    ")},
    sampleProps: {json.dumps(sample_obj, indent=6, ensure_ascii=False).replace(chr(10), chr(10) + "    ")},
{body}
  }});
}})();
"""


def run_build_catalog() -> tuple[bool, str]:
    proc = subprocess.run(
        [sys.executable, str(ENGINE_DIR / "catalog.py")],
        cwd=str(ROOT_DIR),
        capture_output=True,
        text=True,
        timeout=60,
    )
    out = (proc.stdout + "\n" + proc.stderr).strip()
    return proc.returncode == 0, out


# ---------- Pre-Flight Check & Serialized Render Job Runner ----------
_job_lock = threading.Lock()
_active_job: dict[str, Any] = {
    "running": False,
    "id": None,
    "mode": None,
    "storyboard": None,
    "startedAt": 0.0,
    "outPath": None,
    "qaSheetUrl": None,
    "ffprobe": None,
    "logTail": [],
    "exitCode": None,
    "error": None,
    "_proc": None,
}


def _resolve_storyboard(sb_param: str) -> Path | None:
    rel = urllib.parse.unquote(str(sb_param or "")).lstrip("/\\")
    if not rel:
        return None
    cand = (ROOT_DIR / rel).resolve()
    try:
        cand.relative_to(EPISODES_DIR.resolve())
    except ValueError:
        return None
    return cand if cand.is_file() else None


def run_preflight_checks(sb_path: Path) -> dict[str, Any]:
    checks: list[dict[str, str]] = []

    def add(name: str, cmd: list[str], timeout: int = 30) -> None:
        try:
            proc = subprocess.run(cmd, cwd=str(ROOT_DIR), capture_output=True, text=True, timeout=timeout)
            msg = ((proc.stdout or "") + "\n" + (proc.stderr or "")).strip().splitlines()
            summary = " | ".join(msg[-3:]) if msg else ("OK" if proc.returncode == 0 else "Failed")
            checks.append({"name": name, "status": "pass" if proc.returncode == 0 else "fail", "detail": summary[:280]})
        except Exception as exc:
            checks.append({"name": name, "status": "fail", "detail": str(exc)[:280]})

    for js_file in ("engine/motion.js", "engine/kinetics.js", "engine/renderer.js"):
        add(f"JS Syntax: {js_file}", ["node", "--check", js_file], 15)
    add("Unit Tests: test_kinetics_17.js", ["node", "tests/test_kinetics_17.js"], 25)
    vo_path = sb_path.parent / "input" / "voiceover.wav"
    val_mode = "auto" if vo_path.is_file() else "preview"
    add(f"Validate Storyboard ({val_mode})", [sys.executable, "engine/cli.py", "validate", str(sb_path), "--mode", val_mode], 30)
    add("Foley SFX Check", [sys.executable, "engine/foley_synth.py", "--check"], 20)

    # Check usage_ledger.json for not_working / rejected plugins used in storyboard
    ledger_path = EPISODES_DIR / "usage_ledger.json"
    if ledger_path.is_file():
        try:
            ledger = json.loads(ledger_path.read_text(encoding="utf-8"))
            blocked = {
                e["id"]: f"{e.get('test_status')}/{e.get('approval_status')}"
                for e in ledger.get("entries", [])
                if e.get("test_status") == "not_working" or e.get("approval_status") == "rejected"
            }
            sb = json.loads(sb_path.read_text(encoding="utf-8"))
            used: set[str] = set()
            for it in sb.get("items") or []:
                if isinstance(it, dict) and it.get("type"):
                    used.add(str(it["type"]))
            for ch in sb.get("chapters") or []:
                for it in (ch.get("items") or []) if isinstance(ch, dict) else []:
                    if isinstance(it, dict) and it.get("type"):
                        used.add(str(it["type"]))
            hits = [f"{k} ({blocked[k]})" for k in sorted(used) if k in blocked]
            if hits:
                checks.append({"name": "Ledger Gate", "status": "warn", "detail": "Blocked items used: " + ", ".join(hits)})
            else:
                checks.append({"name": "Ledger Gate", "status": "pass", "detail": f"{len(used)} plugin type(s) checked — 0 blocked/rejected."})
        except Exception as exc:
            checks.append({"name": "Ledger Gate", "status": "warn", "detail": f"Skipped: {exc}"})

    overall = "fail" if any(c["status"] == "fail" for c in checks) else ("warn" if any(c["status"] == "warn" for c in checks) else "pass")
    return {"ok": overall != "fail", "overall": overall, "storyboard": str(sb_path.relative_to(ROOT_DIR)).replace("\\", "/"), "checks": checks}


def _probe_and_sheet(out_mp4: Path) -> tuple[str | None, str | None]:
    ffprobe_txt = None
    qa_url = None
    try:
        pr = subprocess.run(
            ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate,codec_name,nb_frames,duration", "-of", "default=noprint_wrappers=1", str(out_mp4)],
            capture_output=True, text=True, timeout=20,
        )
        if pr.returncode == 0:
            ffprobe_txt = pr.stdout.strip().replace("\n", " · ")
            dur = 10.0
            for ln in pr.stdout.splitlines():
                if ln.startswith("duration="):
                    try:
                        dur = max(1.0, float(ln.split("=", 1)[1]))
                    except ValueError:
                        pass
            sheet = out_mp4.with_name(out_mp4.stem + "_qa_sheet.jpg")
            ff = subprocess.run(
                ["ffmpeg", "-y", "-i", str(out_mp4), "-vf", f"fps=16/{dur:.3f},scale=320:180,tile=4x4", "-frames:v", "1", "-q:v", "3", "-update", "1", str(sheet)],
                capture_output=True, text=True, timeout=45,
            )
            if ff.returncode == 0 and sheet.is_file():
                qa_url = "/" + str(sheet.relative_to(ROOT_DIR)).replace("\\", "/") + f"?t={int(time.time())}"
    except Exception:
        pass
    return ffprobe_txt, qa_url


def _run_render_thread(cmd: list[str], out_mp4: Path) -> None:
    try:
        proc = subprocess.Popen(
            cmd,
            cwd=str(ROOT_DIR),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
        )
        with _job_lock:
            _active_job["_proc"] = proc
        assert proc.stdout is not None
        for line in proc.stdout:
            ln = line.rstrip()
            if ln:
                with _job_lock:
                    tail = _active_job["logTail"]
                    tail.append(ln)
                    if len(tail) > 120:
                        del tail[:-120]
        rc = proc.wait()
        ff_txt, qa_url = (None, None)
        if rc == 0 and out_mp4.is_file():
            ff_txt, qa_url = _probe_and_sheet(out_mp4)
        with _job_lock:
            _active_job["exitCode"] = rc
            _active_job["ffprobe"] = ff_txt
            _active_job["qaSheetUrl"] = qa_url
            _active_job["running"] = False
            _active_job["_proc"] = None
            if rc != 0 and not _active_job["error"]:
                _active_job["error"] = f"Render exited with code {rc}"
    except Exception as exc:
        with _job_lock:
            _active_job["running"] = False
            _active_job["_proc"] = None
            _active_job["exitCode"] = -1
            _active_job["error"] = str(exc)


class StudioHandler(SimpleHTTPRequestHandler):
    def log_message(self, fmt: str, *args: Any) -> None:
        pass

    def _send_json(self, code: int, obj: Any) -> None:
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/inventory":
            return self._send_json(200, build_inventory())
        if parsed.path == "/api/episodes":
            return self._send_json(200, list_episodes())
        if parsed.path == "/api/job-status":
            with _job_lock:
                elapsed = round(time.time() - _active_job["startedAt"], 1) if _active_job["startedAt"] else 0.0
                return self._send_json(200, {
                    "running": _active_job["running"],
                    "id": _active_job["id"],
                    "mode": _active_job["mode"],
                    "storyboard": _active_job["storyboard"],
                    "elapsedSec": elapsed,
                    "outPath": _active_job["outPath"],
                    "qaSheetUrl": _active_job["qaSheetUrl"],
                    "ffprobe": _active_job["ffprobe"],
                    "logTail": list(_active_job["logTail"]),
                    "exitCode": _active_job["exitCode"],
                    "error": _active_job["error"],
                })
        if parsed.path in ("/", ""):
            self.send_response(302)
            self.send_header("Location", "/engine/preview.html")
            self.end_headers()
            return
        super().do_GET()

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        length = int(self.headers.get("Content-Length") or "0")
        raw = self.rfile.read(min(length, 256 * 1024)) if length > 0 else b"{}"
        try:
            payload = json.loads(raw.decode("utf-8"))
        except Exception:
            return self._send_json(400, {"ok": False, "error": "Invalid JSON body."})

        if parsed.path == "/api/build-catalog":
            ok, log = run_build_catalog()
            return self._send_json(200 if ok else 500, {"ok": ok, "log": log})

        if parsed.path == "/api/preflight":
            sb_path = _resolve_storyboard(payload.get("storyboard", ""))
            if not sb_path:
                return self._send_json(400, {"ok": False, "error": "Invalid or missing storyboard path."})
            return self._send_json(200, run_preflight_checks(sb_path))

        if parsed.path == "/api/render":
            sb_path = _resolve_storyboard(payload.get("storyboard", ""))
            if not sb_path:
                return self._send_json(400, {"ok": False, "error": "Invalid or missing storyboard path."})
            mode = str(payload.get("mode", "draft_720p30"))
            if mode not in ("draft_720p30", "proof_1080p30", "final_1080p60"):
                return self._send_json(400, {"ok": False, "error": f"Unknown render mode: {mode}"})
            with _job_lock:
                if _active_job["running"]:
                    return self._send_json(409, {"ok": False, "error": "Another render job is already running."})
                out_dir = sb_path.parent / "output"
                out_dir.mkdir(parents=True, exist_ok=True)
                out_mp4 = out_dir / f"{sb_path.stem}_{mode}.mp4"
                cmd = [sys.executable, "engine/cli.py", "render", "--storyboard", str(sb_path), "--out", str(out_mp4), "--workers", "1", "--segment-seconds", "10"]
                vo_path = sb_path.parent / "input" / "voiceover.wav"
                if mode == "draft_720p30":
                    cmd.append("--draft")
                if vo_path.is_file():
                    cmd.extend(["--voiceover", str(vo_path)])
                    if mode == "final_1080p60":
                        cmd.append("--strict")
                else:
                    cmd.append("--allow-silent-preview")
                job_id = f"{sb_path.stem}_{int(time.time())}"
                _active_job.update({
                    "running": True,
                    "id": job_id,
                    "mode": mode,
                    "storyboard": str(sb_path.relative_to(ROOT_DIR)).replace("\\", "/"),
                    "startedAt": time.time(),
                    "outPath": str(out_mp4.relative_to(ROOT_DIR)).replace("\\", "/"),
                    "qaSheetUrl": None,
                    "ffprobe": None,
                    "logTail": [f"Started {mode} -> {out_mp4.name}"],
                    "exitCode": None,
                    "error": None,
                    "_proc": None,
                })
            threading.Thread(target=_run_render_thread, args=(cmd, out_mp4), daemon=True).start()
            return self._send_json(202, {"ok": True, "id": job_id, "mode": mode, "outPath": _active_job["outPath"]})

        if parsed.path == "/api/job-cancel":
            with _job_lock:
                proc = _active_job.get("_proc")
                if proc is not None and _active_job["running"]:
                    _active_job["error"] = "Cancelled by user."
                    try:
                        proc.terminate()
                    except Exception:
                        pass
                    return self._send_json(200, {"ok": True, "cancelled": True})
            return self._send_json(200, {"ok": True, "cancelled": False})

        if parsed.path == "/api/scaffold-plugin":
            pid = str(payload.get("id", "")).strip()
            if not PLUGIN_ID_RE.match(pid):
                return self._send_json(400, {"ok": False, "error": "Invalid plugin id (use lowercase snake_case, 3-41 chars, e.g. my_custom_card)."})
            cat = str(payload.get("category", "editorial_paper"))
            if cat not in ALLOWED_CATEGORIES:
                return self._send_json(400, {"ok": False, "error": f"Unknown category: {cat}"})
            entry = str(payload.get("defaultEntry", "z_drop"))
            if entry not in ALLOWED_ENTRIES:
                return self._send_json(400, {"ok": False, "error": f"Unknown entry style: {entry}"})
            target = (PLUGINS_DIR / f"{pid}.js").resolve()
            if target.parent != PLUGINS_DIR.resolve():
                return self._send_json(403, {"ok": False, "error": "Path traversal blocked."})
            if target.exists() and not payload.get("overwrite"):
                return self._send_json(409, {"ok": False, "error": f"Plugin already exists: engine/plugins/{pid}.js"})
            code = render_plugin_js(payload)
            target.write_text(code, encoding="utf-8")
            ok, log = run_build_catalog()
            inv = build_inventory()
            return self._send_json(200 if ok else 500, {
                "ok": ok,
                "path": f"engine/plugins/{pid}.js",
                "log": log,
                "engineCount": inv["engineCount"],
                "presetCount": inv["presetCount"],
            })

        self._send_json(404, {"ok": False, "error": f"Unknown endpoint: {parsed.path}"})


def pick_port(preferred: int) -> int:
    for port in range(preferred, preferred + 20):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(("127.0.0.1", port)) != 0:
                return port
    return preferred


def main() -> None:
    mimetypes.add_type("application/javascript", ".js")
    mimetypes.add_type("image/webp", ".webp")
    ap = argparse.ArgumentParser(description="TabletopX Studio v2 zero-dependency localhost UI")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--no-open", action="store_true")
    args = ap.parse_args()

    port = pick_port(args.port)
    handler = functools.partial(StudioHandler, directory=str(ROOT_DIR))
    server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    url = f"http://127.0.0.1:{port}/engine/preview.html"
    print(f"TabletopX Studio v2 running at {url} (Ctrl+C to stop)", flush=True)
    if not args.no_open:
        try:
            webbrowser.open(url)
        except Exception:
            pass
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
