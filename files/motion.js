// TabletopX motion module. Pure functions of time: no clock, no stored state.
(function (root) {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const outCubic = (p) => 1 - Math.pow(1 - p, 3);
  const inOutCubic = (p) => p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

  // Seeded 0..1 value, so every coin or card differs but renders the same each time.
  function rand(seed) {
    let h = 2166136261;
    for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }

  const PRESETS = {
    throw: { duration: 0.38, from: [220, -620], height: 260, spin: 14, flex: 28 },
    place: { duration: 0.30, from: [40, -90],   height: 180, spin: 5,  flex: 10 },
    slide: { duration: 0.45, from: [-500, 0],   height: 6,   spin: 4,  flex: 0 },
    coin:  { duration: 0.55, from: [120, -520], height: 220, spin: 40, flex: 0, turns: 2 },
  };

  const spec = (item) => Object.assign({}, PRESETS[(item.enter && item.enter.style) || 'throw'], item.enter);
  const landTime = (item) => item.enter_at + spec(item).duration;

  // Returns where the paper is, and separately where its shadow is on the table.
  function pose(item, t) {
    const s = spec(item);
    const style = s.style || 'throw';
    const p = clamp((t - item.enter_at) / s.duration);
    const e = outCubic(p);
    const rest = item.rest_rotate || 0;
    const gx = item.x + s.from[0] * (1 - e);   // ground point under the paper
    const gy = item.y + s.from[1] * (1 - e);
    let h = s.height * (1 - p) * (1 - p);      // lift above the table
    let rx = 18 * (1 - e), ry = -10 * (1 - e);
    if (style === 'coin') {
      h += s.height * 4 * p * (1 - p);         // upward arc
      rx = 360 * s.turns * (1 - e);            // flips, ends face up
      ry = 0;
    }
    if (style === 'slide') { rx = 0; ry = 0; }
    const lift = clamp(h / 260);
    const visible = t >= item.enter_at;
    return {
      visible, landed: p >= 1,
      item: {
        x: gx, y: gy - h * 0.6,
        scale: 1 + 0.35 * lift,
        rx, ry, rz: rest + s.spin * (1 - e),
        bend: s.flex * Math.sin(Math.PI * p),  // paper curls in the air, flat on landing
      },
      shadow: {
        x: gx + 3 + h * 0.35, y: gy + 5 + h * 0.2,
        blur: 6 + h * 0.12,
        opacity: visible ? lerp(0.6, 0.2, lift) : 0,
        scale: 1 + 0.1 * lift,
        rz: rest + s.spin * (1 - e),
      },
    };
  }

  // A handful of coins, each with its own start, delay and resting spot.
  function coinPile(pile) {
    return Array.from({ length: pile.count }, (_, i) => {
      const r = (k) => rand(`${pile.id}:${i}:${k}`);
      const a = r('a') * Math.PI * 2, d = Math.sqrt(r('d')) * pile.radius;
      return {
        id: `${pile.id}_${i}`,
        x: pile.x + Math.cos(a) * d, y: pile.y + Math.sin(a) * d * 0.6,
        rest_rotate: r('r') * 40 - 20,
        enter_at: pile.enter_at + i * (pile.stagger ?? 0.06),
        enter: { style: 'coin', from: [60 + r('fx') * 160, -420 - r('fy') * 200] },
      };
    });
  }

  // Eased move after landing: moves = [{ at, duration, x, y, rz }]
  function applyMoves(item, t) {
    let cur = { x: item.x, y: item.y, rz: item.rest_rotate || 0 };
    for (const m of item.moves || []) {
      const u = inOutCubic(clamp((t - m.at) / m.duration));
      cur = { x: lerp(cur.x, m.x ?? cur.x, u), y: lerp(cur.y, m.y ?? cur.y, u), rz: lerp(cur.rz, m.rz ?? cur.rz, u) };
    }
    return cur;
  }

  // Riding a stadium-shaped loop. belt = { x, y, straight, radius, speed }
  function ride(belt, t, offset = 0) {
    const L = belt.straight, R = belt.radius, arc = Math.PI * R, total = 2 * L + 2 * arc;
    const d = (((offset + belt.speed * t) % total) + total) % total;
    if (d < L) return { x: belt.x - L / 2 + d, y: belt.y + R, rz: 0 };
    if (d < L + arc) { const a = (d - L) / R; return { x: belt.x + L / 2 + R * Math.sin(a), y: belt.y + R * Math.cos(a), rz: -a * 180 / Math.PI }; }
    if (d < 2 * L + arc) return { x: belt.x + L / 2 - (d - L - arc), y: belt.y - R, rz: -180 };
    const a = (d - 2 * L - arc) / R;
    return { x: belt.x - L / 2 - R * Math.sin(a), y: belt.y - R * Math.cos(a), rz: -180 - a * 180 / Math.PI };
  }

  // Bends a card made of n vertical strips. Each strip shows its slice of the card.
  function strips(bend, width, n = 10) {
    return Array.from({ length: n }, (_, i) => {
      const u = 2 * (i + 0.5) / n - 1;
      return { z: bend * u * u, rotateY: -Math.atan(4 * bend * u / width) * 180 / Math.PI };
    });
  }

  const api = { PRESETS, rand, landTime, pose, coinPile, applyMoves, ride, strips };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TabletopMotion = api;
})(typeof window !== 'undefined' ? window : globalThis);
