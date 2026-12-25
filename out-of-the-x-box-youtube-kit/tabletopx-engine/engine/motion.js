// TabletopX motion & chapter-normalization module.
// Pure functions of virtual time: no clock, no stored state, fully deterministic.
(function (root) {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const num = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
  const outCubic = (p) => 1 - Math.pow(1 - clamp(p), 3);
  const outQuint = (p) => 1 - Math.pow(1 - clamp(p), 5);
  const inOutCubic = (p) => {
    const c = clamp(p);
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  };
  const outBack = (p, s = 1.15) => {
    const c = clamp(p) - 1;
    return 1 + (s + 1) * c * c * c + s * c * c;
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
    throw:     { duration: 0.38, from: [220, -620],  height: 260, spin: 14, flex: 28 },
    slam:      { duration: 0.24, from: [0, -760],    height: 310, spin: 5,  flex: 16 },
    place:     { duration: 0.30, from: [40, -90],    height: 180, spin: 5,  flex: 10 },
    slide:     { duration: 0.45, from: [-500, 0],    height: 6,   spin: 4,  flex: 0  },
    coin:      { duration: 0.55, from: [120, -520],  height: 220, spin: 40, flex: 0, turns: 2 },
    pop:       { duration: 0.26, from: [0, -40],     height: 90,  spin: 6,  flex: 0  },
    // Unified TabletopX 5 signature entry styles
    z_drop:    { duration: 0.42, from: [0, -240],    height: 290, spin: 8,  flex: 18 },
    slide_in:  { duration: 0.44, from: [-560, 20],   height: 18,  spin: 5,  flex: 4  },
    tape_down: { duration: 0.36, from: [60, -180],   height: 150, spin: 10, flex: 14 },
    stamp:     { duration: 0.24, from: [0, -120],    height: 260, spin: 12, flex: 0  },
    unroll:    { duration: 0.46, from: [0, -36],     height: 40,  spin: 2,  flex: 0  },
  };

  const spec = (item) => {
    const style = (item.enter && item.enter.style) || 'z_drop';
    return Object.assign({}, PRESETS[style] || PRESETS.z_drop, item.enter);
  };

  const landTime = (item) => num(item.enter_at, 0) + num(spec(item).duration, 0.42);

  // Returns item pose, shadow pose, and coin flip thickness metadata.
  function pose(item, t) {
    const s = spec(item);
    const style = s.style || 'z_drop';
    const enterAt = num(item.enter_at, 0);
    const duration = Math.max(0.001, num(s.duration, 0.42));
    const p = clamp((t - enterAt) / duration);
    const e = style === 'pop' ? outBack(p, 1.35) : outCubic(p);
    const rest = num(item.rest_rotate, 0);
    const fromX = Array.isArray(s.from) ? num(s.from[0], 0) : 0;
    const fromY = Array.isArray(s.from) ? num(s.from[1], 0) : 0;
    const baseX = num(item.x, 0);
    const baseY = num(item.y, 0);
    const gx = baseX + fromX * (1 - e);
    const gy = baseY + fromY * (1 - e);
    const height = num(s.height, 0);
    let h = height * (1 - p) * (1 - p);
    let rx = 18 * (1 - outCubic(p));
    let ry = -10 * (1 - outCubic(p));
    let scale = 1 + 0.35 * clamp(h / 260);
    let edgeDepth = 0;

    if (style === 'coin') {
      h += height * 4 * p * (1 - p);
      rx = 360 * num(s.turns, 2) * (1 - outCubic(p));
      ry = 0;
      const rad = (rx * Math.PI) / 180;
      edgeDepth = Math.abs(Math.sin(rad));
    } else if (style === 'slide' || style === 'slide_in') {
      rx = 0;
      ry = style === 'slide_in' ? -8 * (1 - outCubic(p)) : 0;
      scale = lerp(0.96, 1.0, e);
    } else if (style === 'pop') {
      rx = 0;
      ry = 0;
      scale = lerp(0.55, 1.0, e);
    } else if (style === 'slam' || style === 'stamp') {
      const impact = p >= 1 ? 0 : Math.pow(1 - p, 2.35);
      h = height * impact;
      rx = (style === 'stamp' ? 14 : 24) * impact;
      ry = 0;
      scale = style === 'stamp'
        ? lerp(1.58, 1.0, outCubic(p)) + (p > 0.72 && p < 1 ? Math.sin(((p - 0.72) / 0.28) * Math.PI) * -0.05 : 0)
        : 1 + 0.42 * clamp(h / 300);
    } else if (style === 'z_drop') {
      const settle = outBack(p, 0.85);
      h = height * Math.pow(1 - p, 2.0);
      rx = 20 * (1 - outCubic(p));
      ry = -6 * (1 - outCubic(p));
      scale = lerp(1.28, 1.0, settle);
    } else if (style === 'tape_down') {
      h = height * Math.pow(1 - p, 1.8);
      rx = 16 * (1 - outCubic(p));
      ry = 8 * (1 - outCubic(p));
      scale = lerp(1.12, 1.0, outCubic(p));
    } else if (style === 'unroll') {
      rx = 52 * (1 - outCubic(p));
      ry = 0;
      h = height * (1 - outCubic(p));
      scale = lerp(0.9, 1.0, outCubic(p));
    }

    const lift = clamp(h / 260);
    const visible = t >= enterAt;
    return {
      visible,
      landed: p >= 1,
      progress: p,
      item: {
        x: gx,
        y: gy - h * 0.55,
        scale,
        rx,
        ry,
        rz: rest + num(s.spin, 0) * (1 - outCubic(p)),
        bend: num(s.flex, 0) * Math.sin(Math.PI * p),
        edgeDepth,
      },
      shadow: {
        x: gx + 4 + h * 0.34,
        y: gy + 8 + h * 0.24,
        blur: 5 + h * 0.12,
        opacity: visible ? lerp(0.62, 0.16, lift) : 0,
        scale: 1 + 0.12 * lift,
        rz: rest + num(s.spin, 0) * (1 - outCubic(p)),
      },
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

  // Smooth camera keyframe interpolation with optional subtle reading-hold drift.
  function cameraAt(keys, t, enableDrift = true) {
    if (!keys || !keys.length) return { x: 1920, y: 1080, zoom: 1, rotateZ: 0 };
    let base;
    if (t <= num(keys[0].t)) base = keys[0];
    else if (t >= num(keys[keys.length - 1].t)) base = keys[keys.length - 1];
    else {
      let index = 0;
      while (index < keys.length - 1 && t > num(keys[index + 1].t)) index++;
      const a = keys[index];
      const b = keys[index + 1];
      const u = outQuint((t - num(a.t)) / Math.max(1e-9, num(b.t) - num(a.t)));
      base = {
        x: lerp(num(a.x), num(b.x), u),
        y: lerp(num(a.y), num(b.y), u),
        zoom: lerp(num(a.zoom, 1), num(b.zoom, 1), u),
        rotateZ: lerp(num(a.rotateZ, 0), num(b.rotateZ, 0), u),
      };
    }
    if (!enableDrift) return { x: num(base.x), y: num(base.y), zoom: num(base.zoom, 1), rotateZ: num(base.rotateZ, 0) };
    const driftX = Math.sin(t * 0.55) * 9;
    const driftY = Math.cos(t * 0.42) * 5;
    const driftZ = Math.sin(t * 0.35) * 0.008;
    const driftR = Math.sin(t * 0.28) * 0.14;
    return {
      x: num(base.x) + driftX,
      y: num(base.y) + driftY,
      zoom: num(base.zoom, 1) * (1 + driftZ),
      rotateZ: num(base.rotateZ, 0) + driftR,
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

    for (const ch of raw.chapters) {
      const dur = Math.max(0.5, num(ch.duration, 8));
      const ox = num(ch.worldOrigin && ch.worldOrigin.x, 0);
      const oy = num(ch.worldOrigin && ch.worldOrigin.y, 0);
      const start = cursor;
      const end = cursor + dur;

      chapters.push({
        id: ch.id || `ch_${chapters.length + 1}`,
        title: ch.title || `Chapter ${chapters.length + 1}`,
        subtitle: ch.subtitle || '',
        mood: ch.mood || 'analytical',
        stinger: ch.stinger || null,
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
    outQuint,
    inOutCubic,
    outBack,
    landTime,
    pose,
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
