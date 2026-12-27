/* Unit, determinism, boundary, and composition tests for all 17 TabletopX kinetic subsystems.
 * Run: node tests/test_kinetics_17.js
 */
"use strict";

import assert from "node:assert";
import "../engine/kinetics.js";
const K = globalThis.TabletopKinetics;

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log("  PASS:", name);
  } catch (err) {
    console.error("  FAIL:", name, "\n   ", err.message);
    process.exitCode = 1;
  }
}

console.log("TabletopX 17 Kinetic Subsystems — Test Suite");

test("exports all 17 kinetic calculators + shared primitives", () => {
  const required = [
    "parallax", "orbit", "reveal", "drawOn", "morph", "splitMerge",
    "flow", "trails", "scatter", "stack", "magnet",
    "impact", "bounce", "pulse", "ripple", "counter", "rotate",
    "evaluateItemKinetics", "evalEasing", "progress", "composeDeltas", "samplePolyline", "formatValue",
  ];
  for (const name of required) {
    assert.strictEqual(typeof K[name], "function", `Missing export: ${name}`);
  }
});

test("1. parallax shifts relative to camera & depthFactor", () => {
  const bg = K.parallax({ depth: 0.2 }, { x: 1100, y: 540 }, { x: 1000, y: 540 });
  const fg = K.parallax({ depth: -0.4 }, { x: 1100, y: 540 }, { x: 1000, y: 540 });
  assert.ok(bg.dx !== fg.dx, "bg and fg move at different rates");
  assert.ok(Math.sign(bg.dx) !== Math.sign(fg.dx), "bg and fg move opposite directions");
  const empty = K.parallax(null, null, null);
  assert.strictEqual(empty.dx, 0);
});

test("2. orbit supports circular/elliptical finite and continuous motion", () => {
  const a = K.orbit({ radiusX: 100, radiusY: 50, speed: 1, at: 0 }, 0);
  const b = K.orbit({ radiusX: 100, radiusY: 50, speed: 1, at: 0 }, Math.PI / 2);
  assert.ok(Math.abs(a.dx - 100) < 1e-6);
  assert.ok(Math.abs(b.dy - 50) < 1e-2);
  const before = K.orbit({ at: 2, radiusX: 80 }, 1);
  assert.strictEqual(before.active, false);
});

test("3. reveal supports wipe/circle/radial masks across start/mid/end", () => {
  const r0 = K.reveal({ mode: "wipe_left", at: 0, duration: 1 }, 0);
  const r1 = K.reveal({ mode: "wipe_left", at: 0, duration: 1 }, 1);
  assert.ok(r0.clipPath.includes("inset("));
  assert.ok(r1.clipPath.includes("0.00%"));
  const rc = K.reveal({ mode: "circle", at: 0, duration: 1 }, 0.5);
  assert.ok(rc.clipPath.includes("circle("));
});

test("4. drawOn progresses stroke dash offset deterministically", () => {
  const d0 = K.drawOn({ at: 0, duration: 2 }, 0, 400);
  const dMid = K.drawOn({ at: 0, duration: 2 }, 1, 400);
  const d1 = K.drawOn({ at: 0, duration: 2 }, 2, 400);
  assert.strictEqual(Number(d0.strokeDashoffset), 400);
  assert.ok(Number(dMid.strokeDashoffset) > 0 && Number(dMid.strokeDashoffset) < 400);
  assert.strictEqual(Number(d1.strokeDashoffset), 0);
});

test("5. morph interpolates compatible polygons and gracefully falls back", () => {
  const fromPts = "0,0 100,0 100,100 0,100";
  const toPts = "50,0 100,50 50,100 0,50";
  const m = K.morph({ fromPoints: fromPts, toPoints: toPts, at: 0, duration: 1 }, 0.5);
  assert.strictEqual(m.compatible, true);
  assert.ok(Array.isArray(m.points) && m.points.length === 4);
  assert.ok(typeof m.svgPoints === "string" && m.svgPoints.split(" ").length === 4);
  const fb = K.morph({ fromPoints: "0,0 100,0 50,100", toPoints: toPts, at: 0, duration: 1 }, 0.5);
  assert.strictEqual(fb.compatible, false);
  assert.strictEqual(fb.fallbackCrossfade, true);
});

test("6. splitMerge disperses and recombines deterministically", () => {
  const sp = K.splitMerge({ mode: "split", count: 4, spread: 120, at: 0, duration: 1 }, 1);
  assert.strictEqual(sp.parts.length, 4);
  assert.ok(Math.abs(sp.parts[0].dx) > 0 || Math.abs(sp.parts[3].dx) > 0);
  const mg = K.splitMerge({ mode: "merge", count: 4, spread: 120, at: 0, duration: 1 }, 1);
  assert.ok(Math.abs(mg.parts[0].dx) < 1e-6);
});

test("7. flow moves particles along polyline path", () => {
  const pts = [[0, 0], [200, 0], [200, 100]];
  const f = K.flow({ points: pts, count: 5, speed: 0.25, at: 0 }, 1.2);
  assert.strictEqual(f.particles.length, 5);
  assert.ok(f.particles.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
});

test("8. trails generates fading trail points behind moving path", () => {
  const tr = K.trails((tt) => ({ x: tt * 100, y: 0 }), { length: 6, step: 0.05 }, 1.5);
  assert.strictEqual(tr.length, 6);
  assert.ok(tr[0].opacity > tr[tr.length - 1].opacity);
});

test("9. scatter is deterministic for the same seed and reversible", () => {
  const s1 = K.scatter({ count: 6, seed: 42, distance: 150, at: 0, duration: 1 }, 1);
  const s2 = K.scatter({ count: 6, seed: 42, distance: 150, at: 0, duration: 1 }, 1);
  assert.deepStrictEqual(s1, s2);
  const sRev = K.scatter({ count: 6, seed: 42, distance: 150, reverse: true, at: 0, duration: 1 }, 1);
  assert.ok(Math.abs(sRev.items[0].dx) < 1e-6 && Math.abs(sRev.items[0].dy) < 1e-6);
});

test("10. stack arranges vertical, horizontal, and grid formations", () => {
  const v = K.stack({ mode: "vertical", count: 3, spacing: 20, at: 0, duration: 1 }, 1);
  const g = K.stack({ mode: "grid", count: 4, cols: 2, spacing: 30, at: 0, duration: 1 }, 1);
  assert.strictEqual(v.slots.length, 3);
  assert.strictEqual(v.slots[1].dy - v.slots[0].dy, 20);
  assert.strictEqual(g.slots.length, 4);
  assert.ok(g.slots[1].dx !== g.slots[0].dx && g.slots[2].dy !== g.slots[0].dy);
});

test("11. magnet pulls objects toward target smoothly", () => {
  const m0 = K.magnet({ targetX: 200, targetY: 0, radius: 500, strength: 1, at: 0, duration: 1 }, 0, { x: 0, y: 0 });
  const m1 = K.magnet({ targetX: 200, targetY: 0, radius: 500, strength: 1, at: 0, duration: 1 }, 1, { x: 0, y: 0 });
  assert.strictEqual(m0.dx, 0);
  assert.ok(m1.dx > 150);
});

test("12. impact produces shake/compression and settles to zero", () => {
  const during = K.impact({ at: 1, duration: 0.4, intensity: 1.0 }, 1.08);
  const after = K.impact({ at: 1, duration: 0.4, intensity: 1.0 }, 1.6);
  assert.ok(during.dx !== 0 || during.dy !== 0 || during.scaleX !== 1);
  assert.strictEqual(after.dx, 0);
  assert.strictEqual(after.scaleX, 1);
});

test("13. bounce arcs upward and settles cleanly", () => {
  const mid = K.bounce({ at: 0, duration: 1.2, height: 100, count: 3 }, 0.2);
  const end = K.bounce({ at: 0, duration: 1.2, height: 100, count: 3 }, 1.5);
  assert.ok(mid.dy < 0, "should bounce upward (negative dy)");
  assert.strictEqual(end.dy, 0);
});

test("14. pulse oscillates scale/opacity and respects finite count", () => {
  const active = K.pulse({ at: 0, frequency: 1, intensity: 0.2, count: 2 }, 0.5);
  const done = K.pulse({ at: 0, frequency: 1, intensity: 0.2, count: 2 }, 2.5);
  assert.ok(active.scaleX > 1.15);
  assert.strictEqual(done.scaleX, 1);
});

test("15. ripple emits staggered expanding waves", () => {
  const r = K.ripple({ at: 0, duration: 1.5, count: 3, stagger: 0.25, maxRadius: 200 }, 0.8);
  assert.ok(r.waves.length >= 2);
  assert.ok(r.waves[0].radius > r.waves[1].radius);
});

test("16. counter formats integers, decimals, percentages, and currency accurately", () => {
  assert.strictEqual(K.counter({ from: 0, to: 1000, at: 0, duration: 1, decimals: 0 }, 1).formatted, "1,000");
  assert.strictEqual(K.counter({ from: 0, to: 74.5, at: 0, duration: 1, decimals: 1, suffix: "%" }, 1).formatted, "74.5%");
  assert.strictEqual(K.counter({ from: 0, to: 195, at: 0, duration: 1, decimals: 0, prefix: "$", suffix: "M" }, 1).formatted, "$195M");
});

test("17. rotate supports 2D/3D cw/ccw and flip axes", () => {
  const cw = K.rotate({ axis: "z", direction: "cw", angle: 90, at: 0, duration: 1 }, 1);
  const ccw = K.rotate({ axis: "z", direction: "ccw", angle: 90, at: 0, duration: 1 }, 1);
  const flip = K.rotate({ axis: "flip_y", at: 0, duration: 1 }, 1);
  assert.strictEqual(cw.rz, 90);
  assert.strictEqual(ccw.rz, -90);
  assert.strictEqual(flip.ry, 180);
});

test("composition: evaluateItemKinetics merges multiple kinetics without overwrite", () => {
  const item = {
    x: 1000, y: 500,
    kinetics: [
      { type: "parallax", depth: 0.5 },
      { type: "pulse", at: 0, frequency: 1, intensity: 0.1 },
      { type: "rotate", axis: "z", angle: 15, at: 0, duration: 1 },
      { type: "counter", from: 0, to: 500, at: 0, duration: 1, prefix: "$" },
    ],
  };
  const d = K.evaluateItemKinetics(item, 0.5, { x: 1100, y: 500 }, { x: 1000, y: 500 });
  assert.ok(d !== null);
  assert.ok(Math.abs(d.dx) > 0, "parallax dx preserved");
  assert.ok(d.scaleX > 1.05, "pulse scaleX preserved");
  assert.ok(d.rz > 0, "rotate rz preserved");
  assert.strictEqual(typeof d.textOverride, "string");
});

test("boundary: invalid or empty item kinetics returns null safely", () => {
  assert.strictEqual(K.evaluateItemKinetics({}, 1, {}, { x: 0, y: 0 }), null);
  assert.strictEqual(K.evaluateItemKinetics({ kinetics: [{ type: "unknown_future_fx" }, null] }, 1, {}, { x: 0, y: 0 }), null);
});

console.log(`\nCompleted: ${passed} passed${process.exitCode ? " (with failures)" : " — ALL GREEN"}`);
