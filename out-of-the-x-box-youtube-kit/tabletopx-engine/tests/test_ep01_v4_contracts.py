"""Black-box contract tests for EP01 v4 chunk01..chunk09 storyboards and assets."""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

ENGINE_DIR = Path(__file__).resolve().parents[1] / "engine"
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

import render  # noqa: E402


EP01_DIR = Path(__file__).resolve().parents[1] / "episodes" / "ep01_agentic_shift"


class Ep01V4ContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.raw_chunks: dict[int, dict] = {}
        cls.loaded_chunks: dict[int, dict] = {}
        cls.chunk_paths: dict[int, Path] = {}
        for idx in range(1, 10):
            path = EP01_DIR / f"chunk{idx:02d}.json"
            cls.chunk_paths[idx] = path
            cls.raw_chunks[idx] = json.loads(path.read_text(encoding="utf-8"))
            cls.loaded_chunks[idx] = render.load_storyboard(path)

    def test_all_chunks_load_validate_assets_and_integer_60fps_frames(self) -> None:
        for idx in range(1, 10):
            with self.subTest(chunk=f"chunk{idx:02d}"):
                path = self.chunk_paths[idx]
                raw = self.raw_chunks[idx]
                sb = self.loaded_chunks[idx]

                dur = float(sb["meta"]["duration"])
                self.assertLess(abs(dur * 60.0 - round(dur * 60.0)), 1e-3, f"chunk{idx:02d} duration {dur} not exact 60fps integer")

                for item in sb.get("items", []):
                    for asset_key in ("src", "icebergSrc", "signpostSrc"):
                        ref = item.get(asset_key)
                        if ref:
                            resolved = render.validate_local_asset(path, ref, item["id"])
                            self.assertTrue(resolved.is_file(), f"Missing {asset_key} for {item['id']}: {resolved}")

                for ch_idx, ch in enumerate(raw.get("chapters") or [raw]):
                    items = sorted(ch.get("items", []), key=lambda it: float(it.get("enter_at", 0.0)))
                    styles = [str((it.get("enter") or {}).get("style") or "z_drop") for it in items]
                    for pos in range(2, len(styles)):
                        self.assertFalse(
                            styles[pos] == styles[pos - 1] == styles[pos - 2],
                            f"chunk{idx:02d} chapter[{ch_idx}] has 3 consecutive enter.style={styles[pos]!r} at item {items[pos]['id']}",
                        )

    def test_solo_audio_windows_across_all_chunks(self) -> None:
        expected_windows = {
            1: [],
            2: [(17.0, 22.0), (46.35, 50.85)],
            3: [],
            4: [],
            5: [(22.4, 27.4)],
            6: [(21.32, 25.82)],
            7: [],
            8: [],
            9: [],
        }
        for idx, expected in expected_windows.items():
            with self.subTest(chunk=f"chunk{idx:02d}"):
                self.assertEqual(render.collect_solo_audio_windows(self.loaded_chunks[idx]), expected)

    def test_chunk04_receipt_and_redacted_prop_schemas(self) -> None:
        items = {it["id"]: it for it in self.loaded_chunks[4]["items"]}

        receipt = items["b13_receipt"]
        self.assertEqual(receipt["type"], "receipt_ledger_roll")
        self.assertIsInstance(receipt.get("ref"), str)
        self.assertTrue(receipt["ref"])
        self.assertIsInstance(receipt.get("total_label"), str)
        self.assertTrue(receipt["total_label"])
        self.assertIsInstance(receipt.get("total_value"), str)
        self.assertTrue(receipt["total_value"])
        rows = receipt.get("rows")
        self.assertIsInstance(rows, list)
        self.assertGreater(len(rows), 0)
        for row in rows:
            self.assertIsInstance(row, dict)
            self.assertIn("label", row)
            self.assertIn("value", row)

        redacted = items["b14_redacted"]
        self.assertEqual(redacted["type"], "redacted_file_reveal")
        self.assertIsInstance(redacted.get("doc_id"), str)
        self.assertTrue(redacted["doc_id"])
        self.assertIsInstance(redacted.get("classification"), str)
        self.assertTrue(redacted["classification"])
        self.assertIsInstance(redacted.get("reveal_at"), (int, float))
        lines = redacted.get("lines")
        self.assertIsInstance(lines, list)
        self.assertGreater(len(lines), 0)
        for line in lines:
            self.assertIsInstance(line, dict)
            self.assertIn("label", line)
            self.assertIn("text", line)

    def test_chunks_07_to_09_prop_and_outro_schemas(self) -> None:
        c7_items = {it["id"]: it for it in self.loaded_chunks[7]["items"]}
        b23 = c7_items["b23_flow"]
        self.assertEqual(b23["type"], "flow_transfer_nodes")
        for key in ("from_label", "to_label", "amount", "preset"):
            self.assertIn(key, b23)
        self.assertIsInstance(b23["amount"], (int, float))

        b24 = c7_items["b24_price"]
        self.assertEqual(b24["type"], "price_tag_drop")
        for key in ("variant", "label", "value", "sublabel", "string"):
            self.assertIn(key, b24)
        self.assertIsInstance(b24["string"], bool)

        c8_items = {it["id"]: it for it in self.loaded_chunks[8]["items"]}
        b28 = c8_items["b28_safety_ev"]
        self.assertGreater(len(b28.get("highlight_rects", [])), 0)
        self.assertGreaterEqual(float(b28["highlight_rects"][0]["start"]), float(b28["enter_at"]))

        b29 = c8_items["b29_pyramid"]
        self.assertEqual(b29["type"], "funnel_pyramid_model")
        tiers = b29.get("tiers")
        self.assertIsInstance(tiers, list)
        self.assertGreater(len(tiers), 0)
        for tier in tiers:
            self.assertIsInstance(tier, dict)
            self.assertIn("label", tier)
            self.assertIn("value", tier)

        c9_raw = self.raw_chunks[9]
        c9_items = {it["id"]: it for it in self.loaded_chunks[9]["items"]}
        b33 = c9_items["b33_tree"]
        self.assertEqual(b33["type"], "decision_tree_fork")
        self.assertTrue(str(b33.get("signpostSrc", "")).endswith("25_b33_decision_tree_signpost.png"))

        outro_ch = next((ch for ch in c9_raw["chapters"] if ch.get("id") == "ch_outro"), None)
        self.assertIsNotNone(outro_ch, "chunk09 must contain ch_outro chapter")
        outro_cutaway = next(
            (it for it in outro_ch.get("items", []) if it.get("type") == "fullbleed_video_cutaway"),
            None,
        )
        self.assertIsNotNone(outro_cutaway, "ch_outro must contain fullbleed_video_cutaway")
        self.assertTrue(outro_cutaway.get("noScrim"))
        self.assertTrue(outro_cutaway.get("noFrame"))
        self.assertTrue(outro_cutaway.get("staticZoom"))
        self.assertEqual(outro_cutaway.get("fit"), "cover")


if __name__ == "__main__":
    unittest.main()
