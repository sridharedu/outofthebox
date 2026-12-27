// TabletopX motion & chapter-normalization module.
// Pure functions of virtual time: no clock, no stored state, fully deterministic.
(function (root) {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const num = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
  const outCubic = (p) => 1 - Math.pow(1 - clamp(p), 3);
  const outQuart = (p) => 1 - Math.pow(1 - clamp(p), 4);
  const outQuint = (p) => 1 - Math.pow(1 - clamp(p), 5);
  const outExpo = (p) => {
    const c = clamp(p);
    return c >= 1 ? 1 : 1 - Math.pow(2, -10 * c);
  };
  const inOutSine = (p) => -(Math.cos(Math.PI * clamp(p)) - 1) / 2;
  const inOutCubic = (p) => {
    const c = clamp(p);
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  };
  const inOutExpo = (p) => {
    const c = clamp(p);
    if (c === 0 || c === 1) return c;
    return c < 0.5 ? Math.pow(2, 20 * c - 10) / 2 : (2 - Math.pow(2, -20 * c + 10)) / 2;
  };
  const outBack = (p, s = 1.15) => {
    const c = clamp(p) - 1;
    return 1 + (s + 1) * c * c * c + s * c * c;
  };
  // Asymmetric variable-velocity paper flow: gentle start -> silky float -> long feather brake.
  const paperFlow = (p) => {
    const c = clamp(p);
    const s = c * c * (3 - 2 * c);
    return 1 - Math.pow(1 - s, 1.85);
  };
  // Newton's law of cooling decay: 1 at d=0, drops faster when high, lingers slowly to 0 at d=1.
  const coolDecay = (d, k = 4.2) => {
    const c = clamp(d);
    const ek = Math.exp(-k);
    return (Math.exp(-k * c) - ek) / (1 - ek);
  };
  // Soft launch blended into exponential asymptotic approach onto the table.
  const coolApproach = (u, k = 3.8) => {
    const c = clamp(u);
    const s = c < 0.18 ? (c / 0.18) * (c / 0.18) * 0.18 : c;
    return 1 - coolDecay(s, k);
  };
  const EASINGS = {
    linear: (p) => clamp(p),
    inOutSine,
    paperFlow,
    coolApproach,
    outCubic,
    outQuart,
    outQuint,
    outExpo,
    inOutCubic,
    inOutExpo,
    outBack,
    whip_pan: inOutExpo,
    whip_tilt: inOutExpo,
    slow_creep_in: inOutSine,
    slow_drift_out: inOutSine,
    dolly_reveal: outCubic,
    punch_in: outExpo,
    snap_zoom_out: outExpo,
    tabletop_glide: inOutCubic,
    curved_arc_pan: inOutCubic,
    dutch_tilt_in: outQuart,
    dutch_cant_hold: inOutSine,
    rack_focus_glide: outQuart,
    orbital_drift: inOutSine,
    handheld_breathe: inOutSine,
  };

  // Seeded 0..1 PRNG (FNV-1a + Murmur finalizer)
  function rand(seed) {
    let h = 2166136261;
    for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h ^= h >>> 15;
    h = Math.imul(h, 2246822507);
    h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }

  const PRESETS = {
    throw:     { duration: 1.55, from: [180, -340],  height: 220, spin: 8,  flex: 10 },
    slam:      { duration: 1.05, from: [0, -340],    height: 240, spin: 3,  flex: 6  },
    place:     { duration: 2.00, from: [36, -120],   height: 140, spin: 3,  flex: 4  },
    slide:     { duration: 1.85, from: [-380, 0],    height: 6,   spin: 2,  flex: 0  },
    coin:      { duration: 1.35, from: [120, -420],  height: 220, spin: 28, flex: 0, turns: 2 },
    pop:       { duration: 1.20, from: [0, -30],     height: 55,  spin: 3,  flex: 0  },
    // Unified TabletopX 5 signature entry styles + 35% slower overhead glide & 40% subtle shadow
    air_glide: { duration: 5.10, height: 320, spin: 3.5, flex: 0 },
    z_drop:    { duration: 5.30, height: 340, spin: 3.5, flex: 3 },
    slow_drop: { duration: 5.80, height: 360, spin: 3.8, flex: 3 },
    slide_in:  { duration: 1.95, from: [-420, 12],   height: 12,  spin: 2.5, flex: 2 },
    tape_down: { duration: 1.80, from: [45, -140],   height: 130, spin: 5,   flex: 6 },
    stamp:     { duration: 1.10, from: [0, -110],    height: 200, spin: 6,   flex: 0 },
    unroll:    { duration: 1.75, from: [0, -36],     height: 36,  spin: 1.5, flex: 0 },
    ex1_tag_drop: { duration: 0.68, from: [36, -300], height: 220, spin: 12, flex: 0 },
    feather_camera_drop: { duration: 3.60, height: 380, spin: 12, flex: 52, fromCorner: 'top_right' },
    feather_drop:        { duration: 3.60, height: 380, spin: 12, flex: 52, fromCorner: 'top_right' },
  };

  const spec = (item) => {
    const style = (item.enter && item.enter.style) || 'z_drop';
    return Object.assign({}, PRESETS[style] || PRESETS.z_drop, item.enter);
  };

  const hashSeed = (str) => {
    let h = 2166136261 >>> 0;
    const s = String(str || 'item');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
  };

  const entryDuration = (item, s) => {
    const style = s.style || 'z_drop';
    const base = Math.max(0.001, num(s.duration, 0.42));
    const hasExplicit = item.enter && item.enter.duration !== undefined;
    if (!hasExplicit && (style === 'air_glide' || style === 'z_drop' || style === 'slow_drop')) {
      const seed = hashSeed(item.id);
      const speedVar = 0.95 + ((seed >>> 4) % 11) * 0.01; // 0.95..1.05x
      return base * speedVar;
    }
    return base;
  };

  const landTime = (item) => {
    const s = spec(item);
    return num(item.enter_at, 0) + entryDuration(item, s);
  };

  // Maps scene wind direction (degrees, 0=from right, 90=from top, 180=from left, 270=from bottom)
  // to the pinned opposite corner and CSS right-hand-rule rotateX/Y lift signs.
  function cornerAnchor(windAngle) {
    const a = (((num(windAngle, 20)) % 360) + 360) % 360;
    if (a < 90)  return { origin: '0% 100%',   sx: 1,  sy: -1 }; // pin bottom-left, lift top-right
    if (a < 180) return { origin: '100% 100%', sx: 1,  sy: 1  }; // pin bottom-right, lift top-left
    if (a < 270) return { origin: '100% 0%',   sx: -1, sy: 1  }; // pin top-right, lift bottom-left
    return              { origin: '0% 0%',     sx: -1, sy: -1 }; // pin top-left, lift bottom-right
  }

  // Returns item pose, shadow pose, anchored cornerLift, and coin flip thickness metadata.
  function pose(item, t, cam) {
    const s = spec(item);
    const style = s.style || 'z_drop';
    const enterAt = num(item.enter_at, 0);
    const duration = entryDuration(item, s);
    const p = clamp((t - enterAt) / duration);
    const e = style === 'pop'
      ? outBack(p, 0.85)
      : (style === 'throw' ? paperFlow(p) : (style === 'coin' ? outCubic(p) : coolApproach(p, 3.6)));
    const rest = num(item.rest_rotate, 0);
    const fromX = Array.isArray(s.from) ? num(s.from[0], 0) : 0;
    const fromY = Array.isArray(s.from) ? num(s.from[1], 0) : 0;
    const baseX = num(item.x, 0);
    const baseY = num(item.y, 0);
    let gx = baseX + fromX * (1 - e);
    let gy = baseY + fromY * (1 - e);
    const height = num(s.height, 0);
    let h = height * (1 - e) * (1 - e);
    let rx = 12 * (1 - e);
    let ry = -6 * (1 - e);
    let rz = rest + num(s.spin, 0) * (1 - e);
    let scale = 1 + 0.28 * clamp(h / 260);
    let bend = num(s.flex, 0) * Math.sin(Math.PI * p);
    let edgeDepth = 0;
    let customShadow = null;
    let cornerLift = null;
    let itemAlpha = outCubic(clamp(p / 0.16));
    let itemBlur = 0;

    if (style === 'coin') {
      h += height * 4 * p * (1 - p);
      rx = 360 * num(s.turns, 2) * (1 - outCubic(p));
      ry = Math.sin(p * Math.PI * 2.5) * 18 * (1 - p);
      rz = rest + 180 * (1 - outCubic(p));
      const rad = (rx * Math.PI) / 180;
      edgeDepth = Math.abs(Math.sin(rad));
    } else if (style === 'slide' || style === 'slide_in') {
      rx = 0;
      ry = style === 'slide_in' ? -4 * (1 - e) : 0;
      scale = lerp(0.97, 1.0, e);
    } else if (style === 'pop') {
      rx = 0;
      ry = 0;
      scale = lerp(0.78, 1.0, e);
    } else if (style === 'slam' || style === 'stamp') {
      const impact = p >= 1 ? 0 : Math.pow(1 - e, 1.75);
      h = height * impact;
      rx = (style === 'stamp' ? 10 : 16) * impact;
      ry = 0;
      scale = style === 'stamp'
        ? lerp(1.38, 1.0, e) + (p > 0.72 && p < 1 ? Math.sin(((p - 0.72) / 0.28) * Math.PI) * -0.025 : 0)
        : 1 + 0.30 * clamp(h / 240);
    } else if (style === 'air_glide' || style === 'z_drop' || style === 'slow_drop') {
      // Overhead zoom-camera drop (~90% of 11 OF 19 speed) -> pixel-locked landing -> anchored single-corner lift.
      const seed = hashSeed(item.id);
      const baseWind = s.windAngle !== undefined ? num(s.windAngle) : num(item._chapterWindAngle, 20);
      const turb = (seed % 15) - 7;
      const windRad = ((baseWind + turb) * Math.PI) / 180;
      const wCos = Math.cos(windRad);
      const swaySign = ((seed >>> 8) & 1) === 0 ? 1 : -1;
      const isRigid = style === 'air_glide';
      const isHeadlineCard = Boolean(item.headline && item.style === 'torn_clipping');
      const allowFlex = !isRigid && !isHeadlineCard ? Math.min(3, num(s.flex, 3)) : 0;

      // Always descend from the TOP zoomed overhead camera plane (NEVER from bottom or far side).
      const hasExplicitFrom = Array.isArray(item.enter && item.enter.from);
      const startScale = num(item.width, 480) >= 760 ? 1.44 : 1.58;
      const effFromX = hasExplicitFrom ? num(item.enter.from[0]) : wCos * 85;
      const effFromY = hasExplicitFrom ? num(item.enter.from[1]) : -240;

      const explicitSettle = typeof s.settle === 'string' ? s.settle : '';
      const tier = ['quiet', 'subtle', 'none'].includes(explicitSettle) ? explicitSettle : 'subtle';
      const approachEnd = tier === 'none' ? 1.0 : 0.44;

      if (p < approachEnd) {
        const u = p / approachEnd;
        const eu = coolApproach(u, 3.8);
        itemAlpha = outCubic(clamp(p / 0.11));
        const swayX = (isRigid || allowFlex === 0) ? 0 : Math.sin(u * Math.PI) * (1 - u) * 3.0 * swaySign;
        gx = baseX + effFromX * (1 - eu) + swayX;
        gy = baseY + effFromY * (1 - eu);
        h = height * Math.pow(1 - eu, 1.30);
        rx = (isRigid ? 9.5 : 11.0) * (1 - eu);
        ry = -4.5 * swaySign * (1 - eu);
        rz = rest + Math.min(4.5, num(s.spin, 4.0)) * (1 - eu) * swaySign;
        scale = lerp(startScale, 1.0, eu);
        bend = allowFlex * Math.sin(Math.PI * u) * (1 - u * 0.45);
        // Detached visible shadow converging smoothly to subtle 40% resting intensity.
        const shOffX = lerp(58, 4, eu);
        const shOffY = lerp(78, 6, eu);
        const shBlur = lerp(22.0, 4.2, eu);
        const shOp = lerp(0.16, 0.27, eu) * itemAlpha;
        customShadow = {
          x: gx + shOffX + ry * 0.55,
          y: gy + shOffY + Math.abs(Math.sin((rx * Math.PI) / 180)) * 18,
          blur: shBlur,
          opacity: t >= enterAt ? shOp : 0,
          scale: lerp(0.96, 1.0, eu),
          rx: rx * 0.90,
          ry: ry * 0.90,
          rz,
        };
      } else {
        // Strictly pixel-locked outer card (ZERO dx/dy/rz/scale whole-object drift).
        gx = baseX;
        gy = baseY;
        h = 0;
        rx = 0;
        ry = 0;
        rz = rest;
        scale = 1.0;
        bend = 0;
        itemAlpha = 1.0;

        if (tier !== 'none' && p < 1.0) {
          const anchor = cornerAnchor(baseWind);
          const u = clamp((p - approachEnd) / (1.0 - approachEnd));
          // Brief gentle rise (0->0.22), then Newton-cooling asymptotic settle tail (0.22->1.0).
          const lift = u < 0.22 ? outCubic(u / 0.22) : coolDecay((u - 0.22) / 0.78, 4.2);
          const maxDeg = tier === 'subtle' ? 0.48 : 0.30;
          const shGrow = tier === 'subtle' ? 0.004 : 0.0025;
          const blurGrow = tier === 'subtle' ? 0.45 : 0.30;
          cornerLift = {
            origin: anchor.origin,
            rx: anchor.sx * maxDeg * lift,
            ry: anchor.sy * maxDeg * lift,
            shScale: 1 + shGrow * lift,
            shBlur: 4.2 + blurGrow * lift,
            shOp: 0.27 - 0.008 * lift,
          };
        }
        customShadow = {
          x: baseX + 4,
          y: baseY + 6,
          blur: cornerLift ? cornerLift.shBlur : 4.2,
          opacity: t >= enterAt ? (cornerLift ? cornerLift.shOp : 0.27) : 0,
          scale: 1.0,
          rx: 0,
          ry: 0,
          rz: rest,
        };
      }
    } else if (style === 'tape_down') {
      h = height * Math.pow(1 - e, 1.45);
      rx = 11 * (1 - e);
      ry = 5 * (1 - e);
      scale = lerp(1.10, 1.0, e);
    } else if (style === 'unroll') {
      const endCurl = clamp(num(item.enter && item.enter.endCurl, 0), 0, 1);
      rx = 32 * (1 - e);
      ry = 0;
      h = height * (1 - e);
      scale = lerp(0.93, 1.0, e);
      if (endCurl > 0 && p > 0.6) {
        const u = clamp((p - 0.6) / 0.4);
        const curlLift = Math.sin(u * Math.PI) * endCurl;
        cornerLift = {
          origin: '0% 100%',
          rx: curlLift * 14,
          ry: -curlLift * 6,
          shScale: 1 + curlLift * 0.04,
          shBlur: 4.2 + curlLift * 6,
          shOp: 0.27 - curlLift * 0.08,
        };
      }
    } else if (style === 'map_unfold') {
      const foldPhase = clamp(p * 1.15);
      ry = -58 * (1 - outCubic(foldPhase));
      rx = 22 * (1 - outCubic(clamp(p * 1.4)));
      h = height * (1 - e) * 0.65;
      scale = lerp(0.62, 1.0, outCubic(foldPhase));
      bend = 18 * (1 - outCubic(foldPhase));
    } else if (style === 'popup_hinge') {
      rx = 90 * (1 - outBack(p, 1.12));
      ry = 0;
      h = 0;
      scale = lerp(0.92, 1.0, e);
      cornerLift = p < 1 ? { origin: '50% 100%', rx: 0, ry: 0, shScale: 1, shBlur: 4.2 + 8 * (1 - e), shOp: 0.27 * e } : null;
    } else if (style === 'tear_extract') {
      h = height * 0.9 * (1 - e);
      rx = -14 * (1 - e);
      ry = 8 * (1 - e);
      rz = lerp(rest - 6, rest, outCubic(p));
      scale = lerp(1.22, 1.0, outCubic(p));
      bend = 12 * (1 - e);
    } else if (style === 'paper_riffle') {
      const snap = p < 0.72 ? (p / 0.72) : 1;
      const flicker = p < 0.72 ? Math.sin(p * 42) * 14 * (1 - snap) : 0;
      rx = flicker;
      ry = (1 - snap) * -18;
      h = 40 * (1 - snap);
      scale = lerp(0.95, 1.0, outCubic(p));
      itemAlpha = p < 0.08 ? p / 0.08 : 1;
    } else if (style === 'pin_anchor') {
      h = 120 * Math.pow(1 - e, 2.2);
      rx = 0;
      ry = 0;
      scale = p < 0.8 ? lerp(1.08, 1.0, e) : 1 + Math.sin((p - 0.8) * Math.PI * 5) * 0.015 * (1 - p);
    } else if (style === 'ex1_tag_drop') {
      // Measured frame-by-frame from ex1.mp4 (t=6.30s->6.97s, 1218x666 @ 30fps):
      // Instant 100% opacity, top-edge drop (~0.33s), sharp contact-shadow spike at touchdown,
      // tiny 6px damped cushion settle, then rock-solid flat rest.
      const seed = hashSeed(item.id);
      const swaySign = ((seed >>> 8) & 1) === 0 ? 1 : -1;
      const startScale = num(s.startScale, 1.48);
      const fromX = Array.isArray(s.from) ? num(s.from[0]) : 36 * swaySign;
      const fromY = Array.isArray(s.from) ? num(s.from[1]) : -300;
      const tiltZ = num(s.spin, 12) * swaySign;
      itemAlpha = 1.0;

      if (p < 0.48) {
        // Free-fall + air drag (0.00 -> 0.33s): fast peak velocity, decelerating near surface
        const u = p / 0.48;
        const eu = 1 - Math.pow(1 - u, 2.35);
        gx = baseX + fromX * (1 - eu);
        gy = baseY + fromY * (1 - eu) + Math.pow(u, 3.0) * 8;
        h = height * Math.pow(1 - eu, 1.25);
        rx = 11 * (1 - eu);
        ry = -5 * swaySign * (1 - eu);
        rz = rest + tiltZ * (1 - eu);
        scale = lerp(startScale, 1.0, eu);
        customShadow = {
          x: gx + lerp(44, 4, eu),
          y: gy + lerp(64, 6, eu),
          blur: lerp(24.0, 4.5, eu),
          opacity: t >= enterAt ? lerp(0.14, 0.36, Math.pow(u, 2.6)) : 0,
          scale: lerp(0.95, 1.0, eu),
          rx: rx * 0.9,
          ry: ry * 0.9,
          rz,
        };
      } else {
        // Touchdown cushion + tiny damped rebound (~6px) -> crisp grounded rest
        const u = (p - 0.48) / 0.52;
        const rebound = -8.0 * Math.exp(-u * 6.5) * Math.sin(u * Math.PI * 1.45);
        gx = baseX;
        gy = baseY + rebound;
        h = Math.max(0, -rebound * 0.5);
        rx = rebound * -0.18;
        ry = 0;
        rz = rest;
        scale = 1.0 + Math.exp(-u * 7.5) * 0.012 * Math.sin(u * Math.PI);
        customShadow = {
          x: baseX + 4,
          y: baseY + 6 + Math.max(0, rebound * -0.35),
          blur: 4.2 + Math.exp(-u * 6.0) * 2.5,
          opacity: t >= enterAt ? lerp(0.36, 0.27, Math.min(1, u * 2.0)) : 0,
          scale: 1.0,
          rx: 0,
          ry: 0,
          rz: rest,
        };
      }
    } else if (style === 'feather_camera_drop' || style === 'feather_drop') {
      // Single continuous C-infinity altitude curve z(p): ZERO piecewise kinks, ZERO abrupt sitting!
      // Both position, scale (logarithmic focal retreat), blur, 3D tilt, and shadow derive from z(p).
      const w0 = num(item.width, 480);
      const h0 = num(item.height, 280);
      const halfH = h0 * 0.5;
      const camX = cam ? num(cam.x, 960) : 960;
      const camY = cam ? num(cam.y, 540) : 540;
      const camZ = cam ? Math.max(0.25, num(cam.zoom, 1.0)) : 1.0;
      const viewW = 1920 / camZ;
      const viewH = 1080 / camZ;
      const lensCover = Boolean(s.lensCover);
      const autoLensScale = clamp(Math.min(4.8, Math.max(2.9, Math.max(viewW / Math.max(140, w0), viewH / Math.max(140, h0)) * 0.88)), 2.9, 4.8);
      // For lensCover: cover 100%+ of the active viewport from dead-center (camX, camY), hiding the whole desk!
      const coverScale = Math.max(viewW / Math.max(120, w0), viewH / Math.max(120, h0)) * 1.48;
      const startScale = s.startScale !== undefined
        ? num(s.startScale, lensCover ? coverScale : autoLensScale)
        : (lensCover ? coverScale : autoLensScale);
      // Bottom edge begins just above (or top edge just below for bottom_* corners) the active viewport border
      const corner = String(s.fromCorner || 'top_right').toLowerCase();
      const isBottom = corner === 'bottom_left' || corner === 'bottom_right';
      const dirSign = (corner === 'top_left' || corner === 'bottom_left') ? -1 : (corner === 'top' ? 0 : 1);
      const sOff = dirSign === 0 ? 1 : dirSign;
      const autoOffY = isBottom
        ? (camY + viewH * 0.5) - baseY + halfH * startScale + 24
        : (camY - viewH * 0.5) - baseY - halfH * startScale - 24;
      const effFromX = Array.isArray(item.enter && item.enter.from)
        ? num(item.enter.from[0])
        : (lensCover ? (camX - baseX) : (camX - baseX) * 0.65 + dirSign * (viewW * 0.08));
      const effFromY = Array.isArray(item.enter && item.enter.from)
        ? num(item.enter.from[1])
        : (lensCover ? (camY - baseY) : autoOffY);
      const tiltZ = num(s.spin, 12) * (dirSign === 0 ? 1 : dirSign);
      itemAlpha = lensCover ? clamp(p / 0.12) : 1.0;

      const approachEnd = num(s.approachEnd, lensCover ? 0.64 : 0.52);
      const lensPow = num(s.lensHang, lensCover ? 0.85 : 1.35);
      const maxBlur = num(s.maxBlur, lensCover ? 16.0 : 6.5);
      if (p < approachEnd) {
        // Phase 1: Single continuous C-infinity cosine-power altitude curve z(u)
        const u = p / approachEnd;
        const z = Math.pow(0.5 * (1 + Math.cos(Math.PI * u)), lensPow);
        const sway = Math.sin(u * Math.PI) * z * 24 * sOff;

        gx = baseX + effFromX * z + sway;
        gy = baseY + effFromY * z;
        h = 0;
        rx = (isBottom ? -20 : 20) * z;
        ry = -10 * sOff * z;
        rz = rest + tiltZ * z;
        scale = Math.pow(startScale, z);
        itemBlur = maxBlur * Math.pow(z, 1.25);
        // Real parabolic paper bow: peaks unmistakably in air (~48-52px), relaxes smoothly to 0px flat on landing
        bend = num(s.flex, 52) * Math.pow(z, 0.78);

        // Shadow shares the EXACT same kinematics (scale, rx, ry, rz) offset along altitude so it is
        // unmistakably visible sweeping alongside/beneath the falling object and tightening on touchdown.
        const contactKiss = 0.08 * Math.sin(Math.pow(1 - z, 2.2) * Math.PI);
        customShadow = {
          x: gx + lerp(4, 68 * sOff, z),
          y: gy + lerp(6, 130, z),
          blur: lerp(4.2, 28.0, z),
          opacity: t >= enterAt ? lerp(0.27, 0.16, z) + contactKiss : 0,
          scale: lerp(scale, scale * 1.04, z),
          rx,
          ry,
          rz,
        };
      } else {
        // Phase 2 (0.52 -> 1.00): Liquid-silk calm sea-wave settle on ONE edge ONLY.
        // Smooth sine onset (0 -> peak) eliminates any v=0 jump; rounded troughs never snap.
        const v = clamp((p - approachEnd) / (1.0 - approachEnd));
        const onset = inOutSine(clamp(v / 0.16));
        const damp = Math.exp(-v * 2.15);
        const waveShape = Math.pow(0.5 - 0.5 * Math.cos(v * Math.PI * 2.0 * 1.45), 1.15);
        const swell = p >= 1 ? 0 : onset * damp * waveShape;
        const anchorOrigin = dirSign < 0 ? '100% 100%' : '0% 100%';
        const anchorSignY = dirSign < 0 ? 1 : -1;

        gx = baseX;
        gy = baseY;
        h = 0;
        rx = 0;
        ry = 0;
        rz = rest; // Strictly locked — zero whole-object shiver!
        scale = 1.0;
        itemBlur = 0;
        bend = 0;
        cornerLift = p < 1 ? {
          origin: anchorOrigin,
          rx: 3.1 * swell,
          ry: anchorSignY * 2.1 * swell,
          shScale: 1 + 0.046 * swell,
          shBlur: 4.2 + 6.4 * swell,
          shOp: 0.27 - 0.065 * swell,
        } : null;
        customShadow = {
          x: baseX + 4 + (dirSign < 0 ? -1 : 1) * 9 * swell,
          y: baseY + 6 + 11 * swell,
          blur: cornerLift ? cornerLift.shBlur : 4.2,
          opacity: t >= enterAt ? (cornerLift ? cornerLift.shOp : 0.27) : 0,
          scale: 1.0,
          rx: 0,
          ry: 0,
          rz: rest,
        };
      }
    } else if (style === 'ticker_feed') {
      h = 0;
      rx = 8 * (1 - e);
      ry = 0;
      scale = 1;
      gy = baseY - (1 - e) * 48;
      itemAlpha = clamp(p * 2.2);
    }

    const lift = clamp(h / 260);
    const visible = t >= enterAt;
    return {
      visible,
      landed: p >= 1,
      progress: p,
      cornerLift,
      itemAlpha,
      itemBlur,
      item: {
        x: gx,
        y: gy - h * 0.55,
        scale,
        rx,
        ry,
        rz,
        bend,
        edgeDepth,
      },
      shadow: customShadow || {
        x: gx + 4 + h * 0.26 + ry * 0.85,
        y: gy + 6 + h * 0.24 + Math.abs(Math.sin((rx * Math.PI) / 180)) * 20,
        blur: 4.2 + h * 0.08,
        opacity: visible ? lerp(0.27, 0.16, lift) : 0,
        scale: (1 + 0.14 * lift) * (style === 'coin' ? (1 + edgeDepth * 0.10) : 1),
        rx: rx * 0.96,
        ry: ry * 0.96,
        rz,
      },
    };
  }

  // Opt-in post-landing single corner-lift breath (breeze: true only). Never moves whole card.
  function breezeState(item, t, landAt) {
    if (item.breeze !== true || t <= landAt) return null;
    const b = (t - landAt) / 3.0;
    if (b >= 1.0) return null;
    const anchor = cornerAnchor(item.enter && item.enter.windAngle !== undefined ? item.enter.windAngle : item._chapterWindAngle);
    const lift = b < 0.22 ? outCubic(b / 0.22) : coolDecay((b - 0.22) / 0.78, 4.2);
    return {
      origin: anchor.origin,
      rx: anchor.sx * 0.24 * lift,
      ry: anchor.sy * 0.24 * lift,
      shScale: 1 + 0.002 * lift,
      shBlur: 4.2 + 0.25 * lift,
      shOp: 0.27 - 0.006 * lift,
    };
  }

  // Deterministic exit lifecycle so 10-minute episodes stay clean & culled.
  function exitState(item, t) {
    if (item.exit_at === undefined || item.exit_at === null) {
      return { alpha: 1, dx: 0, dy: 0, scale: 1, gone: false };
    }
    const exitAt = num(item.exit_at);
    const exitStyle = (item.exit && item.exit.style) || 'fade';
    const dur = Math.max(0.05, num(item.exit && item.exit.duration, 0.4));
    if (t < exitAt) return { alpha: 1, dx: 0, dy: 0, scale: 1, gone: false };
    const p = clamp((t - exitAt) / dur);
    if (exitStyle === 'hold_world') {
      return { alpha: 1, dx: 0, dy: 0, scale: 1, gone: false };
    }
    if (exitStyle === 'slide_out') {
      const e = inOutCubic(p);
      const dir = Array.isArray(item.exit && item.exit.to) ? item.exit.to : [-720, 0];
      return { alpha: 1 - p, dx: num(dir[0]) * e, dy: num(dir[1]) * e, scale: 1, gone: p >= 1 };
    }
    if (exitStyle === 'drop') {
      const e = p * p;
      return { alpha: 1 - p, dx: 0, dy: 180 * e, scale: lerp(1, 0.88, e), gone: p >= 1 };
    }
    if (exitStyle === 'page_peel') {
      const e = inOutCubic(p);
      return {
        alpha: 1 - Math.pow(p, 1.35),
        dx: 260 * e,
        dy: -220 * e,
        rx: 28 * e,
        ry: -22 * e,
        rz: 14 * e,
        scale: lerp(1, 0.86, e),
        origin: '100% 100%',
        gone: p >= 1,
      };
    }
    if (exitStyle === 'desk_sweep') {
      const weight = clamp(num(item.exit && item.exit.weight, 0.5), 0.1, 1.0);
      const accel = lerp(1.45, 0.75, weight);
      const e = Math.pow(p, 1.6) * accel;
      const dir = (item.exit && item.exit.dir === 'left') ? -1 : 1;
      return {
        alpha: 1 - Math.pow(p, 1.8),
        dx: dir * 1100 * e,
        dy: -40 * e,
        rz: dir * 18 * e,
        scale: lerp(1, 0.94, p),
        gone: p >= 1,
      };
    }
    if (exitStyle === 'fold_away') {
      const e = inOutCubic(p);
      return {
        alpha: 1 - Math.pow(p, 1.5),
        dx: 0,
        dy: 90 * e,
        rx: 82 * e,
        scale: lerp(1, 0.72, e),
        origin: '50% 50%',
        gone: p >= 1,
      };
    }
    if (exitStyle === 'stack_tuck') {
      const e = inOutCubic(p);
      return {
        alpha: 1 - Math.pow(p, 1.4),
        dx: num(item.exit && item.exit.dx, -40) * e,
        dy: num(item.exit && item.exit.dy, 28) * e,
        scale: lerp(1, 0.92, e),
        gone: p >= 1,
      };
    }
    if (exitStyle === 'redact_wipe_out') {
      const e = inOutCubic(p);
      return {
        alpha: p >= 0.99 ? 0 : 1,
        dx: 0,
        dy: 0,
        scale: 1,
        clipPath: `inset(0 ${(e * 100).toFixed(2)}% 0 0)`,
        gone: p >= 1,
      };
    }
    return { alpha: 1 - outCubic(p), dx: 0, dy: -16 * p, scale: lerp(1, 0.96, p), gone: p >= 1 };
  }

  // Active-window temporal check used by the culler.
  function isTemporallyActive(item, t, preMargin = 0.25, postMargin = 0.6) {
    const enterAt = num(item.enter_at, 0);
    if (t < enterAt - preMargin) return false;
    if (item.exit_at !== undefined && item.exit_at !== null) {
      const exitStyle = (item.exit && item.exit.style) || 'fade';
      if (exitStyle !== 'hold_world') {
        const dur = Math.max(0.05, num(item.exit && item.exit.duration, 0.4));
        if (t > num(item.exit_at) + dur + postMargin) return false;
      }
    }
    return true;
  }

  // Seeded coin pile expansion.
  function coinPile(pile) {
    const count = Math.max(0, Math.min(250, Math.trunc(num(pile.count, 0))));
    const radius = num(pile.radius, 120);
    const stagger = num(pile.stagger, 0.06);
    return Array.from({ length: count }, (_, i) => {
      const r = (k) => rand(`${pile.id}:${i}:${k}`);
      const a = r('a') * Math.PI * 2;
      const d = Math.sqrt(r('d')) * radius;
      return {
        id: `${pile.id}_${i}`,
        x: num(pile.x) + Math.cos(a) * d,
        y: num(pile.y) + Math.sin(a) * d * 0.62,
        rest_rotate: r('r') * 40 - 20,
        enter_at: num(pile.enter_at, 0) + i * stagger,
        exit_at: pile.exit_at,
        exit: pile.exit,
        enter: { style: 'coin', from: [60 + r('fx') * 160, -420 - r('fy') * 200] },
      };
    });
  }

  // Eased post-landing moves: moves = [{ at, duration, x, y, rz }]
  function applyMoves(item, t) {
    let cur = { x: num(item.x), y: num(item.y), rz: num(item.rest_rotate, 0) };
    for (const m of item.moves || []) {
      const dur = Math.max(0.001, num(m.duration, 0.4));
      const u = inOutCubic(clamp((t - num(m.at)) / dur));
      cur = {
        x: lerp(cur.x, m.x ?? cur.x, u),
        y: lerp(cur.y, m.y ?? cur.y, u),
        rz: lerp(cur.rz, m.rz ?? cur.rz, u),
      };
    }
    return cur;
  }

  // Stadium-shaped conveyor belt path & continuous slat phase.
  function ride(belt, t, offset = 0) {
    const L = Math.max(0, num(belt.straight, 520));
    const R = Math.max(10, num(belt.radius, 180));
    const arc = Math.PI * R;
    const total = 2 * L + 2 * arc;
    const speed = num(belt.speed, 160);
    const d = (((num(offset) + speed * t) % total) + total) % total;
    const cx = num(belt.x);
    const cy = num(belt.y);
    if (d < L) return { x: cx - L / 2 + d, y: cy + R, rz: 0 };
    if (d < L + arc) {
      const a = (d - L) / R;
      return { x: cx + L / 2 + R * Math.sin(a), y: cy + R * Math.cos(a), rz: (-a * 180) / Math.PI };
    }
    if (d < 2 * L + arc) {
      return { x: cx + L / 2 - (d - L - arc), y: cy - R, rz: -180 };
    }
    const a = (d - 2 * L - arc) / R;
    return { x: cx - L / 2 - R * Math.sin(a), y: cy - R * Math.cos(a), rz: -180 - (a * 180) / Math.PI };
  }

  function conveyorSlatOffset(belt, t, spacing = 38) {
    const speed = num(belt.speed, 160);
    return (((speed * t) % spacing) + spacing) % spacing;
  }

  // Rolling odometer counter interpolation across keyframes.
  function counterValue(item, t) {
    const keys = item.keys || [];
    if (!keys.length) return num(item.value, 0);
    if (t <= num(keys[0].t)) return num(keys[0].value, 0);
    if (t >= num(keys[keys.length - 1].t)) return num(keys[keys.length - 1].value, 0);
    let idx = 0;
    while (idx < keys.length - 1 && t > num(keys[idx + 1].t)) idx++;
    const a = keys[idx];
    const b = keys[idx + 1];
    const span = Math.max(0.001, num(b.t) - num(a.t));
    const u = outCubic((t - num(a.t)) / span);
    return lerp(num(a.value, 0), num(b.value, 0), u);
  }

  // Parabolic wallet-to-wallet token transfer arc.
  function walletJump(transfer, t) {
    const startAt = num(transfer.at, 0);
    const dur = Math.max(0.05, num(transfer.duration, 0.55));
    if (t < startAt || t > startAt + dur) return { visible: false, x: 0, y: 0, scale: 1, flip: 0 };
    const p = clamp((t - startAt) / dur);
    const e = inOutCubic(p);
    const arc = Math.sin(Math.PI * p) * num(transfer.arc_height, 140);
    return {
      visible: true,
      x: lerp(num(transfer.from_x), num(transfer.to_x), e),
      y: lerp(num(transfer.from_y), num(transfer.to_y), e) - arc,
      scale: 1 + 0.35 * Math.sin(Math.PI * p),
      flip: p * 360,
      progress: p,
    };
  }

  // Smooth cinema camera keyframe interpolation supporting 15 distinct named moves,
  // parabolic arcs (arcY), damped impact shakes (shake), and mood-aware drift modes.
  function cameraAt(keys, t, enableDrift = true) {
    if (!keys || !keys.length) return { x: 1920, y: 1080, zoom: 1, rotateZ: 0 };
    let base;
    let shakeAmp = 0;
    let shakeDt = 0;
    if (t <= num(keys[0].t)) {
      base = keys[0];
    } else if (t >= num(keys[keys.length - 1].t)) {
      base = keys[keys.length - 1];
      if (num(base.shake, 0) > 0 && t - num(base.t) < 0.30) {
        shakeAmp = num(base.shake, 0);
        shakeDt = Math.max(0, t - num(base.t));
      }
    } else {
      let index = 0;
      while (index < keys.length - 1 && t > num(keys[index + 1].t)) index++;
      const a = keys[index];
      const b = keys[index + 1];
      const span = Math.max(1e-9, num(b.t) - num(a.t));
      const rawP = clamp((t - num(a.t)) / span);
      const panDist = Math.hypot(num(b.x) - num(a.x), num(b.y) - num(a.y));
      const easeKey = typeof b.ease === 'string' && EASINGS[b.ease] ? b.ease : null;
      const easeFn = easeKey ? EASINGS[easeKey] : (panDist > 250 ? inOutCubic : outQuint);
      const u = easeFn(rawP);
      const arcOffset = b.arcY !== undefined ? Math.sin(Math.PI * u) * num(b.arcY, 0) : 0;
      const rackBump = easeKey === 'rack_focus_glide' ? Math.sin(Math.PI * rawP) * Math.pow(1 - rawP, 1.4) * 0.045 : 0;
      const driftScale = lerp(num(a.drift, 1), num(b.drift, 1), u);
      const tiltA = a.tiltX !== undefined ? a.tiltX : a.rotateX;
      const tiltB = b.tiltX !== undefined ? b.tiltX : b.rotateX;
      const hasTilt = tiltA !== undefined || tiltB !== undefined;
      base = {
        x: lerp(num(a.x), num(b.x), u),
        y: lerp(num(a.y), num(b.y), u) + arcOffset,
        zoom: lerp(num(a.zoom, 1), num(b.zoom, 1), u) + rackBump,
        rotateZ: lerp(num(a.rotateZ, 0), num(b.rotateZ, 0), u),
        tiltX: hasTilt ? lerp(num(tiltA, 10), num(tiltB, 10), u) : undefined,
        drift: driftScale,
        driftMode: b.driftMode || a.driftMode || 'calm',
      };
      if (num(a.shake, 0) > 0 && t - num(a.t) < 0.30) {
        shakeAmp = num(a.shake, 0);
        shakeDt = Math.max(0, t - num(a.t));
      }
    }
    const bx = num(base.x);
    const by = num(base.y);
    const bz = num(base.zoom, 1);
    const br = num(base.rotateZ, 0);
    const bt = base.tiltX !== undefined ? num(base.tiltX) : (base.rotateX !== undefined ? num(base.rotateX) : undefined);
    let shakeX = 0;
    let shakeY = 0;
    let shakeR = 0;
    if (shakeAmp > 0 && shakeDt < 0.30) {
      const env = Math.exp(-shakeDt * 11.0) * shakeAmp;
      shakeX = Math.sin(shakeDt * 58.0) * 7.5 * env;
      shakeY = Math.cos(shakeDt * 47.0) * 5.2 * env;
      shakeR = Math.sin(shakeDt * 41.0) * 0.45 * env;
    }
    if (!enableDrift) {
      return { x: bx + shakeX, y: by + shakeY, baseX: bx, baseY: by, zoom: bz, rotateZ: br + shakeR, tiltX: bt };
    }
    const ds = num(base.drift, 1);
    const mode = base.driftMode || 'calm';
    let driftX = 0, driftY = 0, driftZ = 0, driftR = 0;
    if (ds > 0) {
      if (mode === 'handheld') {
        driftX = (Math.sin(t * 1.15) * 6 + Math.sin(t * 2.31) * 2.5) * ds;
        driftY = (Math.cos(t * 0.92) * 4.5 + Math.cos(t * 1.87) * 2.0) * ds;
        driftZ = Math.sin(t * 0.52) * 0.009 * ds;
        driftR = (Math.sin(t * 0.67) * 0.24 + Math.cos(t * 1.43) * 0.09) * ds;
      } else if (mode === 'orbit') {
        driftX = Math.cos(t * 0.36) * 14 * ds;
        driftY = Math.sin(t * 0.36) * 8.5 * ds;
        driftZ = Math.sin(t * 0.25) * 0.012 * ds;
        driftR = Math.sin(t * 0.22) * 0.38 * ds;
      } else {
        driftX = Math.sin(t * 0.55) * 7 * ds;
        driftY = Math.cos(t * 0.42) * 4 * ds;
        driftZ = Math.sin(t * 0.35) * 0.006 * ds;
        driftR = Math.sin(t * 0.28) * 0.12 * ds;
      }
    }
    return {
      x: bx + driftX + shakeX,
      y: by + driftY + shakeY,
      baseX: bx,
      baseY: by,
      zoom: bz * (1 + driftZ),
      rotateZ: br + driftR + shakeR,
      tiltX: bt,
    };
  }

  // Bends a card made of n vertical strips. Each strip shows its slice.
  function strips(bend, width, n = 10) {
    return Array.from({ length: n }, (_, i) => {
      const u = (2 * (i + 0.5)) / n - 1;
      return { z: bend * u * u, rotateY: (-Math.atan((4 * bend * u) / Math.max(1, width)) * 180) / Math.PI };
    });
  }

  // Normalize either a modular chaptered episode OR a legacy flat storyboard
  // into a single compiled global timeline with chapter ranges.
  function normalizeEpisode(raw) {
    const meta = Object.assign(
      {
        title: 'TabletopX Episode',
        width: 1920,
        height: 1080,
        fps: 60,
        world_width: 8000,
        world_height: 4000,
        watermark: 'ᴏᴜᴛ ᴏғ ᴛʜᴇ 𝑥 ʙᴏx',
      },
      raw.meta || {}
    );
    const theme = Object.assign({}, raw.theme || {});

    if (!Array.isArray(raw.chapters) || raw.chapters.length === 0) {
      const dur = num(meta.duration, 10);
      return {
        meta: Object.assign({}, meta, { duration: dur }),
        theme,
        isChaptered: false,
        chapters: [
          {
            id: 'ch_01',
            title: meta.title,
            start: 0,
            end: dur,
            duration: dur,
            worldOrigin: { x: 0, y: 0 },
            itemCount: (raw.items || []).length,
          },
        ],
        camera: (raw.camera || []).slice(),
        underlays: (raw.underlays || []).slice(),
        items: (raw.items || []).slice(),
        coin_piles: (raw.coin_piles || []).slice(),
        transfers: (raw.transfers || []).slice(),
        cutaways: (raw.cutaways || []).slice(),
        actions: (raw.actions || []).slice(),
      };
    }

    let cursor = 0;
    const chapters = [];
    const camera = [];
    const underlays = [];
    const items = [];
    const coin_piles = [];
    const transfers = [];
    const cutaways = [];
    const actions = [];

    for (const [chIdx, ch] of raw.chapters.entries()) {
      const dur = Math.max(0.5, num(ch.duration, 8));
      const ox = num(ch.worldOrigin && ch.worldOrigin.x, 0);
      const oy = num(ch.worldOrigin && ch.worldOrigin.y, 0);
      const chapterWindAngle = ch.windAngle !== undefined ? num(ch.windAngle) : (meta.windAngle !== undefined ? num(meta.windAngle) : ((chIdx * 105 + 20) % 360));
      const start = cursor;
      const end = cursor + dur;

      chapters.push({
        id: ch.id || `ch_${chapters.length + 1}`,
        title: ch.title || `Chapter ${chapters.length + 1}`,
        subtitle: ch.subtitle || '',
        mood: ch.mood || 'analytical',
        stinger: ch.stinger || null,
        windAngle: chapterWindAngle,
        start,
        end,
        duration: dur,
        worldOrigin: { x: ox, y: oy },
        bridge: ch.bridge || 'whoosh',
        itemCount: (ch.items || []).length,
      });

      for (const kf of ch.camera || []) {
        camera.push(Object.assign({}, kf, { t: start + num(kf.t), x: ox + num(kf.x), y: oy + num(kf.y) }));
      }
      for (const u of ch.underlays || []) {
        const mapped = Object.assign({}, u, {
          id: `${ch.id}__${u.id}`,
          chapterId: ch.id,
          enter_at: start + num(u.enter_at),
          exit_at: u.exit_at !== undefined ? start + num(u.exit_at) : undefined,
        });
        if (u.type === 'rings') {
          mapped.x = ox + num(u.x);
          mapped.y = oy + num(u.y);
        } else if (typeof u.d === 'string' && (ox !== 0 || oy !== 0)) {
          mapped.transformOffset = [ox, oy];
        }
        underlays.push(mapped);
      }
      for (const item of ch.items || []) {
        const cloned = Object.assign({}, item, {
          id: item.id,
          chapterId: ch.id,
          _chapterWindAngle: chapterWindAngle,
          x: ox + num(item.x),
          y: oy + num(item.y),
          enter_at: start + num(item.enter_at),
          exit_at: item.exit_at !== undefined ? start + num(item.exit_at) : undefined,
        });
        if (Array.isArray(item.moves)) {
          cloned.moves = item.moves.map((m) =>
            Object.assign({}, m, {
              at: start + num(m.at),
              x: m.x !== undefined ? ox + num(m.x) : undefined,
              y: m.y !== undefined ? oy + num(m.y) : undefined,
            })
          );
        }
        if (Array.isArray(item.cursor_path)) {
          cloned.cursor_path = item.cursor_path.map((pt) => Object.assign({}, pt, { t: start + num(pt.t) }));
        }
        if (Array.isArray(item.pills)) {
          cloned.pills = item.pills.map((pill) =>
            Object.assign({}, pill, { activate_at: start + num(pill.activate_at) })
          );
        }
        if (Array.isArray(item.keys)) {
          cloned.keys = item.keys.map((k) => Object.assign({}, k, { t: start + num(k.t) }));
        }
        if (item.flip_at !== undefined) cloned.flip_at = start + num(item.flip_at);
        if (Array.isArray(item.flips)) cloned.flips = item.flips.map((f) => Object.assign({}, f, { at: start + num(f.at) }));
        if (item.start_at !== undefined) cloned.start_at = start + num(item.start_at);
        if (item.end_at !== undefined) cloned.end_at = start + num(item.end_at);
        if (item.toggle_at !== undefined) cloned.toggle_at = start + num(item.toggle_at);
        if (item.reveal_start !== undefined) cloned.reveal_start = start + num(item.reveal_start);
        if (item.reveal_end !== undefined) cloned.reveal_end = start + num(item.reveal_end);
        if (Array.isArray(item.badges)) {
          cloned.badges = item.badges.map((b) => Object.assign({}, b, { enter_at: start + num(b.enter_at) }));
        }
        if (Array.isArray(item.circles)) {
          cloned.circles = item.circles.map((c) => Object.assign({}, c, { enter_at: start + num(c.enter_at) }));
        }
        if (item.ride) {
          cloned.ride = Object.assign({}, item.ride, { x: ox + num(item.ride.x), y: oy + num(item.ride.y) });
        }
        if (item.center_strip) {
          cloned.center_strip = Object.assign({}, item.center_strip, {
            enter_at: start + num(item.center_strip.enter_at, 0.8),
            exit_at: item.center_strip.exit_at !== undefined ? start + num(item.center_strip.exit_at) : undefined,
          });
        }
        if (Array.isArray(item.riders)) {
          cloned.riders = item.riders.map((r) =>
            Object.assign({}, r, {
              enter_at: r.enter_at !== undefined ? start + num(r.enter_at) : start + num(item.enter_at),
            })
          );
        }
        items.push(cloned);
      }
      for (const pile of ch.coin_piles || []) {
        coin_piles.push(
          Object.assign({}, pile, {
            chapterId: ch.id,
            x: ox + num(pile.x),
            y: oy + num(pile.y),
            enter_at: start + num(pile.enter_at),
            exit_at: pile.exit_at !== undefined ? start + num(pile.exit_at) : undefined,
          })
        );
      }
      for (const tr of ch.transfers || []) {
        transfers.push(
          Object.assign({}, tr, {
            chapterId: ch.id,
            at: start + num(tr.at),
            from_x: ox + num(tr.from_x),
            from_y: oy + num(tr.from_y),
            to_x: ox + num(tr.to_x),
            to_y: oy + num(tr.to_y),
          })
        );
      }
      for (const cw of ch.cutaways || []) {
        cutaways.push(
          Object.assign({}, cw, {
            chapterId: ch.id,
            start_at: start + num(cw.start_at),
            end_at: start + num(cw.end_at),
          })
        );
      }
      for (const act of ch.actions || []) {
        actions.push(Object.assign({}, act, { chapterId: ch.id, enter_at: start + num(act.enter_at) }));
      }
      cursor = end;
    }

    camera.sort((a, b) => num(a.t) - num(b.t));
    return {
      meta: Object.assign({}, meta, { duration: cursor }),
      theme,
      isChaptered: true,
      chapters,
      camera,
      underlays,
      items,
      coin_piles,
      transfers,
      cutaways,
      actions,
    };
  }

  const api = {
    PRESETS,
    rand,
    clamp,
    lerp,
    outCubic,
    outQuart,
    outQuint,
    outExpo,
    inOutSine,
    paperFlow,
    coolDecay,
    coolApproach,
    inOutCubic,
    inOutExpo,
    outBack,
    EASINGS,
    landTime,
    cornerAnchor,
    pose,
    breezeState,
    exitState,
    isTemporallyActive,
    coinPile,
    applyMoves,
    ride,
    conveyorSlatOffset,
    counterValue,
    walletJump,
    cameraAt,
    strips,
    normalizeEpisode,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TabletopMotion = api;
})(typeof window !== 'undefined' ? window : globalThis);
