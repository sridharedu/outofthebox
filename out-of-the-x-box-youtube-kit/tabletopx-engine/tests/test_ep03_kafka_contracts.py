"""Black-box acceptance & regression contract tests for EP03 Apache Kafka 4.0.0 ("QuickBite")."""

from __future__ import annotations

import ast
import importlib.util
import json
import subprocess
import sys
import unittest
import wave
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[1]
ENGINE_DIR = REPO_ROOT / "engine"
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

import foley_synth  # noqa: E402
import render  # noqa: E402
import studio  # noqa: E402
import validate  # noqa: E402


KAFKA_ROOT = REPO_ROOT.parent / "KAFKA"
MASTER_WAV = KAFKA_ROOT / "Generated Audio December 28, 2026 - 1_55AM.wav"
SRC_STICKERS_DIR = KAFKA_ROOT / "kafka_4_0_0_300_stickers_pack"
KAFKA_STICKERS_HD = KAFKA_ROOT / "media" / "stickers_hd"

EP_DIR = REPO_ROOT / "episodes" / "ep03_kafka"
EP_AUDIO_DIR = EP_DIR / "media" / "audio"
EP_STICKERS_HD = EP_DIR / "media" / "stickers_hd"

MASTER_SAMPLE_RATE = 24_000
MASTER_CHANNELS = 1
MASTER_SAMPWIDTH = 2
MASTER_SAMPLES = 44_894_160
MASTER_DURATION_S = 1870.590
MASTER_BYTE_SIZE = 89_788_364

FPS = 30
TOTAL_VIDEO_FRAMES = 56_118
TOTAL_VIDEO_DURATION_S = 1870.600

VALID_RIGHT_CARD_ENTRIES = {
    "stamp",
    "popup_hinge",
    "map_unfold",
    "tear_extract",
    "slide_in",
    "tape_down",
    "unroll",
    "pop",
    "paper_riffle",
    "pin_anchor",
    "ticker_feed",
}


@dataclass(frozen=True)
class ChunkSpec:
    num: int
    json_name: str
    wav_name: str
    wav_dur_s: float
    video_dur_s: float
    frames: int
    sample_start: int
    sample_end: int
    sticker_start: int
    sticker_end: int

    @property
    def chunk_id(self) -> str:
        return f"ch{self.num:02d}"

    @property
    def samples(self) -> int:
        return self.sample_end - self.sample_start

    @property
    def sticker_count(self) -> int:
        return self.sticker_end - self.sticker_start + 1


CHUNK_SPECS: tuple[ChunkSpec, ...] = (
    ChunkSpec(1, "episode_kafka_ch01_v4_max.json", "kafka_ch01.wav", 59.000, 59.000, 1770, 0, 1_416_000, 1, 5),
    ChunkSpec(2, "episode_kafka_ch02.json", "kafka_ch02.wav", 119.400, 119.400, 3582, 1_416_000, 4_281_600, 6, 20),
    ChunkSpec(3, "episode_kafka_ch03.json", "kafka_ch03.wav", 131.600, 131.600, 3948, 4_281_600, 7_440_000, 21, 40),
    ChunkSpec(4, "episode_kafka_ch04.json", "kafka_ch04.wav", 143.600, 143.600, 4308, 7_440_000, 10_886_400, 41, 60),
    ChunkSpec(5, "episode_kafka_ch05.json", "kafka_ch05.wav", 120.200, 120.200, 3606, 10_886_400, 13_771_200, 61, 80),
    ChunkSpec(6, "episode_kafka_ch06.json", "kafka_ch06.wav", 116.500, 116.500, 3495, 13_771_200, 16_567_200, 81, 100),
    ChunkSpec(7, "episode_kafka_ch07.json", "kafka_ch07.wav", 116.300, 116.300, 3489, 16_567_200, 19_358_400, 101, 120),
    ChunkSpec(8, "episode_kafka_ch08.json", "kafka_ch08.wav", 106.000, 106.000, 3180, 19_358_400, 21_902_400, 121, 140),
    ChunkSpec(9, "episode_kafka_ch09.json", "kafka_ch09.wav", 117.400, 117.400, 3522, 21_902_400, 24_720_000, 141, 160),
    ChunkSpec(10, "episode_kafka_ch10.json", "kafka_ch10.wav", 126.200, 126.200, 3786, 24_720_000, 27_748_800, 161, 180),
    ChunkSpec(11, "episode_kafka_ch11.json", "kafka_ch11.wav", 116.100, 116.100, 3483, 27_748_800, 30_535_200, 181, 200),
    ChunkSpec(12, "episode_kafka_ch12.json", "kafka_ch12.wav", 112.500, 112.500, 3375, 30_535_200, 33_235_200, 201, 220),
    ChunkSpec(13, "episode_kafka_ch13.json", "kafka_ch13.wav", 114.600, 114.600, 3438, 33_235_200, 35_985_600, 221, 240),
    ChunkSpec(14, "episode_kafka_ch14.json", "kafka_ch14.wav", 145.800, 145.800, 4374, 35_985_600, 39_484_800, 241, 264),
    ChunkSpec(15, "episode_kafka_ch15.json", "kafka_ch15.wav", 119.000, 119.000, 3570, 39_484_800, 42_340_800, 265, 284),
    ChunkSpec(16, "episode_kafka_ch16.json", "kafka_ch16.wav", 106.390, 106.400, 3192, 42_340_800, 44_894_160, 285, 300),
)


def _import_module_from_path(name: str, path: Path) -> Any:
    spec = importlib.util.spec_from_file_location(name, str(path))
    if spec is None or spec.loader is None:
        raise ImportError(f"Could not create module spec for {path}")
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


def _sticker_prefix(src: str) -> str | None:
    stem = Path(src).name
    if len(stem) >= 4 and stem[:3].isdigit() and stem[3] == "_":
        return stem[:3]
    return None


def _fit_sticker(orig_w: int, orig_h: int) -> tuple[int, int]:
    scale = min(940.0 / orig_w, 922.0 / orig_h)
    return int(round(orig_w * scale)), int(round(orig_h * scale))


class Ep03KafkaContractTests(unittest.TestCase):
    def test_01_master_narration_wav_immutable_and_exact_format(self) -> None:
        self.assertTrue(MASTER_WAV.is_file(), f"Master narration WAV missing: {MASTER_WAV}")
        self.assertEqual(MASTER_WAV.stat().st_size, MASTER_BYTE_SIZE)
        with wave.open(str(MASTER_WAV), "rb") as w:
            self.assertEqual(w.getframerate(), MASTER_SAMPLE_RATE)
            self.assertEqual(w.getnchannels(), MASTER_CHANNELS)
            self.assertEqual(w.getsampwidth(), MASTER_SAMPWIDTH)
            self.assertEqual(w.getnframes(), MASTER_SAMPLES)
            self.assertAlmostEqual(w.getnframes() / w.getframerate(), MASTER_DURATION_S, places=6)

    def test_02_audio_splits_match_spec_and_sum_to_master(self) -> None:
        self.assertTrue(MASTER_WAV.is_file(), f"Master WAV missing: {MASTER_WAV}")
        total_samples = 0
        prev_end = 0

        with wave.open(str(MASTER_WAV), "rb") as master:
            for spec in CHUNK_SPECS:
                self.assertEqual(spec.sample_start, prev_end, f"{spec.chunk_id} sample_start non-contiguous")
                prev_end = spec.sample_end
                wav_path = EP_AUDIO_DIR / spec.wav_name
                with self.subTest(chunk=spec.chunk_id, wav=spec.wav_name):
                    self.assertTrue(wav_path.is_file(), f"Missing chunk audio: {wav_path}")
                    with wave.open(str(wav_path), "rb") as cw:
                        self.assertEqual(cw.getframerate(), MASTER_SAMPLE_RATE)
                        self.assertEqual(cw.getnchannels(), MASTER_CHANNELS)
                        self.assertEqual(cw.getsampwidth(), MASTER_SAMPWIDTH)
                        self.assertEqual(cw.getnframes(), spec.samples)
                        self.assertAlmostEqual(cw.getnframes() / cw.getframerate(), spec.wav_dur_s, places=6)

                        master.setpos(spec.sample_start)
                        expected_pcm = master.readframes(spec.samples)
                        actual_pcm = cw.readframes(spec.samples)
                        self.assertEqual(
                            actual_pcm,
                            expected_pcm,
                            f"{spec.wav_name} PCM frames do not match master [{spec.sample_start}..{spec.sample_end})",
                        )
                    total_samples += spec.samples

        self.assertEqual(total_samples, MASTER_SAMPLES)
        self.assertEqual(sum(s.frames for s in CHUNK_SPECS), TOTAL_VIDEO_FRAMES)
        self.assertAlmostEqual(sum(s.video_dur_s for s in CHUNK_SPECS), TOTAL_VIDEO_DURATION_S, places=6)

    def test_03_all_300_hd_stickers_exist_in_both_dirs_and_are_4x_rgba(self) -> None:
        self.assertTrue(SRC_STICKERS_DIR.is_dir(), f"Source sticker pack missing: {SRC_STICKERS_DIR}")
        src_files = sorted(p for p in SRC_STICKERS_DIR.glob("*.png") if _sticker_prefix(p.name) is not None)
        self.assertEqual(len(src_files), 300, f"Expected 300 numbered source stickers, found {len(src_files)}")

        seen_nums: set[int] = set()
        for src in src_files:
            prefix = _sticker_prefix(src.name)
            assert prefix is not None
            seen_nums.add(int(prefix))
            with Image.open(src) as im_src:
                expected_size = (im_src.width * 4, im_src.height * 4)

            for label, hd_dir in (("ep03_kafka", EP_STICKERS_HD), ("KAFKA", KAFKA_STICKERS_HD)):
                dst = hd_dir / src.name
                with self.subTest(sticker=src.name, target=label):
                    self.assertTrue(dst.is_file(), f"Missing 4x HD sticker in {label}: {dst}")
                    with Image.open(dst) as im_hd:
                        self.assertEqual(im_hd.format, "PNG")
                        self.assertEqual(im_hd.mode, "RGBA")
                        self.assertEqual(im_hd.size, expected_size)

        self.assertEqual(seen_nums, set(range(1, 301)))

    def test_04_all_16_chunk_storyboards_discoverable_valid_and_spec_compliant(self) -> None:
        _, resolver = validate.load_catalog_maps()
        discovered = {entry["id"]: entry for entry in studio.list_episodes()}
        src_by_prefix = {
            _sticker_prefix(p.name): p
            for p in SRC_STICKERS_DIR.glob("*.png")
            if _sticker_prefix(p.name) is not None
        }

        referenced_stickers: list[str] = []

        for spec in CHUNK_SPECS:
            ep_path = EP_DIR / spec.json_name
            with self.subTest(chunk=spec.chunk_id, file=spec.json_name):
                self.assertTrue(ep_path.is_file(), f"Missing top-level storyboard JSON: {ep_path}")

                # Discovery in preview.html (/api/episodes)
                ep_key = f"ep03_kafka/{ep_path.stem}"
                self.assertIn(ep_key, discovered, f"{ep_path.name} missing from studio.list_episodes()")
                self.assertEqual(discovered[ep_key]["storyboard"], f"/episodes/ep03_kafka/{ep_path.name}")

                # Offline validation (preview mode): 0 errors and 0 non-input warnings
                errors, warnings = validate.validate_episode(ep_path, mode="preview")
                real_warnings = [
                    w
                    for w in warnings
                    if not (
                        w.startswith("[mode=preview] No voiceover file found")
                        or w.startswith("[mode=preview] No timed SSML script found")
                    )
                ]
                self.assertEqual(errors, [], f"{ep_path.name} validation errors: {errors}")
                self.assertEqual(real_warnings, [], f"{ep_path.name} unexpected warnings: {real_warnings}")

                # Ensure render.load_storyboard compiles cleanly
                compiled = render.load_storyboard(ep_path)
                self.assertTrue(compiled.get("items"))

                raw = json.loads(ep_path.read_text(encoding="utf-8"))
                meta = raw.get("meta") or {}
                self.assertEqual(meta.get("width"), 1920)
                self.assertEqual(meta.get("height"), 1080)
                self.assertEqual(meta.get("fps"), FPS)
                self.assertEqual(meta.get("tableTilt"), 2)
                self.assertEqual(meta.get("theme"), "obsidian")
                self.assertEqual(meta.get("background"), "#080709")
                self.assertEqual(meta.get("sfx_gain_db"), -24.0)
                self.assertLessEqual(float(meta.get("world_width", 0)), 8192.0)
                self.assertLessEqual(float(meta.get("world_height", 0)), 8192.0)

                dur = float(meta.get("duration", 0))
                self.assertAlmostEqual(dur, spec.video_dur_s, places=6)
                self.assertLess(abs(dur * FPS - round(dur * FPS)), 1e-6)
                self.assertEqual(round(dur * FPS), spec.frames)

                chapters = raw.get("chapters") or []
                self.assertEqual(len(chapters), 1, f"{ep_path.name} must contain exactly 1 chapter")
                ch = chapters[0]
                self.assertAlmostEqual(float(ch.get("duration", 0)), spec.video_dur_s, places=6)
                self.assertIn(ch.get("mood"), validate.VALID_MOODS)

                items = ch.get("items") or []
                camera = ch.get("camera") or []
                self.assertGreaterEqual(len(camera), 2)
                self.assertEqual(float(camera[0]["t"]), 0.0)
                for k_idx in range(1, len(camera)):
                    self.assertGreaterEqual(float(camera[k_idx]["t"]), float(camera[k_idx - 1]["t"]))
                self.assertLessEqual(float(camera[-1]["t"]), dur + 1e-6)

                # Inspect item invariants
                chunk_stickers: list[dict[str, Any]] = []
                prev_enter_style: str | None = None
                prev_engine: str | None = None
                for it in items:
                    itype = str(it.get("type", ""))
                    engine_id = resolver.get(itype, itype)
                    enter = it.get("enter") or {}
                    enter_style = str(enter.get("style") or "z_drop")
                    enter_dur = float(enter.get("duration", 0.0))
                    enter_at = float(it.get("enter_at", 0.0))

                    if it.get("sfx"):
                        self.assertIn(it["sfx"], foley_synth.SPECS)

                    # Anti-repetition across consecutive items (matches validate.py + SPEC Section 5.3)
                    if prev_enter_style is not None:
                        self.assertNotEqual(enter_style, prev_enter_style, f"{ep_path.name}:{it['id']} repeats enter.style")
                    if prev_engine is not None and engine_id not in ("sticker", "die_cut_sticker_frame", "price_tag", "price_tag_drop", "wallet_slot"):
                        self.assertNotEqual(engine_id, prev_engine, f"{ep_path.name}:{it['id']} repeats type {engine_id}")
                    prev_enter_style = enter_style
                    prev_engine = engine_id

                    if "exit_at" in it:
                        exit_at = float(it["exit_at"])
                        exit_dur = float((it.get("exit") or {}).get("duration", 0.0))
                        self.assertLessEqual(
                            enter_at + enter_dur,
                            exit_at - 0.2 + 1e-6,
                            f"{ep_path.name}:{it['id']} enter+dur > exit_at-0.2",
                        )
                        self.assertLessEqual(exit_at + exit_dur, dur + 1e-6)

                    if engine_id == "die_cut_sticker_frame":
                        chunk_stickers.append(it)
                        src = str(it.get("src", ""))
                        self.assertTrue(src.startswith("media/stickers_hd/"), f"{ep_path.name}:{it['id']} bad src {src!r}")
                        self.assertTrue((EP_DIR / src).is_file(), f"Missing sticker file: {EP_DIR / src}")
                        prefix = _sticker_prefix(src)
                        self.assertIsNotNone(prefix, f"Bad sticker prefix: {src}")
                        assert prefix is not None
                        referenced_stickers.append(prefix)

                        if spec.num >= 2:
                            w = int(it["width"])
                            h = int(it["height"])
                            self.assertLessEqual(w, 940, f"{ep_path.name}:{it['id']} width {w} > 940")
                            self.assertLessEqual(h, 922, f"{ep_path.name}:{it['id']} height {h} > 922")
                            src_png = src_by_prefix[prefix]
                            with Image.open(src_png) as im_s:
                                exp_w, exp_h = _fit_sticker(im_s.width, im_s.height)
                            self.assertLessEqual(abs(w - exp_w), 1, f"{ep_path.name}:{it['id']} width {w} != {exp_w}")
                            self.assertLessEqual(abs(h - exp_h), 1, f"{ep_path.name}:{it['id']} height {h} != {exp_h}")
                    else:
                        self.assertFalse(
                            bool(enter.get("lensCover")),
                            f"{ep_path.name}:{it['id']} non-sticker item must not set lensCover: true",
                        )
                        if spec.num >= 2 and engine_id != "sketch_annotation":
                            self.assertLessEqual(
                                enter_dur,
                                1.4 + 1e-6,
                                f"{ep_path.name}:{it['id']} right card enter.duration {enter_dur} > 1.4",
                            )

                    if engine_id == "stat_odometer_counter":
                        for k in it.get("keys") or []:
                            self.assertGreaterEqual(
                                float(k["t"]),
                                enter_at - 1e-6,
                                f"{ep_path.name}:{it['id']} stat_odometer_counter key t < enter_at",
                            )

                    if engine_id == "sankey_money_flow":
                        self.assertLessEqual(len(str(it.get("source", ""))), 8)
                        flows = [f for f in str(it.get("flows", "")).split(",") if f.strip()]
                        self.assertLessEqual(len(flows), 4)
                        self.assertGreaterEqual(float(it.get("height", 0)), 380.0)

                # Verify assigned stickers for this chunk
                expected_prefixes = [f"{n:03d}" for n in range(spec.sticker_start, spec.sticker_end + 1)]
                actual_prefixes = [_sticker_prefix(str(s["src"])) for s in chunk_stickers]
                self.assertEqual(actual_prefixes, expected_prefixes, f"{ep_path.name} sticker sequence mismatch")

                # No 3 consecutive stickers with identical enter.style or exit.style on ch02..ch16
                if spec.num >= 2:
                    s_enters = [str((s.get("enter") or {}).get("style") or "") for s in chunk_stickers]
                    s_exits = [str((s.get("exit") or {}).get("style") or "") for s in chunk_stickers if "exit" in s]
                    for i in range(2, len(s_enters)):
                        self.assertFalse(s_enters[i] == s_enters[i - 1] == s_enters[i - 2], f"{ep_path.name} 3 consecutive sticker enter styles")
                    for i in range(2, len(s_exits)):
                        self.assertFalse(s_exits[i] == s_exits[i - 1] == s_exits[i - 2], f"{ep_path.name} 3 consecutive sticker exit styles")

                # Final station must omit exit_at; earlier stations must not jump camera mid-explanation
                last_sticker = chunk_stickers[-1]
                last_station_x = float(last_sticker["x"])
                last_station_y = float(last_sticker["y"])
                for it in items:
                    dx_station = float(it["x"]) - last_station_x
                    dy_station = float(it["y"]) - last_station_y
                    if abs(dy_station) <= 50 and -50 <= dx_station <= 1100:
                        self.assertNotIn("exit_at", it, f"{ep_path.name}:{it['id']} final station item must omit exit_at")

                for st in chunk_stickers:
                    st_enter = float(st["enter_at"])
                    st_end = float(st["exit_at"]) if "exit_at" in st else dur
                    st_cam_x = float(st["x"]) + 460.0
                    st_cam_y = float(st["y"])
                    hold_keys = [
                        k for k in camera
                        if st_enter - 0.05 <= float(k["t"]) <= min(dur, st_end + 0.15) + 1e-6
                    ]
                    self.assertTrue(hold_keys, f"{ep_path.name}:{st['id']} missing camera hold keyframe")
                    for k in hold_keys:
                        self.assertLessEqual(abs(float(k["x"]) - st_cam_x), 20.0, f"{ep_path.name}:{st['id']} camera jumped mid-explanation (x)")
                        self.assertLessEqual(abs(float(k["y"]) - st_cam_y), 20.0, f"{ep_path.name}:{st['id']} camera jumped mid-explanation (y)")

        self.assertEqual(len(referenced_stickers), 300)
        self.assertEqual(set(referenced_stickers), {f"{n:03d}" for n in range(1, 301)})

    def test_05_render_supervisor_and_stitch_master_contracts(self) -> None:
        sup_path = EP_DIR / "render_supervisor.py"
        stitch_path = EP_DIR / "stitch_master.py"
        progress_md = EP_DIR / "RENDER_PROGRESS.md"
        status_log = EP_DIR / "render_status.log"

        for p in (sup_path, stitch_path, progress_md, status_log):
            self.assertTrue(p.is_file(), f"Missing production artifact: {p}")

        sup_src = sup_path.read_text(encoding="utf-8")
        stitch_src = stitch_path.read_text(encoding="utf-8")
        ast.parse(sup_src, filename=str(sup_path))
        ast.parse(stitch_src, filename=str(stitch_path))

        # Import cleanly with zero side effects
        sup_mod = _import_module_from_path("ep03_render_supervisor", sup_path)
        stitch_mod = _import_module_from_path("ep03_stitch_master", stitch_path)
        self.assertTrue(callable(getattr(sup_mod, "main", None)))
        self.assertTrue(callable(getattr(stitch_mod, "main", None)))

        # Verify render_supervisor.py CLI --help works and enforces serialized settings
        help_res = subprocess.run(
            [sys.executable, str(sup_path), "--help"],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
            timeout=20,
        )
        self.assertEqual(help_res.returncode, 0, help_res.stderr)

        # Verify chunk mapping covers ch01..ch16 (accept literal entries or parameterized templates)
        self.assertIn("episode_kafka_ch01_v4_max.json", sup_src)
        sup_has_ch_loop = ("episode_kafka_ch" in sup_src and "kafka_ch" in sup_src)
        self.assertTrue(
            sup_has_ch_loop and (
                all(s.json_name in sup_src for s in CHUNK_SPECS) or "{i" in sup_src or "{c" in sup_src or ":02d" in sup_src
            ),
            "render_supervisor.py must map all 16 chunks ch01..ch16",
        )

        sup_norm = sup_src.replace("\\", "/")
        for token in ("--workers", "1", "--segment-seconds", "10", "episodes/ep01_agentic_shift/audio_lib", ".ep03_global_render.lock"):
            self.assertIn(token, sup_norm, f"render_supervisor.py missing required token {token!r}")

        self.assertTrue(
            all(f"kafka_{s.chunk_id}.mp4" in stitch_src for s in CHUNK_SPECS)
            or ("kafka_ch" in stitch_src and ".mp4" in stitch_src and ":02d" in stitch_src),
            "stitch_master.py must reference all 16 chunk MP4s (kafka_ch01.mp4..kafka_ch16.mp4)",
        )
        stitch_norm = stitch_src.replace("_", "")
        for token in ("48000", "192k", "EP03_Apache_Kafka_4_0_QuickBite_1080p30.mp4"):
            self.assertIn(token, stitch_src, f"stitch_master.py missing required token {token!r}")
        self.assertIn("56118", stitch_norm, "stitch_master.py missing 56118 total frame count")

        if callable(getattr(stitch_mod, "build_master_mux_command", None)):
            mux_cmd = stitch_mod.build_master_mux_command(
                "ffmpeg",
                EP_DIR / "output" / "chunks_video_only.mp4",
                [EP_DIR / "output" / f"kafka_{s.chunk_id}.mp4" for s in CHUNK_SPECS],
                REPO_ROOT.parent / "KAFKA" / "output" / "EP03_Apache_Kafka_4_0_QuickBite_1080p30.mp4",
            )
            fc = mux_cmd[mux_cmd.index("-filter_complex") + 1]
            self.assertIn("concat=n=16:v=0:a=1", fc)
            self.assertIn("apad=pad_dur=1870.600000,atrim=duration=1870.600000", fc)
            self.assertIn("56118", mux_cmd)
        else:
            self.assertIn("concat=n=16:v=0:a=1", stitch_src)

        md_text = progress_md.read_text(encoding="utf-8")
        self.assertTrue(md_text.strip(), "RENDER_PROGRESS.md must not be empty")
        self.assertTrue("56118" in md_text or "56,118" in md_text, "RENDER_PROGRESS.md must track 56,118 total frames")
        for spec in CHUNK_SPECS:
            self.assertIn(spec.chunk_id, md_text, f"RENDER_PROGRESS.md missing {spec.chunk_id}")

        log_text = status_log.read_text(encoding="utf-8")
        self.assertTrue(log_text.strip(), "render_status.log must not be empty")


if __name__ == "__main__":
    unittest.main()
