"""Focused contract tests for TabletopX review fixes (stdlib unittest, zero extra deps)."""

from __future__ import annotations

import json
import math
import shutil
import struct
import sys
import tempfile
import unittest
import wave
from pathlib import Path

import numpy as np

ENGINE_DIR = Path(__file__).resolve().parents[1] / "engine"
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

import auto_director  # noqa: E402
import catalog  # noqa: E402
import export_subs  # noqa: E402
import ingest_media  # noqa: E402
import render  # noqa: E402
import validate  # noqa: E402


def write_tone_wav(path: Path, freq_hz: float, duration_s: float = 2.0, amp: float = 0.4) -> None:
    sr = 48_000
    n = int(round(sr * duration_s))
    path.parent.mkdir(parents=True, exist_ok=True)
    samples = [int(round(amp * math.sin(2.0 * math.pi * freq_hz * i / sr) * 32767.0)) for i in range(n)]
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(struct.pack(f"<{n}h", *samples))


def window_rms(wav_path: Path, start_s: float, end_s: float) -> float:
    with wave.open(str(wav_path), "rb") as w:
        sr = w.getframerate()
        ch = w.getnchannels()
        w.setpos(int(round(start_s * sr)))
        frames = int(round((end_s - start_s) * sr))
        raw = w.readframes(frames)
    arr = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    if ch > 1:
        arr = arr.reshape(-1, ch)
    return float(np.sqrt(np.mean(arr ** 2))) if arr.size else 0.0


class TabletopXContractTests(unittest.TestCase):
    def test_catalog_exposes_props_schema_and_counts(self) -> None:
        cat_path = ENGINE_DIR / "plugins" / "catalog.json"
        data = json.loads(cat_path.read_text(encoding="utf-8"))
        self.assertGreaterEqual(data["pluginCount"], 54)
        self.assertEqual(data["presetCount"], 500)
        with_schema = sum(1 for p in data["plugins"] if isinstance(p.get("propsSchema"), dict) and p["propsSchema"])
        self.assertEqual(with_schema, data["pluginCount"], f"Expected propsSchema on all {data['pluginCount']} plugins, got {with_schema}")

    def test_validate_blocks_remote_urls_and_enforces_modes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ep = Path(tmp) / "ep_test"
            ep.mkdir()
            ep_json = ep / "episode.json"
            payload = {
                "meta": {"width": 1920, "height": 1080, "fps": 60, "duration": 4.0, "world_width": 8000, "world_height": 4000},
                "items": [
                    {"id": "remote_card", "type": "torn_paper_headline", "src": "https://example.com/image.png", "width": 400, "height": 200, "enter_at": 0.2},
                    {"id": "missing_local", "type": "stamp_seal_badge", "src": "media/does_not_exist.png", "width": 300, "height": 150, "enter_at": 1.0},
                ],
                "cutaways": [{"id": "cw1", "src": "http://example.com/clip.mp4"}],
            }
            ep_json.write_text(json.dumps(payload), encoding="utf-8")

            # auto mode: missing VO + SSML + remote URLs must all be errors
            errors, warnings = validate.validate_episode(ep_json, mode="auto")
            self.assertTrue(any("remote media URL forbidden" in e and "remote_card" in e for e in errors))
            self.assertTrue(any("remote media URL forbidden" in e and "cutaway:cw1" in e for e in errors))
            self.assertTrue(any("voiceover" in e.lower() for e in errors))
            self.assertTrue(any("ssml" in e.lower() for e in errors))

            # preview mode: missing VO/SSML are warnings, remote URLs stay errors
            errors_prev, warnings_prev = validate.validate_episode(ep_json, mode="preview")
            self.assertTrue(any("remote media URL forbidden" in e for e in errors_prev))
            self.assertTrue(any("voiceover" in w.lower() for w in warnings_prev))
            self.assertTrue(any("ssml" in w.lower() for w in warnings_prev))

    def test_render_rejects_remote_urls(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            sb = Path(tmp) / "storyboard.json"
            sb.write_text(
                json.dumps({
                    "meta": {"width": 1920, "height": 1080, "fps": 60, "duration": 2.0, "world_width": 8000, "world_height": 4000},
                    "items": [{"id": "bad", "type": "torn_paper_headline", "src": "https://example.com/a.png", "width": 400, "height": 200, "enter_at": 0.0}],
                }),
                encoding="utf-8",
            )
            with self.assertRaises(ValueError) as ctx:
                render.load_storyboard(sb)
            self.assertIn("remote URL", str(ctx.exception))

    def test_bgm_missing_mood_preserves_chapter_alignment(self) -> None:
        ffmpeg = shutil.which("ffmpeg")
        if not ffmpeg:
            self.skipTest("ffmpeg not installed")
        with tempfile.TemporaryDirectory() as tmp:
            audio_root = Path(tmp) / "audio"
            write_tone_wav(audio_root / "bgm" / "mystery" / "m.wav", 440.0, duration_s=4.0)
            write_tone_wav(audio_root / "bgm" / "reveal" / "r.wav", 660.0, duration_s=4.0)
            # Notice 'analytical' intentionally has NO track!
            chapters = [
                {"id": "ch1", "mood": "mystery", "duration": 4.0},
                {"id": "ch2", "mood": "analytical", "duration": 4.0},
                {"id": "ch3", "mood": "reveal", "duration": 4.0},
            ]
            out_wav = Path(tmp) / "bed.wav"
            result = render.build_bgm_mood_bed(ffmpeg, chapters, 12.0, out_wav, crossfade_s=0.4, audio_root=audio_root)
            self.assertIsNotNone(result)
            rms_ch1 = window_rms(out_wav, 0.5, 3.0)
            rms_ch2 = window_rms(out_wav, 5.0, 7.0)
            rms_ch3 = window_rms(out_wav, 9.0, 11.5)
            self.assertGreater(rms_ch1, 0.1, "Chapter 1 mystery track should be audible")
            self.assertLess(rms_ch2, 0.005, f"Chapter 2 missing mood must remain silent (got rms={rms_ch2:.4f})")
            self.assertGreater(rms_ch3, 0.1, "Chapter 3 reveal track should start at 8s and be audible at 9-11.5s")

    def test_export_subs_preserves_ssml_chapter_timestamps(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ssml = Path(tmp) / "script.ssml"
            ssml.write_text(
                """<speak>
                  <!-- CHAPTER: Intro | mood=mystery | start=00:00.0 -->
                  <mark name="m1" />Opening hook text here.
                  <!-- CHAPTER: Evidence | mood=analytical | start=00:12.0 -->
                  <mark name="m2" />Key evidence revealed.
                </speak>""",
                encoding="utf-8",
            )
            prefix = Path(tmp) / "out" / "ep"
            _srt, ch_txt = export_subs.write_exports(ssml, prefix)
            text = ch_txt.read_text(encoding="utf-8")
            self.assertIn("00:00 Intro", text)
            self.assertIn("00:12 Evidence", text)

    def test_ingest_media_local_html_and_beat_mapping(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ep = Path(tmp) / "ep_semi"
            (ep / "input").mkdir(parents=True)
            (ep / "input" / "script.ssml").write_text(
                """<speak>
                  <!-- CHAPTER: Port Chokepoint | mood=tension | start=00:00.0 -->
                  <mark name="chokepoint_map" />Oil shipping tankers cross the narrow strait.
                </speak>""",
                encoding="utf-8",
            )
            html_file = ep / "input" / "shipping_tankers_report.html"
            html_file.write_text(
                "<html><body><h1>Oil Shipping Tankers</h1><p>Narrow strait chokepoint report covering 2025 volume.</p></body></html>",
                encoding="utf-8",
            )
            orig_bytes = html_file.read_bytes()

            manifest = {"schema": "tabletopx-media-manifest-v1", "assets": []}
            added = ingest_media.ingest_local_inputs(ep, manifest)
            self.assertEqual(added, 1)
            self.assertEqual(html_file.read_bytes(), orig_bytes, "Original input file must not be mutated")
            self.assertEqual(len(manifest["assets"][0]["sha256"]), 64)

            beats = ingest_media.collect_beats(ep, ep / "input" / "script.ssml")
            mapping = ingest_media.propose_beat_mapping(manifest["assets"], beats, {})
            self.assertEqual(mapping["mappings"][0]["status"], "auto_matched")
            self.assertEqual(mapping["mappings"][0]["beat_id"], "chokepoint_map")

            sources_md = ingest_media.write_sources_md(ep, manifest)
            self.assertTrue(sources_md.is_file())
            self.assertIn("shipping_tankers_report.html", sources_md.read_text(encoding="utf-8"))

    def test_auto_director_mode1_smart_protection_and_anti_repetition(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ep = Path(tmp) / "ep_auto"
            (ep / "input").mkdir(parents=True)
            (ep / "input" / "script.ssml").write_text(
                """<speak>
                  <!-- CHAPTER: Market Crash | mood=tension | start=00:00.0 -->
                  <!--
                    plugin: torn_paper_headline
                    card_title: "MARKET CRASH 2025"
                    card_sub: "$48M LOST"
                    en_sub: "Markets dropped sharply in 2025."
                  -->
                  <mark name="hook_drop" />తెలుగు నారేషన్ ఇక్కడ ఉంది $48M in 2025.
                  <mark name='debt_ratio' variant='dark' sfx="stamp_hit" />Corporate debt rose 80% in "historic leverage surge".
                  <!-- CHAPTER: The Data | mood=analytical | start=00:10.0 -->
                  <mark name="bar_compare" />Compare market share across top four firms.
                </speak>""",
                encoding="utf-8",
            )

            # 1) SSML-only run: no episode.json yet -> writes episode.json + director_plan.json immediately
            plan_ssml = auto_director.direct_episode(ep, mode="auto", seed="test_seed")
            self.assertEqual(plan_ssml["timingSource"], "ssml_estimate")
            self.assertTrue((ep / "episode.json").is_file())
            self.assertTrue((ep / "director_plan.json").is_file())

            ep_data = json.loads((ep / "episode.json").read_text(encoding="utf-8"))
            self.assertEqual(ep_data["meta"]["timingSource"], "ssml_estimate")
            first_item = ep_data["chapters"][0]["items"][0]
            self.assertEqual(first_item["type"], "torn_paper_headline")
            self.assertEqual(first_item["headline"], "MARKET CRASH 2025")
            self.assertEqual(first_item["subtitle_en"], "Markets dropped sharply in 2025.")
            # Telugu script must NOT leak onto English card headline
            self.assertFalse(auto_director.TELUGU_RE.search(first_item.get("headline", "")))

            # Anti-repetition verified
            beats = plan_ssml["beats"]
            for i in range(1, len(beats)):
                self.assertNotEqual(beats[i]["selected_engine"], beats[i - 1]["selected_engine"])
                self.assertNotEqual(beats[i]["enter_style"], beats[i - 1]["enter_style"])

            # 2) Smart protection: episode.json exists -> edits preserved, draft written instead
            first_item["headline"] = "CUSTOM MANUAL EDIT"
            ep_data["chapters"][0]["camera"][0]["x"] = 123
            (ep / "episode.json").write_text(json.dumps(ep_data), encoding="utf-8")

            auto_director.direct_episode(ep, mode="auto", seed="test_seed")
            self.assertTrue((ep / "episode.draft.json").is_file())
            still_custom = json.loads((ep / "episode.json").read_text(encoding="utf-8"))
            self.assertEqual(still_custom["chapters"][0]["items"][0]["headline"], "CUSTOM MANUAL EDIT")

            # 3) Non-destructive --resnap-only snaps cumulative frames to voiceover.wav while preserving manual edits
            write_tone_wav(ep / "input" / "voiceover.wav", 220.0, duration_s=17.5, amp=0.1)
            auto_director.direct_episode(ep, mode="auto", seed="test_seed", resnap_only=True)
            resnapped = json.loads((ep / "episode.json").read_text(encoding="utf-8"))
            self.assertEqual(resnapped["meta"]["timingSource"], "voiceover_wav")
            self.assertAlmostEqual(resnapped["meta"]["duration"], 17.5, places=3)
            self.assertEqual(resnapped["chapters"][0]["items"][0]["headline"], "CUSTOM MANUAL EDIT")
            self.assertEqual(resnapped["chapters"][0]["camera"][0]["x"], 123)

            errs, _warns = validate.validate_episode(ep / "episode.json", mode="auto")
            self.assertEqual(errs, [], f"Resnapped episode failed validation: {errs}")

    def test_auto_director_mode2_media_hint_and_traversal_block(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ep = Path(tmp) / "ep_semi_dir"
            (ep / "input").mkdir(parents=True)
            (ep / "media").mkdir(parents=True)
            (ep / "input" / "chart.png").write_bytes(b"fake-png")
            (ep / "media" / "tanker.png").write_bytes(b"fake-png")
            (ep / "media" / "maybe.png").write_bytes(b"fake-png")
            (ep / "input" / "script.ssml").write_text(
                """<speak>
                  <!-- CHAPTER: Port Chokepoint | mood=tension | start=00:00.0 -->
                  <mark name="beat_chart" media="chart.png" card_title="VOLUME CHART" />Shipping chart.
                  <mark name="beat_port" />Oil tankers cross the narrow strait.
                  <mark name="beat_price" />Freight costs doubled overnight.
                </speak>""",
                encoding="utf-8",
            )
            (ep / "media" / "beat_mapping.json").write_text(
                json.dumps({
                    "schema": "tabletopx-beat-mapping-v1",
                    "mappings": [
                        {"asset_id": "asset_001", "local_path": "media/tanker.png", "kind": "image", "beat_id": "beat_port", "chapter_id": "ch_01", "status": "auto_matched", "human_decision": "approved"},
                        {"asset_id": "asset_002", "local_path": "media/maybe.png", "kind": "image", "beat_id": "beat_price", "chapter_id": "ch_01", "status": "needs_review", "human_decision": None},
                    ],
                }),
                encoding="utf-8",
            )

            plan = auto_director.direct_episode(ep, mode="semi", seed="semi_seed")
            beats = {b["beat_id"]: b for b in plan["beats"]}
            self.assertEqual(beats["beat_chart"]["source"], "user_media")
            self.assertEqual(beats["beat_port"]["source"], "user_media")
            self.assertEqual(beats["beat_price"]["source"], "procedural", "needs_review asset must NOT auto-inject")
            self.assertEqual(plan["reviewQueueCount"], 1)

            ep_data = json.loads((ep / "episode.json").read_text(encoding="utf-8"))
            self.assertEqual(ep_data["chapters"][0]["items"][0]["src"], "input/chart.png")

            # Traversal and remote URLs must be rejected
            with self.assertRaises(ValueError):
                auto_director.resolve_local_media_hint(ep, "../secret.png")
            with self.assertRaises(ValueError):
                auto_director.resolve_local_media_hint(ep, "https://example.com/x.png")

    def test_rail_camera_pans_are_smooth_not_teleports(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ep = Path(tmp) / "ep_rail"
            (ep / "input").mkdir(parents=True)
            (ep / "input" / "script.ssml").write_text(
                """<speak>
                  <!-- start_sec: 0.0 | duration_sec: 8.0 | card_title: "BEAT ONE" -->
                  <mark name="b1" />First beat copy.
                  <!-- start_sec: 8.0 | duration_sec: 8.0 | card_title: "BEAT TWO" -->
                  <mark name="b2" />Second beat copy.
                </speak>""",
                encoding="utf-8",
            )
            auto_director.direct_episode(ep, mode="auto", seed="rail_test", layout="rail")
            data = json.loads((ep / "episode.json").read_text(encoding="utf-8"))
            cam = data["chapters"][0]["camera"]
            # Find the pan transition where camera.x jumps by ~2100px between consecutive keyframes
            pan_spans = [
                cam[i + 1]["t"] - cam[i]["t"]
                for i in range(len(cam) - 1)
                if abs(cam[i + 1]["x"] - cam[i]["x"]) > 1000
            ]
            self.assertTrue(pan_spans, "Expected at least one horizontal station pan")
            for dt in pan_spans:
                self.assertGreaterEqual(dt, 0.9, f"Station pan duration too short ({dt:.3f}s) — camera would teleport!")

    def test_cinema_camera_easings_and_modes(self) -> None:
        import subprocess
        script = (
            "const fs = require('fs'); const vm = require('vm');"
            "const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);"
            "vm.runInContext(fs.readFileSync('./engine/motion.js','utf8'), ctx);"
            "const M = ctx.TabletopMotion;"
            "const names = ['whip_pan','whip_tilt','slow_creep_in','slow_drift_out','dolly_reveal',"
            "'punch_in','snap_zoom_out','tabletop_glide','curved_arc_pan','dutch_tilt_in',"
            "'dutch_cant_hold','rack_focus_glide','orbital_drift','handheld_breathe'];"
            "for (const n of names) { if (typeof M.EASINGS[n] !== 'function') throw new Error('Missing easing: ' + n); }"
            "const keys = [{t:0,x:0,y:0,zoom:1,shake:1},{t:1,x:1000,y:0,zoom:1.2,ease:'curved_arc_pan',arcY:-180,drift:1,driftMode:'handheld'},{t:2,x:2000,y:0,zoom:1,ease:'rack_focus_glide',drift:1,driftMode:'orbit'}];"
            "const mid = M.cameraAt(keys, 0.5, false);"
            "if (mid.y >= -100) throw new Error('Expected parabolic arcY bow, got ' + mid.y);"
            "const sh = M.cameraAt(keys, 0.04, false);"
            "if (Math.abs(sh.x - sh.baseX) < 0.01) throw new Error('Expected impact_shake offset');"
            "console.log('OK:' + names.length);"
        )
        res = subprocess.run(["node", "-e", script], cwd=str(ENGINE_DIR.parent), capture_output=True, text=True, check=True)
        self.assertIn("OK:14", res.stdout)

    def test_collect_solo_audio_windows_compiled_flat_and_uncompiled(self) -> None:
        uncompiled = {
            "meta": {"width": 1920, "height": 1080, "fps": 60, "duration": 20.0, "world_width": 8000, "world_height": 4000},
            "chapters": [
                {
                    "id": "ch1",
                    "duration": 8.0,
                    "items": [
                        {"id": "bg1", "type": "torn_paper_headline", "enter_at": 0.5},
                        {"id": "clip1", "type": "speaker_clip_showcase", "enter_at": 2.0, "duration": 3.5, "soloAudio": True},
                    ],
                },
                {
                    "id": "ch2",
                    "duration": 12.0,
                    "items": [
                        {"id": "clip2", "type": "speaker_clip_showcase", "enter_at": 4.25, "duration": 4.5, "soloAudio": True},
                    ],
                },
            ],
        }
        expected = [(2.0, 5.5), (12.25, 16.75)]
        self.assertEqual(render.collect_solo_audio_windows(uncompiled), expected)

        compiled = render.compile_chaptered_for_render(uncompiled)
        self.assertEqual(render.collect_solo_audio_windows(compiled), expected)

        flat = {
            "meta": {"width": 1920, "height": 1080, "fps": 60, "duration": 15.0, "world_width": 8000, "world_height": 4000},
            "items": [
                {"id": "clip_late", "type": "speaker_clip_showcase", "enter_at": 12.0, "soloAudio": True},
                {"id": "clip_early", "type": "speaker_clip_showcase", "enter_at": 1.5, "duration": 2.5, "soloAudio": True},
                {"id": "normal", "type": "stamp_seal_badge", "enter_at": 5.0, "duration": 3.0},
            ],
        }
        self.assertEqual(render.collect_solo_audio_windows(flat), [(1.5, 4.0), (12.0, 15.0)])

        with tempfile.TemporaryDirectory() as tmp:
            sb_path = Path(tmp) / "chaptered_solo.json"
            sb_path.write_text(json.dumps(uncompiled), encoding="utf-8")
            loaded = render.load_storyboard(sb_path)
            self.assertEqual(render.collect_solo_audio_windows(loaded), expected)

    def test_solo_audio_exit_at_fallback_and_clip_mix_command(self) -> None:
        sb = {
            "meta": {"width": 1920, "height": 1080, "fps": 30, "duration": 20.0, "world_width": 8000, "world_height": 4000},
            "items": [
                {"id": "cw_doc", "type": "speaker_clip_showcase", "src": "media/clips/test.mp4", "enter_at": 4.0, "exit_at": 11.5, "media_start": 0.5, "soloAudio": True},
            ],
        }
        items = render.collect_solo_audio_items(sb)
        self.assertEqual(len(items), 1)
        self.assertEqual((items[0]["start"], items[0]["end"]), (4.0, 11.5))
        self.assertEqual(items[0]["media_start"], 0.5)

        with tempfile.TemporaryDirectory() as tmp:
            tdir = Path(tmp)
            dummy_concat = tdir / "concat.txt"
            dummy_foley = tdir / "foley.wav"
            dummy_clip = tdir / "clip.mp4"
            dummy_out = tdir / "out.mp4"
            dummy_concat.write_text("", encoding="utf-8")
            dummy_foley.write_bytes(b"0")
            dummy_clip.write_bytes(b"0")
            cmd = render.build_delivery_command(
                "ffmpeg", dummy_concat, dummy_foley, dummy_out, 20.0, 600, None,
                mute_windows=[(4.0, 11.5)],
                solo_clips=[{"id": "cw_doc", "start": 4.0, "end": 11.5, "media_start": 0.5, "path": dummy_clip}],
            )
            fc = cmd[cmd.index("-filter_complex") + 1]
            self.assertIn("[solo_0]", fc)
            self.assertIn("adelay=4000|4000", fc)
            self.assertIn("afade=t=in", fc)
            self.assertIn("atrim=start=0.500000:duration=7.500000", fc)
            self.assertIn("amix=inputs=2", fc)
            self.assertNotIn("loudnorm", fc)


if __name__ == "__main__":
    unittest.main()
