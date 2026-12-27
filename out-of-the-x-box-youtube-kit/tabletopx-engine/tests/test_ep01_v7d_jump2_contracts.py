"""Black-box acceptance & regression contract tests for EP01 v7d Jump 2 (Chunks 02-05)."""

from __future__ import annotations

import json
import math
import re
import subprocess
import sys
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[1]
ENGINE_DIR = REPO_ROOT / "engine"
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

import render  # noqa: E402
import validate  # noqa: E402


EP01_DIR = REPO_ROOT / "episodes" / "ep01_agentic_shift"
CATALOG_PATH = ENGINE_DIR / "plugins" / "catalog.json"

JUMP2_CHUNKS = (2, 3, 4, 5)
JUMP3_CHUNKS = (6, 7, 8, 9)
EXPECTED_WATERMARK = "OUT OF THE \U0001d465 BOX"  # "OUT OF THE 𝑥 BOX"
EXPECTED_THEME_ID = "out_of_the_x_box"

PINNED_CEO_WINDOWS = {
    2: [(18.5, 23.5), (54.0, 58.533)],
    3: [],
    4: [],
    5: [(30.0, 35.017)],
}
PINNED_CEO_DURATIONS = (5.0, 4.533, 5.017)
EXPECTED_SSML_CEO_BREAKS_MS = {
    2: [5000, 4530],
    3: [],
    4: [],
    5: [5020],
    6: [4530],
    7: [],
    8: [],
    9: [],
}

M2_CUTOUTS = (
    "c2_live_api_plug_hand.png",
    "c3_retry_cost_meter.png",
    "c3_broken_20link_chain.png",
    "c4_checkpoint_gate_lock.png",
    "c4_cracked_green_tick.png",
    "c5_owasp_skeleton_key.png",
    "c5_human_override_stop_button.png",
)

P1_TO_P6_PROOF_KEYS = (
    "media/4k/p1_epoch_headline_4k.png",
    "media/4k/p2_epoch_36411_4k.png",
    "media/4k/p3_epoch_sql_4k.png",
    "media/4k/p4_waa_sep2024_4k.png",
    "media/4k/p5_erpbench_85_3_4k.png",
    "media/4k/p6_map_74pct_4k.png",
    "media/4k/p4_waa_sentence_4k.png",
    "media/4k/p5_erpbench_sentence_4k.png",
    "media/4k/p6_map_sentence_4k.png",
)

PAPER_BASE_DUR = {
    "air_glide": 5.10,
    "z_drop": 5.30,
    "slow_drop": 5.80,
}
PAPER_HERO_MIN_LAND = {
    "air_glide": 5.40,
    "z_drop": 5.60,
    "slow_drop": 6.15,
}
PAPER_STANDARD_STILL_S = 2.70

REPEAT_EXEMPT_TYPES = {
    "sticker",
    "die_cut_sticker_frame",
    "price_tag",
    "price_tag_drop",
    "wallet_slot",
}
OVERLAY_TYPES = {"sketch_annotation", "spotlight_focus_dim"}
NEVER_EXIT_TYPES = {
    "torn_paper_headline",
    "screenshot_evidence_card",
    "news_clipping_highlight",
    "split_versus_card",
    "candlestick_ticker",
    "receipt_ledger_roll",
    "quote_monolith_card",
    "stat_odometer_counter",
    "price_tag_drop",
    "die_cut_sticker_frame",
}
ASSET_FIELDS = ("src", "icebergSrc", "signpostSrc", "envelopeSrc", "scannerSrc")
FORBIDDEN_ASSET_NAMES = ("03_soft_failures_clip.png", "06_eu_ai_act_oversight.png")
FORBIDDEN_TEXT_PATTERNS = (
    ("100,000 tokens", re.compile(r"\b100,?000\s+tokens\b", re.IGNORECASE)),
    ("40ms", re.compile(r"(?<![0-9])40\s*ms\b", re.IGNORECASE)),
    ("EP01 // beat tag", re.compile(r"EP01\s*//", re.IGNORECASE)),
)


# ---------------------------------------------------------------------------
# Pure helpers (independent of M4/M6 implementation internals)
# ---------------------------------------------------------------------------

def _load_catalog_resolver() -> dict[str, str]:
    data = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    resolver: dict[str, str] = {}
    resolver.update(data.get("aliases") or {})
    resolver.update(data.get("presetToEngine") or {})
    return resolver


def _iter_strings(obj: Any, path: str = "") -> list[tuple[str, str]]:
    out: list[tuple[str, str]] = []
    if isinstance(obj, str):
        out.append((path, obj))
    elif isinstance(obj, list):
        for idx, val in enumerate(obj):
            out.extend(_iter_strings(val, f"{path}[{idx}]"))
    elif isinstance(obj, dict):
        for k, val in obj.items():
            sub = f"{path}.{k}" if path else str(k)
            out.extend(_iter_strings(val, sub))
    return out


def _collect_asset_refs(obj: Any, scope: str = "") -> list[tuple[str, str]]:
    refs: list[tuple[str, str]] = []
    if isinstance(obj, dict):
        obj_id = str(obj.get("id") or obj.get("label") or scope)
        for field in ASSET_FIELDS:
            val = obj.get(field)
            if isinstance(val, str) and val.strip():
                refs.append((f"{obj_id}.{field}", val.strip()))
        for k, val in obj.items():
            if k not in ASSET_FIELDS and isinstance(val, (dict, list)):
                refs.extend(_collect_asset_refs(val, f"{obj_id}.{k}"))
    elif isinstance(obj, list):
        for idx, val in enumerate(obj):
            refs.extend(_collect_asset_refs(val, f"{scope}[{idx}]"))
    return refs


def _js_hash_seed(item_id: str) -> int:
    h = 2166136261
    for ch in str(item_id or "item"):
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def _motion_land_time(item: dict[str, Any]) -> float:
    enter = item.get("enter") or {}
    style = str(enter.get("style") or "z_drop")
    if "duration" in enter and enter["duration"] is not None:
        dur = max(0.001, float(enter["duration"]))
    elif style in PAPER_BASE_DUR:
        seed = _js_hash_seed(str(item.get("id", "item")))
        speed_var = 0.95 + ((seed >> 4) % 11) * 0.01
        dur = PAPER_BASE_DUR[style] * speed_var
    else:
        dur = {
            "throw": 1.55,
            "slam": 1.05,
            "place": 2.00,
            "slide": 1.85,
            "coin": 1.35,
            "pop": 1.20,
            "slide_in": 1.95,
            "tape_down": 1.80,
            "stamp": 1.10,
            "unroll": 1.75,
        }.get(style, 0.42)
    return float(item.get("enter_at", 0.0)) + dur


def _clamp(v: float, a: float = 0.0, b: float = 1.0) -> float:
    return min(b, max(a, v))


def _in_out_cubic(p: float) -> float:
    c = _clamp(p)
    return 4.0 * c * c * c if c < 0.5 else 1.0 - ((-2.0 * c + 2.0) ** 3) / 2.0


def _in_out_sine(p: float) -> float:
    return -(math.cos(math.pi * _clamp(p)) - 1.0) / 2.0


def _in_out_expo(p: float) -> float:
    c = _clamp(p)
    if c in (0.0, 1.0):
        return c
    return (2.0 ** (20.0 * c - 10.0)) / 2.0 if c < 0.5 else (2.0 - (2.0 ** (-20.0 * c + 10.0))) / 2.0


def _out_cubic(p: float) -> float:
    return 1.0 - ((1.0 - _clamp(p)) ** 3)


def _out_quart(p: float) -> float:
    return 1.0 - ((1.0 - _clamp(p)) ** 4)


def _out_quint(p: float) -> float:
    return 1.0 - ((1.0 - _clamp(p)) ** 5)


def _out_expo(p: float) -> float:
    c = _clamp(p)
    return 1.0 if c >= 1.0 else 1.0 - (2.0 ** (-10.0 * c))


def _out_back(p: float, s: float = 1.15) -> float:
    c = _clamp(p) - 1.0
    return 1.0 + (s + 1.0) * c * c * c + s * c * c


_EASINGS = {
    "linear": _clamp,
    "inOutSine": _in_out_sine,
    "outCubic": _out_cubic,
    "outQuart": _out_quart,
    "outQuint": _out_quint,
    "outExpo": _out_expo,
    "inOutCubic": _in_out_cubic,
    "inOutExpo": _in_out_expo,
    "outBack": _out_back,
    "whip_pan": _in_out_expo,
    "whip_tilt": _in_out_expo,
    "slow_creep_in": _in_out_sine,
    "slow_drift_out": _in_out_sine,
    "dolly_reveal": _out_cubic,
    "punch_in": _out_expo,
    "snap_zoom_out": _out_expo,
    "tabletop_glide": _in_out_cubic,
    "curved_arc_pan": _in_out_cubic,
    "dutch_tilt_in": _out_quart,
    "dutch_cant_hold": _in_out_sine,
    "rack_focus_glide": _out_quart,
    "orbital_drift": _in_out_sine,
    "handheld_breathe": _in_out_sine,
}


def _camera_at(keys: list[dict[str, Any]], t: float) -> dict[str, float | None]:
    if not keys:
        return {"x": 1920.0, "y": 1080.0, "zoom": 1.0, "tiltX": None}
    sk = sorted(keys, key=lambda k: float(k.get("t", 0.0)))
    if t <= float(sk[0].get("t", 0.0)):
        b = sk[0]
        tilt = b.get("tiltX", b.get("rotateX"))
        return {"x": float(b.get("x", 0.0)), "y": float(b.get("y", 0.0)), "zoom": float(b.get("zoom", 1.0)), "tiltX": float(tilt) if tilt is not None else None}
    if t >= float(sk[-1].get("t", 0.0)):
        b = sk[-1]
        tilt = b.get("tiltX", b.get("rotateX"))
        return {"x": float(b.get("x", 0.0)), "y": float(b.get("y", 0.0)), "zoom": float(b.get("zoom", 1.0)), "tiltX": float(tilt) if tilt is not None else None}

    idx = 0
    while idx < len(sk) - 1 and t > float(sk[idx + 1].get("t", 0.0)):
        idx += 1
    a, b = sk[idx], sk[idx + 1]
    ta, tb = float(a.get("t", 0.0)), float(b.get("t", 0.0))
    raw_p = _clamp((t - ta) / max(1e-9, tb - ta))
    ax, ay = float(a.get("x", 0.0)), float(a.get("y", 0.0))
    bx, by = float(b.get("x", 0.0)), float(b.get("y", 0.0))
    ease_key = b.get("ease") if isinstance(b.get("ease"), str) and b.get("ease") in _EASINGS else None
    ease_fn = _EASINGS[ease_key] if ease_key else (_in_out_cubic if math.hypot(bx - ax, by - ay) > 250.0 else _out_quint)
    u = ease_fn(raw_p)
    arc_offset = math.sin(math.pi * u) * float(b.get("arcY", 0.0)) if b.get("arcY") is not None else 0.0
    rack_bump = math.sin(math.pi * raw_p) * ((1.0 - raw_p) ** 1.4) * 0.045 if ease_key == "rack_focus_glide" else 0.0
    tilt_a, tilt_b = a.get("tiltX", a.get("rotateX")), b.get("tiltX", b.get("rotateX"))
    if tilt_a is not None or tilt_b is not None:
        tilt_val: float | None = float(tilt_a if tilt_a is not None else 10.0) + (float(tilt_b if tilt_b is not None else 10.0) - float(tilt_a if tilt_a is not None else 10.0)) * u
    else:
        tilt_val = None
    return {
        "x": ax + (bx - ax) * u,
        "y": ay + (by - ay) * u + arc_offset,
        "zoom": float(a.get("zoom", 1.0)) + (float(b.get("zoom", 1.0)) - float(a.get("zoom", 1.0))) * u + rack_bump,
        "tiltX": tilt_val,
    }


def _sample_camera_still(keys: list[dict[str, Any]], t_start: float, t_end: float) -> tuple[float, float, list[float]]:
    times = [t_start, t_end]
    cur = t_start + 0.05
    while cur < t_end:
        times.append(cur)
        cur += 0.05
    for kf in keys:
        kt = float(kf.get("t", 0.0))
        if t_start < kt < t_end:
            times.append(kt)
    c0 = _camera_at(keys, t_start)
    max_dz = 0.0
    max_dp = 0.0
    bad_tilts: list[float] = []
    for ts in sorted(set(round(x, 6) for x in times)):
        ct = _camera_at(keys, ts)
        max_dz = max(max_dz, abs(float(ct["zoom"]) - float(c0["zoom"])))
        max_dp = max(max_dp, math.hypot(float(ct["x"]) - float(c0["x"]), float(ct["y"]) - float(c0["y"])))
        if ct["tiltX"] is not None and abs(float(ct["tiltX"]) - 10.0) > 0.25:
            bad_tilts.append(float(ct["tiltX"]))
    return max_dz, max_dp, bad_tilts


def _find_macro_zoom_start(keys: list[dict[str, Any]], t_start: float, t_limit: float) -> float | None:
    if not keys or t_limit <= t_start:
        return None
    c0 = _camera_at(keys, t_start)
    sk = sorted(keys, key=lambda k: float(k.get("t", 0.0)))
    cur = t_start + 0.02
    while cur <= t_limit + 1e-6:
        ct = _camera_at(keys, cur)
        dz = abs(float(ct["zoom"]) - float(c0["zoom"]))
        dp = math.hypot(float(ct["x"]) - float(c0["x"]), float(ct["y"]) - float(c0["y"]))
        tilt_bad = ct["tiltX"] is not None and abs(float(ct["tiltX"]) - 10.0) > 0.25
        if dz > 0.04 or dp > 30.0 or tilt_bad:
            prev_t = t_start
            for kf in sk:
                kt = float(kf.get("t", 0.0))
                if t_start <= kt <= cur:
                    prev_t = max(prev_t, kt)
            return prev_t if prev_t > t_start else cur
        cur += 0.02
    return None


def _is_hero_evidence_card(item: dict[str, Any], resolved_type: str) -> bool:
    if resolved_type not in {"screenshot_evidence_card", "news_clipping_highlight"}:
        return False
    if item.get("highlight_rects") or item.get("highlight_at") is not None:
        return True
    src = str(item.get("src") or "").lower()
    return ("media/4k/" in src) or ("ev_v7_" in src)


def _load_jump2_chunks() -> tuple[dict[int, Path], dict[int, dict], dict[int, dict]]:
    paths: dict[int, Path] = {}
    raws: dict[int, dict] = {}
    loadeds: dict[int, dict] = {}
    for idx in JUMP2_CHUNKS:
        path = EP01_DIR / f"chunk{idx:02d}_v7d.json"
        if not path.is_file():
            raise AssertionError(f"Missing Jump 2 storyboard: {path}")
        paths[idx] = path
        raws[idx] = json.loads(path.read_text(encoding="utf-8"))
        loadeds[idx] = render.load_storyboard(path)
    return paths, raws, loadeds


# ---------------------------------------------------------------------------
# M1, M2, M3, M6 Asset & Script Contract Tests
# ---------------------------------------------------------------------------

class Ep01V7dJump2PrebuiltAssetTests(unittest.TestCase):
    def test_m1_proof_rects_preserves_p1_to_p6_and_jump2_4k_captures(self) -> None:
        proof_path = EP01_DIR / "media" / "4k" / "proof_rects.json"
        self.assertTrue(proof_path.is_file(), f"Missing {proof_path}")
        data = json.loads(proof_path.read_text(encoding="utf-8"))

        for key in P1_TO_P6_PROOF_KEYS:
            with self.subTest(proof=key):
                self.assertIn(key, data, f"proof_rects.json lost baseline key {key}")
                entry = data[key]
                self.assertGreater(len(entry.get("rects") or []), 0)
                self.assertGreaterEqual(int(entry["px"][0]), 1800)

        p7_key = "media/4k/p7_six_sigma_sentence_4k.png"
        self.assertIn(p7_key, data, "M1 must include p7_six_sigma_sentence_4k.png in proof_rects.json")
        for key, entry in data.items():
            if key.startswith("media/4k/"):
                png_path = EP01_DIR / key
                self.assertTrue(png_path.is_file(), f"Missing 4K capture referenced in proof_rects.json: {png_path}")
                with Image.open(png_path) as im:
                    self.assertGreaterEqual(im.width, 1800, f"{key} width {im.width} < 1800px")

    def test_m2_cutouts_rgba_alpha_and_dimensions(self) -> None:
        cutout_dir = EP01_DIR / "media" / "cutouts"
        for filename in M2_CUTOUTS:
            with self.subTest(cutout=filename):
                path = cutout_dir / filename
                self.assertTrue(path.is_file(), f"Missing M2 cutout: {path}")
                with Image.open(path) as im:
                    self.assertEqual(im.mode, "RGBA", f"{filename} must be RGBA, got {im.mode}")
                    self.assertGreaterEqual(max(im.width, im.height), 280, f"{filename} max side < 280px ({im.width}x{im.height})")
                    alpha_extrema = im.getchannel("A").getextrema()
                    self.assertEqual(alpha_extrema, (0, 255), f"{filename} alpha extrema={alpha_extrema} (expected (0, 255))")
                    self.assertIsNotNone(im.getbbox(), f"{filename} has empty non-transparent bbox")

    def test_m3_ssml_xml_mark_break_parity_and_60fps_slot_maps(self) -> None:
        for idx in JUMP2_CHUNKS:
            with self.subTest(chunk=f"chunk{idx:02d}"):
                te_path = EP01_DIR / "input" / f"chunk{idx:02d}_v7c_te.ssml"
                en_path = EP01_DIR / "input" / f"chunk{idx:02d}_v7c_en.ssml"
                slot_path = EP01_DIR / "chunks" / f"chunk{idx:02d}_v7d_slot_map.json"
                for p in (te_path, en_path, slot_path):
                    self.assertTrue(p.is_file(), f"Missing M3 file: {p}")

                te_root = ET.fromstring(te_path.read_text(encoding="utf-8"))
                en_root = ET.fromstring(en_path.read_text(encoding="utf-8"))

                te_marks = [el.attrib.get("name") for el in te_root.iter() if el.tag.endswith("mark")]
                en_marks = [el.attrib.get("name") for el in en_root.iter() if el.tag.endswith("mark")]
                self.assertTrue(te_marks, f"chunk{idx:02d} TE SSML has no <mark> elements")
                self.assertEqual(te_marks, en_marks, f"chunk{idx:02d} TE/EN <mark> parity mismatch")

                def _ceo_breaks(root: ET.Element) -> list[int]:
                    breaks: list[int] = []
                    for el in root.iter():
                        if el.tag.endswith("break"):
                            t_attr = str(el.attrib.get("time", "")).strip()
                            if t_attr.endswith("ms"):
                                ms = int(float(t_attr[:-2]))
                                if ms >= 4000:
                                    breaks.append(ms)
                    return breaks

                self.assertEqual(_ceo_breaks(te_root), EXPECTED_SSML_CEO_BREAKS_MS[idx])
                self.assertEqual(_ceo_breaks(en_root), EXPECTED_SSML_CEO_BREAKS_MS[idx])

                smap = json.loads(slot_path.read_text(encoding="utf-8"))
                self.assertEqual(smap.get("fps"), 60)
                total_s = float(smap["target_total_s"])
                self.assertLessEqual(abs(total_s * 60.0 - round(total_s * 60.0)), 1e-3)
                self.assertEqual(int(smap["total_frames"]), int(round(total_s * 60.0)))

                slots = smap.get("slots") or []
                self.assertEqual([s["name"] for s in slots], te_marks, f"chunk{idx:02d} slot names != SSML marks")
                cursor = 0.0
                for sl in slots:
                    self.assertAlmostEqual(float(sl["start"]), cursor, places=3)
                    self.assertAlmostEqual(float(sl["end"]) - float(sl["start"]), float(sl["slot_dur"]), places=3)
                    cursor = float(sl["end"])
                self.assertAlmostEqual(cursor, total_s, places=3)

    def test_m6_ps1_powershell51_syntax_and_hook_v7d_guard(self) -> None:
        ps1_path = EP01_DIR / "verify_and_render_jump2_v7d.ps1"
        self.assertTrue(ps1_path.is_file(), f"Missing {ps1_path}")
        ps1_text = ps1_path.read_text(encoding="utf-8")

        for guard_token in ("EP01_Hook_v7d_TE_720p30", "finish_v7d_dual", "chunk01_v7", "motion"):
            self.assertIn(guard_token, ps1_text, f"PS1 safety guard missing token {guard_token!r}")
        self.assertIn("--workers", ps1_text)
        self.assertIn("--segment-seconds", ps1_text)

        if sys.platform == "win32":
            ps_cmd = (
                "$err = $null; $tok = $null; "
                f"[void][System.Management.Automation.Language.Parser]::ParseFile('{str(ps1_path)}', [ref]$tok, [ref]$err); "
                "if ($err -and $err.Count -gt 0) { $err | ForEach-Object { Write-Error $_.ToString() }; exit 1 }"
            )
            res = subprocess.run(
                ["powershell", "-NoProfile", "-Command", ps_cmd],
                capture_output=True,
                text=True,
            )
            self.assertEqual(res.returncode, 0, f"PS1 syntax parse failed:\n{res.stderr}\n{res.stdout}")

            for blocked_chunk in ("finish_v7d_dual", "EP01_Hook_v7d", "chunk01_v7d", "ep01_v4_master"):
                with self.subTest(blocked_chunk=blocked_chunk):
                    guard_res = subprocess.run(
                        [
                            "powershell",
                            "-NoProfile",
                            "-ExecutionPolicy",
                            "Bypass",
                            "-File",
                            str(ps1_path),
                            "-Chunks",
                            blocked_chunk,
                        ],
                        capture_output=True,
                        text=True,
                    )
                    combined = guard_res.stdout + "\n" + guard_res.stderr
                    self.assertNotEqual(
                        guard_res.returncode,
                        0,
                        f"PS1 must reject -Chunks {blocked_chunk!r} with non-zero exit code",
                    )
                    self.assertIn(
                        "SAFETY GUARD BLOCKED",
                        combined,
                        f"PS1 safety guard must explicitly block -Chunks {blocked_chunk!r}, got:\n{combined}",
                    )

    def test_m5_jump3_ssml_mark_break_parity_and_proof_rects_jump3(self) -> None:
        for idx in JUMP3_CHUNKS:
            with self.subTest(chunk=f"chunk{idx:02d}"):
                te_path = EP01_DIR / "input" / f"chunk{idx:02d}_v7c_te.ssml"
                en_path = EP01_DIR / "input" / f"chunk{idx:02d}_v7c_en.ssml"
                for p in (te_path, en_path):
                    self.assertTrue(p.is_file(), f"Missing M5 Jump 3 SSML: {p}")

                te_root = ET.fromstring(te_path.read_text(encoding="utf-8"))
                en_root = ET.fromstring(en_path.read_text(encoding="utf-8"))
                te_marks = [el.attrib.get("name") for el in te_root.iter() if el.tag.endswith("mark")]
                en_marks = [el.attrib.get("name") for el in en_root.iter() if el.tag.endswith("mark")]
                self.assertTrue(te_marks, f"chunk{idx:02d} TE SSML has no <mark> elements")
                self.assertEqual(te_marks, en_marks, f"chunk{idx:02d} TE/EN <mark> parity mismatch")

                def _ceo_breaks(root: ET.Element) -> list[int]:
                    breaks: list[int] = []
                    for el in root.iter():
                        if el.tag.endswith("break"):
                            t_attr = str(el.attrib.get("time", "")).strip()
                            if t_attr.endswith("ms"):
                                ms = int(float(t_attr[:-2]))
                                if ms >= 4000:
                                    breaks.append(ms)
                    return breaks

                self.assertEqual(_ceo_breaks(te_root), EXPECTED_SSML_CEO_BREAKS_MS[idx])
                self.assertEqual(_ceo_breaks(en_root), EXPECTED_SSML_CEO_BREAKS_MS[idx])

        j3_proof_path = EP01_DIR / "media" / "4k" / "proof_rects_jump3.json"
        self.assertTrue(j3_proof_path.is_file(), f"Missing {j3_proof_path}")
        j3_data = json.loads(j3_proof_path.read_text(encoding="utf-8"))
        for key in (
            "media/4k/p11_intl_ai_safety_2025_4k.png",
            "media/4k/p11b_intl_ai_safety_2026_4k.png",
            "media/4k/p14_cua_sandbox_4k.png",
        ):
            self.assertIn(key, j3_data, f"proof_rects_jump3.json missing {key}")
            entry = j3_data[key]
            self.assertGreater(len(entry.get("rects") or []), 0)
            self.assertGreaterEqual(int(entry["px"][0]), 1800)
            png_path = EP01_DIR / key
            self.assertTrue(png_path.is_file(), f"Missing Jump 3 4K capture: {png_path}")
            with Image.open(png_path) as im:
                self.assertGreaterEqual(im.width, 1800, f"{key} width {im.width} < 1800px")

        plan_path = EP01_DIR / "jump3_v7d_plan.md"
        status_path = EP01_DIR / "media" / "4k" / "CAPTURE_STATUS_JUMP3.md"
        self.assertTrue(plan_path.is_file(), f"Missing {plan_path}")
        self.assertTrue(status_path.is_file(), f"Missing {status_path}")

    def test_immutable_and_excluded_files_present_untouched(self) -> None:
        required_immutable = (
            REPO_ROOT / "engine" / "motion.js",
            EP01_DIR / "chunk01_v7d.json",
            EP01_DIR / "input" / "voiceover.wav",
            EP01_DIR / "input" / "ceo_audio" / "ceo_01_sam_altman.wav",
            EP01_DIR / "input" / "ceo_audio" / "ceo_02_sundar_pichai.wav",
            EP01_DIR / "input" / "ceo_audio" / "ceo_03_dario_amodei.wav",
            EP01_DIR / "input" / "ceo_audio" / "ceo_04_satya_nadella.wav",
        )
        for p in required_immutable:
            self.assertTrue(p.is_file(), f"Missing immutable baseline file: {p}")

        # Verify git diff (if repo) shows zero modifications to immutable paths
        if (REPO_ROOT / ".git").exists():
            res = subprocess.run(
                ["git", "status", "--porcelain"],
                cwd=str(REPO_ROOT),
                capture_output=True,
                text=True,
            )
            if res.returncode == 0:
                immutable_markers = (
                    "engine/motion.js",
                    "chunk01",
                    "ep01_v4_",
                    "ep01_v5_",
                    "EP01_Hook_v7d_TE_720p30.mp4",
                    "finish_v7d_dual.py",
                    "voiceover",
                    "hook_v7/",
                    "ceo_audio/",
                )
                for line in res.stdout.splitlines():
                    for marker in immutable_markers:
                        self.assertNotIn(
                            marker,
                            line,
                            f"Immutable/excluded path modified in git status: {line!r}",
                        )


# ---------------------------------------------------------------------------
# Jump 2 Storyboard Black-Box Contracts (chunk02_v7d..chunk05_v7d)
# ---------------------------------------------------------------------------

class Ep01V7dJump2StoryboardContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.resolver = _load_catalog_resolver()
        cls.paths, cls.raws, cls.loadeds = _load_jump2_chunks()

    def test_load_storyboard_and_validate_episode_preview_zero_errors(self) -> None:
        for idx in JUMP2_CHUNKS:
            with self.subTest(chunk=f"chunk{idx:02d}_v7d"):
                path = self.paths[idx]
                errors, _warnings = validate.validate_episode(path, mode="preview")
                self.assertEqual(errors, [], f"{path.name} validate_episode(preview) errors: {errors}")

                sb = self.loadeds[idx]
                for item in sb.get("items", []):
                    for field in ASSET_FIELDS:
                        ref = item.get(field)
                        if ref:
                            resolved = render.validate_local_asset(path, ref, item["id"])
                            self.assertTrue(resolved.is_file(), f"Missing {field} on {item['id']}: {resolved}")

    def test_meta_theme_and_slot_map_60fps_alignment(self) -> None:
        for idx in JUMP2_CHUNKS:
            with self.subTest(chunk=f"chunk{idx:02d}_v7d"):
                raw = self.raws[idx]
                meta = raw.get("meta") or {}
                theme = raw.get("theme") or {}
                slot_map = json.loads((EP01_DIR / "chunks" / f"chunk{idx:02d}_v7d_slot_map.json").read_text(encoding="utf-8"))

                self.assertEqual(meta.get("tableTilt"), 10)
                self.assertEqual((meta.get("width"), meta.get("height")), (1920, 1080))
                self.assertEqual(meta.get("fps"), 60)
                self.assertGreater(float(meta.get("world_width", 0)), 0)
                self.assertLessEqual(float(meta.get("world_width", 0)), 8192)
                self.assertGreater(float(meta.get("world_height", 0)), 0)
                self.assertLessEqual(float(meta.get("world_height", 0)), 8192)
                self.assertEqual(meta.get("watermark"), EXPECTED_WATERMARK)
                self.assertEqual(theme.get("id"), EXPECTED_THEME_ID)
                self.assertEqual(str(meta.get("sfx_mode", "")).lower(), "sparse")

                chapters = raw.get("chapters") or []
                self.assertTrue(chapters, f"chunk{idx:02d}_v7d must have chapters[]")
                ch_dur_sum = 0.0
                for ch in chapters:
                    self.assertEqual(ch.get("mood"), "calm", f"{ch.get('id')} mood must be 'calm'")
                    if ch.get("sfx_mode") is not None:
                        self.assertEqual(str(ch["sfx_mode"]).lower(), "sparse")
                    dur = float(ch.get("duration", 0.0))
                    self.assertGreater(dur, 0.0)
                    self.assertLessEqual(abs(dur * 60.0 - round(dur * 60.0)), 1e-3, f"{ch.get('id')} duration {dur} not integer 60fps")
                    ch_dur_sum += dur

                expected_total = float(slot_map["target_total_s"])
                self.assertAlmostEqual(ch_dur_sum, expected_total, places=3)
                self.assertAlmostEqual(float(meta["duration"]), expected_total, places=3)
                self.assertAlmostEqual(float(self.loadeds[idx]["meta"]["duration"]), expected_total, places=3)

    def test_solo_audio_windows_pinned_ceo_durations(self) -> None:
        for idx in JUMP2_CHUNKS:
            with self.subTest(chunk=f"chunk{idx:02d}_v7d"):
                windows = render.collect_solo_audio_windows(self.loadeds[idx])
                self.assertEqual(windows, PINNED_CEO_WINDOWS[idx])

                for ch in self.raws[idx].get("chapters", []):
                    for it in ch.get("items", []):
                        eng = self.resolver.get(it.get("type", ""), it.get("type", ""))
                        if eng == "speaker_clip_showcase":
                            self.assertTrue(it.get("soloAudio"), f"{it['id']} missing soloAudio: true")
                            clip_dur = float(it.get("duration", 0.0))
                            self.assertTrue(
                                any(abs(clip_dur - p) <= 1e-3 for p in PINNED_CEO_DURATIONS),
                                f"{it['id']} duration={clip_dur} not in pinned {PINNED_CEO_DURATIONS}",
                            )
                            enter = it.get("enter") or {}
                            style = str(enter.get("style") or "z_drop")
                            ent_dur = enter.get("duration")
                            self.assertTrue(
                                (ent_dur is not None and float(ent_dur) <= 0.4) or style in {"pop", "stamp"},
                                f"{it['id']} must use enter.duration <= 0.4 or pop/stamp",
                            )
                            self.assertAlmostEqual(float(it["exit_at"]), float(it["enter_at"]) + clip_dur, places=3)

    def test_exclusions_sorting_and_consecutive_rules(self) -> None:
        for idx in JUMP2_CHUNKS:
            with self.subTest(chunk=f"chunk{idx:02d}_v7d"):
                raw = self.raws[idx]
                for jpath, sval in _iter_strings(raw, f"chunk{idx:02d}_v7d"):
                    low = sval.lower()
                    for bad_asset in FORBIDDEN_ASSET_NAMES:
                        self.assertNotIn(bad_asset, low, f"Forbidden asset {bad_asset} at {jpath}")
                    for label, pat in FORBIDDEN_TEXT_PATTERNS:
                        self.assertIsNone(pat.search(sval), f"Forbidden text {label} at {jpath}: {sval!r}")

                for ch in raw.get("chapters", []):
                    cid = ch.get("id", "chapter")
                    self.assertNotEqual(str(ch.get("mood", "")).lower(), "reveal")
                    for u in ch.get("underlays", []):
                        uid = str(u.get("id", ""))
                        utype = str(u.get("type", "")).lower()
                        self.assertFalse(uid.startswith("u_path_"), f"{cid}: forbidden underlay {uid}")
                        self.assertNotIn(utype, {"path", "arrow"}, f"{cid}: forbidden underlay type {utype}")

                    items = ch.get("items", [])
                    enter_times = [float(it.get("enter_at", 0.0)) for it in items]
                    self.assertEqual(enter_times, sorted(enter_times), f"{cid}: items not sorted by enter_at")

                    styles: list[str] = []
                    prev_eng: str | None = None
                    for it in items:
                        iid = str(it.get("id", ""))
                        raw_type = str(it.get("type", ""))
                        self.assertFalse(iid.startswith("u_path_"), f"{cid}: forbidden u_path_ item {iid}")
                        self.assertNotIn(raw_type.lower(), {"path", "arrow"}, f"{cid}: forbidden path/arrow item {iid}")

                        eng = self.resolver.get(raw_type, raw_type)
                        if prev_eng is not None and eng == prev_eng and eng not in REPEAT_EXEMPT_TYPES and raw_type not in REPEAT_EXEMPT_TYPES:
                            self.fail(f"{cid}: adjacent duplicate resolved engine {eng!r} at {iid}")
                        prev_eng = eng

                        if eng == "sketch_annotation":
                            self.assertEqual(it.get("shape"), "straight_underline", f"{iid} sketch_annotation must be straight_underline")
                        if eng == "candlestick_ticker":
                            self.assertFalse(it.get("circles"), f"{iid} candlestick_ticker circles must be empty")

                        styles.append(str((it.get("enter") or {}).get("style") or "z_drop"))

                    for pos in range(2, len(styles)):
                        self.assertFalse(
                            styles[pos] == styles[pos - 1] == styles[pos - 2],
                            f"{cid}: 3 consecutive enter.style={styles[pos]!r} ending at {items[pos]['id']}",
                        )

    def test_ex2_paper_drop_still_camera_macro_zoom_and_no_premature_exit(self) -> None:
        for idx in JUMP2_CHUNKS:
            with self.subTest(chunk=f"chunk{idx:02d}_v7d"):
                raw = self.raws[idx]
                for ch in raw.get("chapters", []):
                    cid = ch.get("id", "chapter")
                    dur = float(ch.get("duration", 0.0))
                    camera = ch.get("camera") or []
                    for it in ch.get("items", []):
                        iid = str(it.get("id", ""))
                        eng = self.resolver.get(str(it.get("type", "")), str(it.get("type", "")))
                        if eng == "speaker_clip_showcase":
                            continue

                        enter = it.get("enter") or {}
                        style = str(enter.get("style") or "z_drop")
                        t0 = float(it.get("enter_at", 0.0))

                        # Zero premature exit_at on non-CEO items
                        if it.get("exit_at") is not None:
                            if eng in NEVER_EXIT_TYPES or style in PAPER_BASE_DUR:
                                self.fail(f"{cid}/{iid}: forbidden exit_at={it['exit_at']} on non-CEO paper/item")
                            elif eng in OVERLAY_TYPES:
                                self.assertGreaterEqual(float(it["exit_at"]), t0 + 1.0, f"{cid}/{iid}: premature overlay exit_at")
                            else:
                                self.fail(f"{cid}/{iid}: unexpected exit_at={it['exit_at']} on non-CEO item ({eng})")

                        if style in PAPER_BASE_DUR:
                            self.assertNotIn("duration", enter, f"{cid}/{iid}: enter.duration forbidden on {style}")
                            hero = _is_hero_evidence_card(it, eng)
                            land_t = _motion_land_time(it)
                            req_still = max(PAPER_HERO_MIN_LAND[style], land_t - t0) if hero else PAPER_STANDARD_STILL_S
                            self.assertLessEqual(t0 + req_still, dur + 1e-6, f"{cid}/{iid}: drop exceeds chapter duration")

                            max_dz, max_dp, bad_tilts = _sample_camera_still(camera, t0, t0 + req_still)
                            self.assertLessEqual(max_dz, 0.04, f"{cid}/{iid}: camera zoom moved ({max_dz:.3f}) during {style} drop")
                            self.assertLessEqual(max_dp, 30.0, f"{cid}/{iid}: camera panned ({max_dp:.1f}px) during {style} drop")
                            self.assertEqual(bad_tilts, [], f"{cid}/{iid}: camera tiltX != 10 during {style} drop")

                            if hero:
                                macro_start = _find_macro_zoom_start(camera, t0, min(dur, t0 + 14.0))
                                if macro_start is not None:
                                    self.assertGreaterEqual(
                                        macro_start,
                                        max(t0 + PAPER_HERO_MIN_LAND[style], land_t) - 1e-3,
                                        f"{cid}/{iid}: macro_zoom_start {macro_start:.3f}s < land time",
                                    )
                                for h_idx, hr in enumerate(it.get("highlight_rects") or []):
                                    self.assertGreaterEqual(
                                        float(hr.get("start", 0.0)),
                                        t0 + PAPER_HERO_MIN_LAND[style] - 1e-3,
                                        f"{cid}/{iid}: highlight_rects[{h_idx}].start before paper lands",
                                    )
                                if it.get("highlight_at") is not None:
                                    self.assertGreaterEqual(
                                        t0 + float(it["highlight_at"]),
                                        t0 + PAPER_HERO_MIN_LAND[style] - 1e-3,
                                        f"{cid}/{iid}: enter_at + highlight_at before paper lands",
                                    )

    def test_hero_evidence_highlight_rects_inside_macro_viewport_and_window(self) -> None:
        for idx in JUMP2_CHUNKS:
            with self.subTest(chunk=f"chunk{idx:02d}_v7d"):
                raw = self.raws[idx]
                meta = raw.get("meta") or {}
                vw = float(meta.get("width", 1920))
                vh = float(meta.get("height", 1080))
                default_tilt = float(meta.get("tableTilt", 10))

                for ch in raw.get("chapters", []):
                    cid = ch.get("id", "chapter")
                    camera = sorted(ch.get("camera") or [], key=lambda k: float(k.get("t", 0.0)))
                    for it in ch.get("items", []):
                        eng = self.resolver.get(str(it.get("type", "")), str(it.get("type", "")))
                        hl_rects = it.get("highlight_rects") or []
                        if eng != "screenshot_evidence_card" or not hl_rects:
                            continue

                        iid = str(it.get("id", ""))
                        t0 = float(it.get("enter_at", 0.0))

                        # Locate the macro zoom arrival keyframe (zoom >= 1.35) and pullback start
                        macro_idx = next(
                            (i for i, kf in enumerate(camera) if float(kf.get("t", 0.0)) >= t0 and float(kf.get("zoom", 1.0)) >= 1.35),
                            None,
                        )
                        self.assertIsNotNone(macro_idx, f"{cid}/{iid}: missing macro zoom keyframe (zoom >= 1.35)")
                        macro_arrived = float(camera[macro_idx]["t"])
                        pull_idx = next(
                            (j for j in range(macro_idx + 1, len(camera)) if float(camera[j].get("zoom", 1.0)) < 1.35),
                            len(camera),
                        )
                        pullback_start = float(camera[pull_idx - 1]["t"])

                        # torn_clipping imgWrap geometry (pad=24, footer=66px)
                        cx, cy = float(it["x"]), float(it["y"])
                        cw, ch_px = float(it["width"]), float(it["height"])
                        pad = 24.0
                        footer = 66.0
                        img_x0 = cx - cw / 2.0 + pad
                        img_w = max(1.0, cw - 2.0 * pad)
                        img_y0 = cy - ch_px / 2.0 + pad
                        img_h = max(1.0, ch_px - footer)

                        for h_idx, hr in enumerate(hl_rects):
                            hr_start = float(hr.get("start", 0.0))
                            hr_dur = float(hr.get("duration", 0.9))
                            hr_end = hr_start + hr_dur

                            self.assertGreaterEqual(
                                hr_start,
                                macro_arrived - 1e-6,
                                f"{cid}/{iid}: highlight_rects[{h_idx}].start={hr_start:.3f}s < macro_zoom_arrived={macro_arrived:.3f}s",
                            )
                            self.assertLessEqual(
                                hr_end,
                                pullback_start + 1e-6,
                                f"{cid}/{iid}: highlight_rects[{h_idx}] end={hr_end:.3f}s > pullback_start={pullback_start:.3f}s",
                            )

                            wx0 = img_x0 + (float(hr["x"]) / 100.0) * img_w
                            wx1 = img_x0 + ((float(hr["x"]) + float(hr["w"])) / 100.0) * img_w
                            wy0 = img_y0 + (float(hr["y"]) / 100.0) * img_h
                            wy1 = img_y0 + ((float(hr["y"]) + float(hr["h"])) / 100.0) * img_h

                            sample_times = [hr_start, hr_end]
                            cur = hr_start + 0.05
                            while cur < hr_end:
                                sample_times.append(cur)
                                cur += 0.05

                            for ts in sample_times:
                                cam = _camera_at(camera, ts)
                                tilt = float(cam["tiltX"]) if cam["tiltX"] is not None else default_tilt
                                eff_zoom = float(cam["zoom"]) * (1.0 + abs(tilt) * 0.004)
                                half_w = (vw / 2.0) / eff_zoom
                                half_h = (vh / 2.0) / eff_zoom
                                vx0, vx1 = float(cam["x"]) - half_w, float(cam["x"]) + half_w
                                vy0, vy1 = float(cam["y"]) - half_h, float(cam["y"]) + half_h
                                self.assertGreaterEqual(
                                    wx0, vx0,
                                    f"{cid}/{iid} hr[{h_idx}] at t={ts:.2f}s clipped left: wx0={wx0:.1f} < vx0={vx0:.1f}",
                                )
                                self.assertLessEqual(
                                    wx1, vx1,
                                    f"{cid}/{iid} hr[{h_idx}] at t={ts:.2f}s clipped right: wx1={wx1:.1f} > vx1={vx1:.1f}",
                                )
                                self.assertGreaterEqual(
                                    wy0, vy0,
                                    f"{cid}/{iid} hr[{h_idx}] at t={ts:.2f}s clipped top: wy0={wy0:.1f} < vy0={vy0:.1f}",
                                )
                                self.assertLessEqual(
                                    wy1, vy1,
                                    f"{cid}/{iid} hr[{h_idx}] at t={ts:.2f}s clipped bottom: wy1={wy1:.1f} > vy1={vy1:.1f}",
                                )

    def test_engine_diversity_m2_cutouts_used_and_4k_asset_widths(self) -> None:
        engines: set[str] = set()
        asset_names: set[str] = set()
        media_4k_refs: set[Path] = set()

        for idx in JUMP2_CHUNKS:
            raw = self.raws[idx]
            for ch in raw.get("chapters", []):
                for it in ch.get("items", []):
                    raw_type = str(it.get("type", ""))
                    engines.add(self.resolver.get(raw_type, raw_type))
                for _lbl, ref in _collect_asset_refs(ch.get("items", [])):
                    asset_names.add(Path(ref).name)
                    if "media/4k/" in ref.replace("\\", "/").lower() and ref.lower().endswith(".png"):
                        media_4k_refs.add((EP01_DIR / ref).resolve())

        self.assertGreaterEqual(len(engines), 22, f"Jump 2 distinct engines={len(engines)} < 22 ({sorted(engines)})")
        for cutout in M2_CUTOUTS:
            self.assertIn(cutout, asset_names, f"M2 cutout not placed anywhere in Jump 2: {cutout}")

        self.assertTrue(media_4k_refs, "Expected Jump 2 to reference at least one media/4k/*.png asset")
        for png_path in sorted(media_4k_refs):
            self.assertTrue(png_path.is_file(), f"Missing 4K asset: {png_path}")
            with Image.open(png_path) as im:
                self.assertGreaterEqual(im.width, 1800, f"{png_path.name} width {im.width} < 1800px")

    def test_jump2_new_engine_prop_schemas(self) -> None:
        by_engine: dict[str, list[dict[str, Any]]] = {}
        for idx in JUMP2_CHUNKS:
            for ch in self.raws[idx].get("chapters", []):
                for it in ch.get("items", []):
                    eng = self.resolver.get(str(it.get("type", "")), str(it.get("type", "")))
                    by_engine.setdefault(eng, []).append(it)

        required_engines = (
            "conveyor_loop",
            "flow_transfer_nodes",
            "price_tag_drop",
            "pie_donut_breakdown",
            "countdown_clock",
            "wallet_slot",
            "index_card_stack",
            "decision_tree_fork",
            "kinetic_title_stamp",
            "split_versus_card",
            "chat_thread_bubbles",
            "bar_chart_race",
            "domino_chain",
        )
        for eng in required_engines:
            self.assertTrue(by_engine.get(eng), f"Expected engine {eng!r} to be used in Jump 2")

        for it in by_engine["conveyor_loop"]:
            riders = it.get("riders")
            self.assertIsInstance(riders, list)
            self.assertGreater(len(riders), 0, f"{it['id']}.riders must be non-empty")

        for it in by_engine["flow_transfer_nodes"]:
            for key in ("from_label", "to_label", "preset"):
                self.assertIsInstance(it.get(key), str)
                self.assertTrue(it[key], f"{it['id']}.{key} must be non-empty")
            self.assertIsInstance(it.get("amount"), (int, float))
            self.assertIn(it["preset"], {"eth_coin", "btc_coin", "usdt_coin", "brand_token"})

        for it in by_engine["price_tag_drop"]:
            self.assertIn(it.get("variant"), {"crimson", "light", "amber", "green"})
            self.assertIsInstance(it.get("label"), str)
            self.assertTrue(it["label"])
            self.assertIsInstance(it.get("value"), str)
            self.assertTrue(it["value"])
            self.assertIsInstance(it.get("sublabel"), str)
            self.assertIsInstance(it.get("string"), bool)

        for it in by_engine["pie_donut_breakdown"]:
            slices = it.get("slices")
            self.assertIsInstance(slices, list)
            self.assertGreater(len(slices), 0)
            total = sum(float(s["value"]) for s in slices)
            self.assertAlmostEqual(total, 100.0, places=3, msg=f"{it['id']}.slices must sum to 100 (got {total})")

        for it in by_engine["countdown_clock"]:
            self.assertIsInstance(it.get("label"), str)
            self.assertTrue(it["label"])
            self.assertIsInstance(it.get("from_seconds"), (int, float))
            self.assertIsInstance(it.get("to_seconds"), (int, float))
            self.assertIsInstance(it.get("caption"), str)

        for it in by_engine["wallet_slot"]:
            self.assertIsInstance(it.get("label"), str)
            self.assertTrue(it["label"])
            keys = it.get("keys")
            self.assertIsInstance(keys, list)
            self.assertGreater(len(keys), 0, f"{it['id']}.keys must be non-empty")
            for k in keys:
                self.assertIsInstance(k.get("t"), (int, float))
                self.assertIsInstance(k.get("value"), (int, float))

        for it in by_engine["index_card_stack"]:
            self.assertIsInstance(it.get("heading"), str)
            self.assertTrue(it["heading"])
            cards = it.get("cards")
            self.assertIsInstance(cards, list)
            self.assertGreater(len(cards), 0)
            for c in cards:
                self.assertIsInstance(c, dict)
                self.assertTrue(c.get("code"))
                self.assertTrue(c.get("text"))

        for it in by_engine["decision_tree_fork"]:
            for key in ("rootLabel", "leftPathTitle", "leftOutcome", "rightPathTitle", "rightOutcome"):
                self.assertIsInstance(it.get(key), str)
                self.assertTrue(it[key], f"{it['id']}.{key} must be non-empty")

        for it in by_engine["kinetic_title_stamp"]:
            self.assertIsInstance(it.get("chapter_num"), str)
            self.assertTrue(it["chapter_num"], f"{it['id']} must use chapter_num (not kicker)")
            self.assertNotIn("kicker", it)
            self.assertIsInstance(it.get("headline"), str)
            self.assertTrue(it["headline"])

        for it in by_engine["split_versus_card"]:
            for key in ("left_kicker", "left_title", "left_copy", "right_kicker", "right_title", "right_copy"):
                self.assertIsInstance(it.get(key), str)
                self.assertTrue(it[key], f"{it['id']}.{key} must be non-empty")
            self.assertNotIn("left_body", it)
            self.assertNotIn("right_body", it)

        for it in by_engine["chat_thread_bubbles"]:
            self.assertIsInstance(it.get("channel"), str)
            self.assertTrue(it["channel"], f"{it['id']} must use channel (not title)")
            self.assertNotIn("title", it)
            msgs = it.get("messages")
            self.assertIsInstance(msgs, list)
            self.assertGreater(len(msgs), 0)
            for m in msgs:
                self.assertIn(m.get("side"), {"in", "out"})
                self.assertNotIn("role", m)
                self.assertTrue(m.get("text"))

        for it in by_engine["bar_chart_race"]:
            self.assertIsInstance(it.get("title"), str)
            self.assertTrue(it["title"])
            self.assertIsInstance(it.get("subtitle"), str)
            self.assertTrue(it["subtitle"], f"{it['id']} must use subtitle (not subtitle_en)")
            self.assertNotIn("subtitle_en", it)
            bars = it.get("bars")
            self.assertIsInstance(bars, list)
            self.assertGreater(len(bars), 0)

        for it in by_engine["domino_chain"]:
            self.assertIsInstance(it.get("title"), str)
            self.assertTrue(it["title"])
            steps = it.get("steps")
            self.assertIsInstance(steps, list)
            self.assertGreater(len(steps), 0, f"{it['id']} must use steps (not labels)")
            self.assertNotIn("labels", it)


if __name__ == "__main__":
    unittest.main()
