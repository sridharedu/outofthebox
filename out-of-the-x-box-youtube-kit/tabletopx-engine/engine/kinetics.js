/* TabletopX Composable Kinetic Subsystems Library (Zero-Build Vanilla JS + CommonJS).
 * Extends TabletopMotion WITHOUT modifying motion.js or the 5 original kinetics
 * (underlays, coin_piles, transfers, moves, breeze).
 *
 * All 17 subsystems are pure deterministic functions of virtual time t (seconds):
 *   1. parallax     2. orbit       3. reveal      4. draw_on     5. morph
 *   6. split_merge  7. flow        8. trails      9. scatter     10. stack
 *   11. magnet      12. impact     13. bounce     14. pulse      15. ripple
 *   16. counter     17. rotate
 */
(function (root) {
  "use strict";

  const M = (typeof module !== "undefined" && module.exports && typeof require === "function")
    ? require("./motion.js")
    : (root.TabletopMotion || {});

  const num = (v, fb = 0) => (typeof v === "number" && Number.isFinite(v) ? v : (v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : fb));
  const clamp = M.clamp || ((v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v)));
  const lerp = M.lerp || ((a, b, u) => a + (b - a) * u);
  const rand = M.rand || ((seed) => {
    let h = 2166136261 >>> 0;
    const s = String(seed);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return (h & 0xfffffff) / 0x10000000;
  });
  const EASINGS = M.EASINGS || {
    linear: (u) => u,
    outCubic: (u) => 1 - Math.pow(1 - u, 3),
    inOutCubic: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
    inOutSine: (u) => -(Math.cos(Math.PI * u) - 1) / 2,
    outBack: (u) => 1 + 2.70158 * Math.pow(u - 1, 3) + 1.70158 * Math.pow(u - 1, 2),
  };

  // ---------- Shared Primitives ----------
  function evalEasing(name, u) {
    const cu = clamp(num(u, 0), 0, 1);
    const fn = (typeof name === "string" && EASINGS[name]) ? EASINGS[name] : (EASINGS.outCubic || ((x) => x));
    return fn(cu);
  }

  function progress(t, start, dur, ease = "outCubic") {
    const s = num(start, 0);
    const d = Math.max(1e-4, num(dur, 1.0));
    if (t <= s) return { raw: 0, eased: 0, active: t >= s, done: false };
    const raw = clamp((t - s) / d, 0, 1);
    return { raw, eased: evalEasing(ease, raw), active: raw < 1, done: raw >= 1 };
  }

  function emptyDelta() {
    return {
      dx: 0, dy: 0, scaleX: 1, scaleY: 1,
      rx: 0, ry: 0, rz: 0,
      opacityMul: 1, clipPath: "", origin: "", textOverride: null,
    };
  }

  function composeDeltas(deltas) {
    const out = emptyDelta();
    for (const d of deltas || []) {
      if (!d) continue;
      out.dx += num(d.dx, 0);
      out.dy += num(d.dy, 0);
      out.scaleX *= num(d.scaleX, 1);
      out.scaleY *= num(d.scaleY, 1);
      out.rx += num(d.rx, 0);
      out.ry += num(d.ry, 0);
      out.rz += num(d.rz, 0);
      out.opacityMul *= clamp(num(d.opacityMul, 1), 0, 1);
      if (d.clipPath) out.clipPath = d.clipPath;
      if (d.origin) out.origin = d.origin;
      if (d.textOverride !== undefined && d.textOverride !== null) out.textOverride = d.textOverride;
    }
    return out;
  }

  // Deterministic polyline sampler: points = [[x,y], ...]
  function samplePolyline(points, u) {
    if (!Array.isArray(points) || !points.length) return { x: 0, y: 0, angle: 0 };
    if (points.length === 1) return { x: num(points[0][0]), y: num(points[0][1]), angle: 0 };
    const cu = clamp(num(u, 0), 0, 1);
    const lens = [0];
    let total = 0;
    for (let i = 1; i < points.length; i++) {
      const d = Math.hypot(num(points[i][0]) - num(points[i - 1][0]), num(points[i][1]) - num(points[i - 1][1]));
      total += d;
      lens.push(total);
    }
    if (total <= 1e-6) return { x: num(points[0][0]), y: num(points[0][1]), angle: 0 };
    const target = cu * total;
    for (let i = 1; i < lens.length; i++) {
      if (target <= lens[i] || i === lens.length - 1) {
        const seg = Math.max(1e-6, lens[i] - lens[i - 1]);
        const f = clamp((target - lens[i - 1]) / seg, 0, 1);
        const x0 = num(points[i - 1][0]), y0 = num(points[i - 1][1]);
        const x1 = num(points[i][0]), y1 = num(points[i][1]);
        return {
          x: lerp(x0, x1, f),
          y: lerp(y0, y1, f),
          angle: (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI,
        };
      }
    }
    const last = points[points.length - 1];
    return { x: num(last[0]), y: num(last[1]), angle: 0 };
  }

  function formatValue(val, opts = {}) {
    const mode = String(opts.format || "integer").toLowerCase();
    const decimals = Math.max(0, Math.min(6, Math.trunc(num(opts.decimals, mode === "decimal" ? 2 : (mode === "percent" ? 1 : 0)))));
    const prefix = opts.prefix !== undefined ? String(opts.prefix) : (mode === "currency" ? "$" : "");
    const suffix = opts.suffix !== undefined ? String(opts.suffix) : (mode === "percent" ? "%" : "");
    const fixed = Number(val).toFixed(decimals);
    const parts = fixed.split(".");
    if (opts.commas !== false) {
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }
    return `${prefix}${parts.join(".")}${suffix}`;
  }

  function parsePolygonPoints(str) {
    if (Array.isArray(str)) return str.map((p) => [num(p[0]), num(p[1])]);
    if (typeof str !== "string") return [];
    const nums = str.match(/-?\d*\.?\d+/g);
    if (!nums || nums.length < 4) return [];
    const out = [];
    for (let i = 0; i + 1 < nums.length; i += 2) out.push([num(nums[i]), num(nums[i + 1])]);
    return out;
  }

  // ---------- 1. parallax ----------
  function parallax(cfg, cam, origin = { x: 0, y: 0 }) {
    const depth = num(cfg && cfg.depth, 0.25); // 0 = locked, >0 = background drift, <0 = foreground pop
    const cx = num(cam && cam.baseX !== undefined ? cam.baseX : (cam && cam.x), 0);
    const cy = num(cam && cam.baseY !== undefined ? cam.baseY : (cam && cam.y), 0);
    const ox = num(origin && origin.x, cx);
    const oy = num(origin && origin.y, cy);
    const zx = num(cfg && cfg.zoomFactor, 0);
    const zoom = num(cam && cam.zoom, 1);
    const s = clamp(1 + (zoom - 1) * zx, 0.5, 2.0);
    return {
      dx: (cx - ox) * depth,
      dy: (cy - oy) * depth,
      scaleX: s,
      scaleY: s,
    };
  }

  // ---------- 2. orbit ----------
  function orbit(cfg, t) {
    const start = num(cfg && cfg.at, 0);
    const dur = cfg && cfg.duration !== undefined ? Math.max(0.01, num(cfg.duration)) : null;
    const active = dur === null ? t >= start : (t >= start && t <= start + dur);
    const elapsed = Math.max(0, dur === null ? (t - start) : Math.min(dur, t - start));
    const speed = num(cfg && cfg.speed, 1.2); // rad/s
    const dir = String(cfg && cfg.direction || "cw").toLowerCase() === "ccw" ? -1 : 1;
    const offset = (num(cfg && cfg.angleOffset, 0) * Math.PI) / 180;
    const a = offset + dir * speed * elapsed;
    const rx = num(cfg && cfg.radiusX !== undefined ? cfg.radiusX : (cfg && cfg.radius), 120);
    const ry = num(cfg && cfg.radiusY !== undefined ? cfg.radiusY : rx * 0.65, 78);
    const dx = Math.cos(a) * rx;
    const dy = Math.sin(a) * ry;
    const rz = cfg && cfg.alignTangent ? ((a * 180) / Math.PI + (dir > 0 ? 90 : -90)) : 0;
    return { dx, dy, rz, angleRad: a, active };
  }

  // ---------- 3. reveal ----------
  function reveal(cfg, t) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 0.9), (cfg && cfg.ease) || "outCubic");
    const u = pr.eased;
    const mode = String((cfg && cfg.mode) || "wipe_right").toLowerCase();
    let clipPath = "";
    if (mode === "wipe_left") clipPath = `inset(0 0 0 ${((1 - u) * 100).toFixed(2)}%)`;
    else if (mode === "wipe_top") clipPath = `inset(${((1 - u) * 100).toFixed(2)}% 0 0 0)`;
    else if (mode === "wipe_bottom") clipPath = `inset(0 0 ${((1 - u) * 100).toFixed(2)}% 0)`;
    else if (mode === "circle" || mode === "radial") {
      const cx = num(cfg && cfg.originX, 50);
      const cy = num(cfg && cfg.originY, 50);
      clipPath = `circle(${(u * 80).toFixed(2)}% at ${cx}% ${cy}%)`;
    } else {
      clipPath = `inset(0 ${((1 - u) * 100).toFixed(2)}% 0 0)`;
    }
    return {
      progress: u,
      clipPath,
      opacityMul: u <= 0.001 ? 0 : 1,
      done: pr.done,
    };
  }

  // ---------- 4. draw_on ----------
  function drawOn(cfg, t, totalLength = 600) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 1.2), (cfg && cfg.ease) || "outCubic");
    const len = Math.max(1, num(totalLength, 600));
    return {
      progress: pr.eased,
      strokeDasharray: `${len.toFixed(2)} ${len.toFixed(2)}`,
      strokeDashoffset: (len * (1 - pr.eased)).toFixed(2),
      opacity: pr.eased > 0.005 ? 1 : 0,
      done: pr.done,
    };
  }

  // ---------- 5. morph ----------
  function morph(cfg, t) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 1.0), (cfg && cfg.ease) || "inOutCubic");
    const u = pr.eased;
    const ptsA = parsePolygonPoints(cfg && cfg.fromPoints);
    const ptsB = parsePolygonPoints(cfg && cfg.toPoints);
    if (ptsA.length >= 3 && ptsA.length === ptsB.length) {
      const blended = ptsA.map((p, i) => [lerp(p[0], ptsB[i][0], u), lerp(p[1], ptsB[i][1], u)]);
      return {
        compatible: true,
        progress: u,
        points: blended,
        svgPoints: blended.map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(" "),
        fallbackCrossfade: false,
      };
    }
    // Graceful fallback for incompatible geometries
    return {
      compatible: false,
      progress: u,
      points: [],
      svgPoints: "",
      fallbackCrossfade: true,
      fromOpacity: 1 - u,
      toOpacity: u,
      scale: lerp(0.92, 1.0, u),
    };
  }

  // ---------- 6. split_merge ----------
  function splitMerge(cfg, t) {
    const count = Math.max(2, Math.min(24, Math.trunc(num(cfg && cfg.count, 4))));
    const mode = String((cfg && cfg.mode) || "split").toLowerCase() === "merge" ? "merge" : "split";
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 1.0), (cfg && cfg.ease) || "inOutCubic");
    const u = mode === "merge" ? (1 - pr.eased) : pr.eased;
    const spread = num(cfg && cfg.spread, 140);
    const dir = String((cfg && cfg.direction) || "horizontal").toLowerCase();
    const parts = [];
    for (let i = 0; i < count; i++) {
      const frac = count === 1 ? 0 : (i / (count - 1) - 0.5) * 2;
      let dx = 0, dy = 0;
      if (dir === "vertical") dy = frac * spread * u;
      else if (dir === "radial") {
        const a = (i / count) * Math.PI * 2;
        dx = Math.cos(a) * spread * u;
        dy = Math.sin(a) * spread * u;
      } else {
        dx = frac * spread * u;
      }
      parts.push({
        index: i,
        id: `${(cfg && cfg.id) || "sm"}_${i}`,
        dx,
        dy,
        scale: lerp(1.0, num(cfg && cfg.partScale, 0.72), u),
        opacity: mode === "merge" ? lerp(0.85, 1.0, pr.eased) : lerp(0.9, 1.0, pr.eased),
      });
    }
    return { mode, progress: pr.eased, parts };
  }

  // ---------- 7. flow ----------
  function flow(cfg, t) {
    const start = num(cfg && cfg.at, 0);
    if (t < start) return { active: false, particles: [] };
    const count = Math.max(1, Math.min(80, Math.trunc(num(cfg && cfg.count, 10))));
    const speed = num(cfg && cfg.speed, 0.32); // cycles per second
    const loop = cfg && cfg.loop !== false;
    const dur = cfg && cfg.duration !== undefined ? Math.max(0.05, num(cfg.duration)) : null;
    if (!loop && dur !== null && t > start + dur) return { active: false, particles: [] };
    const dir = String((cfg && cfg.direction) || "forward").toLowerCase() === "reverse" ? -1 : 1;
    const pts = (cfg && Array.isArray(cfg.points) && cfg.points.length >= 2) ? cfg.points : [[0, 0], [400, 0]];
    const elapsed = t - start;
    const particles = [];
    for (let i = 0; i < count; i++) {
      let u = (i / count) + elapsed * speed * dir;
      if (loop) u = ((u % 1) + 1) % 1;
      else if (u < 0 || u > 1) continue;
      const sample = samplePolyline(pts, u);
      const fade = Math.sin(u * Math.PI);
      particles.push({ index: i, u, x: sample.x, y: sample.y, angle: sample.angle, opacity: clamp(fade * 1.6, 0, 1) });
    }
    return { active: true, particles };
  }

  // ---------- 8. trails ----------
  function trails(posFn, cfg, t) {
    const count = Math.max(1, Math.min(20, Math.trunc(num(cfg && cfg.length, 6))));
    const step = Math.max(0.01, num(cfg && cfg.step, 0.045));
    const maxOp = clamp(num(cfg && cfg.opacity, 0.45), 0.02, 1);
    const fadePow = Math.max(0.4, num(cfg && cfg.fade, 1.4));
    const ghosts = [];
    for (let i = 1; i <= count; i++) {
      const gt = t - i * step;
      if (gt < num(cfg && cfg.minTime, 0)) continue;
      const pos = posFn(gt);
      if (!pos) continue;
      const k = 1 - i / (count + 1);
      ghosts.push({
        index: i,
        t: gt,
        x: num(pos.x, 0),
        y: num(pos.y, 0),
        scale: lerp(0.72, 0.98, k),
        opacity: maxOp * Math.pow(k, fadePow),
      });
    }
    return ghosts;
  }

  // ---------- 9. scatter ----------
  function scatter(cfg, t) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 1.1), (cfg && cfg.ease) || "outCubic");
    const reverse = Boolean(cfg && cfg.reverse);
    const u = reverse ? (1 - pr.eased) : pr.eased;
    const count = Math.max(1, Math.min(120, Math.trunc(num(cfg && cfg.count, 12))));
    const dist = num(cfg && cfg.distance, 240);
    const seed = (cfg && cfg.seed) || "scatter";
    const spreadRad = (num(cfg && cfg.spreadDeg, 360) * Math.PI) / 180;
    const baseRad = (num(cfg && cfg.directionDeg, 0) * Math.PI) / 180;
    const items = [];
    for (let i = 0; i < count; i++) {
      const r = (k) => rand(`${seed}:${i}:${k}`);
      const a = baseRad + (r("a") - 0.5) * spreadRad;
      const d = (0.35 + 0.65 * r("d")) * dist;
      const rot = (r("r") - 0.5) * 90;
      items.push({
        index: i,
        dx: Math.cos(a) * d * u,
        dy: Math.sin(a) * d * u,
        rz: rot * u,
        scale: lerp(1.0, 0.85 + r("s") * 0.3, u),
        opacity: lerp(1.0, clamp(num(cfg && cfg.endOpacity, 1.0), 0, 1), u),
      });
    }
    return { progress: u, items };
  }

  // ---------- 10. stack ----------
  function stack(cfg, t) {
    const count = Math.max(1, Math.min(64, Math.trunc(num(cfg && cfg.count, 5))));
    const mode = String((cfg && cfg.mode) || "vertical").toLowerCase(); // vertical | horizontal | grid
    const spacing = num(cfg && cfg.spacing, 64);
    const cols = Math.max(1, Math.trunc(num(cfg && cfg.cols, Math.ceil(Math.sqrt(count)))));
    const unstack = Boolean(cfg && cfg.unstack);
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 0.9), (cfg && cfg.ease) || "inOutCubic");
    const u = unstack ? (1 - pr.eased) : pr.eased;
    const slots = [];
    for (let i = 0; i < count; i++) {
      let tx = 0, ty = 0;
      if (mode === "horizontal") {
        tx = (i - (count - 1) / 2) * spacing;
      } else if (mode === "grid") {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const rows = Math.ceil(count / cols);
        tx = (c - (cols - 1) / 2) * spacing;
        ty = (r - (rows - 1) / 2) * spacing;
      } else {
        ty = (i - (count - 1) / 2) * spacing;
      }
      slots.push({ index: i, dx: tx * u, dy: ty * u, order: i });
    }
    return { mode, progress: u, slots };
  }

  // ---------- 11. magnet ----------
  function magnet(cfg, t, itemPos = { x: 0, y: 0 }) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 1.0), (cfg && cfg.ease) || "outQuart");
    const tx = num(cfg && cfg.targetX, 0);
    const ty = num(cfg && cfg.targetY, 0);
    const ix = num(itemPos && itemPos.x, 0);
    const iy = num(itemPos && itemPos.y, 0);
    const radius = Math.max(1, num(cfg && cfg.radius, 600));
    const strength = clamp(num(cfg && cfg.strength, 0.85), 0, 1);
    const dist = Math.hypot(tx - ix, ty - iy);
    if (dist > radius) return { dx: 0, dy: 0, pulled: false };
    const falloff = 1 - Math.pow(dist / radius, 2) * 0.35;
    const pull = pr.eased * strength * falloff;
    return {
      dx: (tx - ix) * pull,
      dy: (ty - iy) * pull,
      pulled: true,
      distance: dist,
    };
  }

  // ---------- 12. impact ----------
  function impact(cfg, t) {
    const start = num(cfg && cfg.at, 0);
    const dur = Math.max(0.1, num(cfg && cfg.duration, 0.55));
    const dt = t - start;
    if (dt < 0 || dt > dur) return emptyDelta();
    const intensity = clamp(num(cfg && cfg.intensity, 1.0), 0, 3);
    const env = Math.exp(-dt * 8.5) * intensity;
    const dx = Math.sin(dt * 62) * 10 * env;
    const dy = Math.cos(dt * 48) * 6 * env + num(cfg && cfg.recoilY, 12) * Math.exp(-dt * 12) * intensity;
    const squash = 0.12 * Math.exp(-dt * 14) * Math.cos(dt * 30) * intensity;
    return {
      dx,
      dy,
      scaleX: 1 + squash,
      scaleY: 1 - squash * 0.85,
      rz: Math.sin(dt * 44) * 2.2 * env,
      opacityMul: 1,
    };
  }

  // ---------- 13. bounce ----------
  function bounce(cfg, t) {
    const start = num(cfg && cfg.at, 0);
    const dur = Math.max(0.1, num(cfg && cfg.duration, 1.2));
    const dt = t - start;
    if (dt < 0) return emptyDelta();
    if (dt >= dur) return emptyDelta();
    const height = num(cfg && cfg.height, 90);
    const bounces = Math.max(1, Math.min(8, Math.trunc(num(cfg && cfg.count, 3))));
    const damping = clamp(num(cfg && cfg.damping, 0.55), 0.15, 0.92);
    const u = dt / dur;
    const phase = u * bounces;
    const idx = Math.floor(phase);
    const local = phase - idx;
    const amp = height * Math.pow(damping, idx);
    const arc = 4 * local * (1 - local);
    const y = -amp * arc;
    const sq = local < 0.08 && idx > 0 ? 0.08 * Math.pow(damping, idx) : 0;
    return { dx: 0, dy: y, scaleX: 1 + sq, scaleY: 1 - sq, rz: 0, opacityMul: 1 };
  }

  // ---------- 14. pulse ----------
  function pulse(cfg, t) {
    const start = num(cfg && cfg.at, 0);
    if (t < start) return emptyDelta();
    const freq = Math.max(0.1, num(cfg && cfg.frequency, 1.4)); // Hz
    const intensity = clamp(num(cfg && cfg.intensity, 0.10), 0, 0.5);
    const count = cfg && cfg.count !== undefined ? Math.max(1, Math.trunc(num(cfg.count))) : null;
    const dt = t - start;
    if (count !== null && dt > count / freq) return emptyDelta();
    const wave = 0.5 - 0.5 * Math.cos(dt * Math.PI * 2 * freq);
    const s = 1 + intensity * wave;
    return {
      dx: 0, dy: 0,
      scaleX: s, scaleY: s,
      opacityMul: clamp(1 - num(cfg && cfg.opacityDip, 0.18) * (1 - wave), 0.1, 1),
    };
  }

  // ---------- 15. ripple ----------
  function ripple(cfg, t) {
    const start = num(cfg && cfg.at, 0);
    const dur = Math.max(0.1, num(cfg && cfg.duration, 1.6));
    const count = Math.max(1, Math.min(8, Math.trunc(num(cfg && cfg.count, 3))));
    const stagger = num(cfg && cfg.stagger, 0.28);
    const maxR = Math.max(10, num(cfg && cfg.maxRadius, 220));
    const maxOp = clamp(num(cfg && cfg.opacity, 0.65), 0, 1);
    const waves = [];
    for (let i = 0; i < count; i++) {
      const dt = t - (start + i * stagger);
      if (dt < 0 || dt > dur) continue;
      const u = clamp(dt / dur, 0, 1);
      waves.push({
        index: i,
        radius: maxR * evalEasing("outCubic", u),
        opacity: maxOp * Math.pow(1 - u, 1.5),
        progress: u,
      });
    }
    return { x: num(cfg && cfg.x, 0), y: num(cfg && cfg.y, 0), waves };
  }

  // ---------- 16. counter ----------
  function counter(cfg, t) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 1.5), (cfg && cfg.ease) || "outCubic");
    const fromVal = num(cfg && cfg.from, 0);
    const toVal = num(cfg && cfg.to, 100);
    const val = lerp(fromVal, toVal, pr.eased);
    const formatted = formatValue(val, cfg || {});
    return { value: val, formatted, progress: pr.eased, done: pr.done };
  }

  // ---------- 17. rotate ----------
  function rotate(cfg, t) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 1.0), (cfg && cfg.ease) || "inOutCubic");
    const dir = String((cfg && cfg.direction) || "cw").toLowerCase() === "ccw" ? -1 : 1;
    const axis = String((cfg && cfg.axis) || "z").toLowerCase(); // z | x | y | flip_x | flip_y
    const angle = num(cfg && cfg.angle, axis.startsWith("flip") ? 180 : 90) * dir * pr.eased;
    const out = emptyDelta();
    if (cfg && cfg.origin) out.origin = String(cfg.origin);
    if (axis === "x" || axis === "flip_x") out.rx = angle;
    else if (axis === "y" || axis === "flip_y") out.ry = angle;
    else out.rz = angle;
    return out;
  }

  // Evaluate an item's composable kinetics list into ONE combined delta.
  function evaluateItemKinetics(item, t, cam, baseOrigin) {
    const list = item && Array.isArray(item.kinetics) ? item.kinetics : null;
    if (!list || !list.length) return null;
    const deltas = [];
    for (const k of list) {
      if (!k || typeof k.type !== "string") continue;
      switch (k.type) {
        case "parallax": deltas.push(parallax(k, cam, baseOrigin || { x: num(item.x), y: num(item.y) })); break;
        case "orbit": deltas.push(orbit(k, t)); break;
        case "reveal": deltas.push(reveal(k, t)); break;
        case "impact": deltas.push(impact(k, t)); break;
        case "bounce": deltas.push(bounce(k, t)); break;
        case "pulse": deltas.push(pulse(k, t)); break;
        case "rotate": deltas.push(rotate(k, t)); break;
        case "magnet": deltas.push(magnet(k, t, { x: num(item.x), y: num(item.y) })); break;
        case "counter": {
          const c = counter(k, t);
          deltas.push({ textOverride: c.formatted });
          break;
        }
        case "redaction_peel": deltas.push(redactionPeel(k, t)); break;
        case "subject_z_pop": deltas.push(subjectZPop(k, t)); break;
        case "paper_boil": deltas.push(paperBoil(k, t)); break;
        case "audio_reactive": deltas.push(audioReactive(k, t)); break;
        case "freeze_parallax_zoom": deltas.push(freezeParallaxZoom(k, t)); break;
        default: break;
      }
    }
    return deltas.length ? composeDeltas(deltas) : null;
  }

  // ---------- Batch 3: Documentary & Camera Subsystems ----------
  function redactionPeel(cfg, t) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 0.8), (cfg && cfg.ease) || "inOutCubic");
    const mode = String((cfg && cfg.mode) || "reveal").toLowerCase();
    const u = mode === "hide" ? pr.eased : (1 - pr.eased);
    return {
      progress: pr.eased,
      clipPath: `inset(0 ${(u * 100).toFixed(2)}% 0 0)`,
      opacityMul: mode === "hide" ? 1 : (pr.eased > 0.01 ? 1 : 0),
    };
  }

  function subjectZPop(cfg, t) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 1.1), (cfg && cfg.ease) || "outCubic");
    const zScale = 1 + num(cfg && cfg.lift, 0.14) * pr.eased;
    return {
      dx: 0,
      dy: -num(cfg && cfg.liftY, 18) * pr.eased,
      scaleX: zScale,
      scaleY: zScale,
      rx: -num(cfg && cfg.tilt, 3) * pr.eased,
      opacityMul: 1,
    };
  }

  function redStringTether(cfg, t) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 0.7), (cfg && cfg.ease) || "outQuart");
    const ax = num(cfg && cfg.ax, 0), ay = num(cfg && cfg.ay, 0);
    const bx = num(cfg && cfg.bx, 200), by = num(cfg && cfg.by, 0);
    const curX = lerp(ax, bx, pr.eased);
    const curY = lerp(ay, by, pr.eased);
    const dt = t - (num(cfg && cfg.at, 0) + num(cfg && cfg.duration, 0.7));
    const vib = dt > 0 && dt < 0.6 ? Math.sin(dt * 42) * Math.exp(-dt * 8) * num(cfg && cfg.tension, 10) : 0;
    return { ax, ay, bx: curX, by: curY, sag: vib, progress: pr.eased };
  }

  function magnifyingLoupe(cfg, t) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 2.0), (cfg && cfg.ease) || "inOutSine");
    return {
      x: lerp(num(cfg && cfg.fromX, 0), num(cfg && cfg.toX, 200), pr.eased),
      y: lerp(num(cfg && cfg.fromY, 0), num(cfg && cfg.toY, 0), pr.eased),
      radius: num(cfg && cfg.radius, 95),
      zoom: num(cfg && cfg.zoom, 1.85),
      active: pr.active || pr.done,
    };
  }

  function paperBoil(cfg, t) {
    const fps = Math.max(1, num(cfg && cfg.fps, 12));
    const step = Math.floor(t * fps);
    const seed = (cfg && cfg.seed) || "boil";
    const amp = num(cfg && cfg.amplitude, 1.6);
    const rot = num(cfg && cfg.rotateAmp, 0.35);
    return {
      dx: (rand(`${seed}:${step}:x`) - 0.5) * 2 * amp,
      dy: (rand(`${seed}:${step}:y`) - 0.5) * 2 * amp,
      rz: (rand(`${seed}:${step}:r`) - 0.5) * 2 * rot,
    };
  }

  function splitTearVs(cfg, t) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 0.9), (cfg && cfg.ease) || "outQuart");
    const gap = num(cfg && cfg.gap, 140) * pr.eased;
    return {
      progress: pr.eased,
      left: { dx: -gap, rz: -num(cfg && cfg.tilt, 3.5) * pr.eased },
      right: { dx: gap, rz: num(cfg && cfg.tilt, 3.5) * pr.eased },
    };
  }

  function audioReactive(cfg, t) {
    const env = Array.isArray(cfg && cfg.envelope) ? cfg.envelope : [];
    if (!env.length) return emptyDelta();
    const rate = Math.max(1, num(cfg && cfg.sampleRate, 30));
    const idx = clamp(Math.floor(t * rate), 0, env.length - 1);
    const level = clamp(num(env[idx], 0), 0, 1);
    const gain = num(cfg && cfg.gain, 0.05);
    return {
      scaleX: 1 + level * gain,
      scaleY: 1 + level * gain,
      opacityMul: clamp(1 - (1 - level) * num(cfg && cfg.opacityDip, 0), 0.2, 1),
    };
  }

  function matchCutDive(cfg, t) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 1.1), (cfg && cfg.ease) || "inOutCubic");
    const phase = pr.eased < 0.5 ? (pr.eased * 2) : (2 - pr.eased * 2);
    return { progress: pr.eased, zoom: 1 + phase * num(cfg && cfg.maxZoom, 2.2), crossfade: pr.eased };
  }

  function letterboxBars(cfg, t) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 0.65), (cfg && cfg.ease) || "inOutCubic");
    const mode = String((cfg && cfg.mode) || "in").toLowerCase();
    const amount = mode === "out" ? (1 - pr.eased) : pr.eased;
    return { progress: amount, barHeightPct: amount * num(cfg && cfg.barHeightPct, 12) };
  }

  function freezeParallaxZoom(cfg, t) {
    const pr = progress(t, num(cfg && cfg.at, 0), num(cfg && cfg.duration, 4.0), (cfg && cfg.ease) || "inOutSine");
    const s = lerp(1.0, num(cfg && cfg.endZoom, 1.12), pr.eased);
    return { scaleX: s, scaleY: s, dx: lerp(0, num(cfg && cfg.panX, -24), pr.eased), dy: 0 };
  }

  const SUBSYSTEM_NAMES = [
    "parallax", "orbit", "reveal", "draw_on", "morph", "split_merge",
    "flow", "trails", "scatter", "stack", "magnet", "impact",
    "bounce", "pulse", "ripple", "counter", "rotate",
    "redaction_peel", "subject_z_pop", "red_string_tether", "magnifying_loupe",
    "paper_boil", "split_tear_vs", "audio_reactive",
    "match_cut_dive", "letterbox_bars", "freeze_parallax_zoom",
  ];

  const api = {
    SUBSYSTEM_NAMES,
    // shared primitives
    evalEasing,
    progress,
    emptyDelta,
    composeDeltas,
    samplePolyline,
    formatValue,
    parsePolygonPoints,
    // 17 core kinetic subsystems
    parallax,
    orbit,
    reveal,
    drawOn,
    morph,
    splitMerge,
    flow,
    trails,
    scatter,
    stack,
    magnet,
    impact,
    bounce,
    pulse,
    ripple,
    counter,
    rotate,
    // Batch 3 documentary & camera subsystems
    redactionPeel,
    subjectZPop,
    redStringTether,
    magnifyingLoupe,
    paperBoil,
    splitTearVs,
    audioReactive,
    matchCutDive,
    letterboxBars,
    freezeParallaxZoom,
    // item composer
    evaluateItemKinetics,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TabletopKinetics = api;
})(typeof window !== "undefined" ? window : globalThis);
