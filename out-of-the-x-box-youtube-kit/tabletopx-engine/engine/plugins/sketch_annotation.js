/* Plugin: sketch_annotation (Creator Hooks, Callouts & Transitions)
 * Hand-drawn organic SVG selection strokes (circle, underline, box, arrow, bracket)
 * drawn smoothly via pure-time stroke-dashoffset over zoomed 4K evidence.
 */
(function () {
  const U = window.TabletopUtils;

  function seeded(seed) {
    let s = (Math.abs(Math.floor(seed || 17)) * 1664525 + 1013904223) >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return (s & 0xfffffff) / 0x10000000;
    };
  }

  function buildPath(shape, w, h, seed) {
    const r = seeded(seed);
    const pad = Math.min(w, h) * 0.08 + 8;
    const jit = (amt = 5) => (r() - 0.5) * 2 * amt;

    if (shape === "circle") {
      // Organic double-loop hand-drawn marker oval
      const cx = w / 2, cy = h / 2;
      const rx = w / 2 - pad, ry = h / 2 - pad;
      const pts = [];
      const steps = 26;
      const totalA = Math.PI * 2.18;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const a = -0.35 + u * totalA;
        const wobble = 1 + (r() - 0.5) * 0.07 + u * 0.035;
        const x = cx + Math.cos(a) * rx * wobble + jit(2.4);
        const y = cy + Math.sin(a) * ry * wobble + jit(2.4);
        pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      return pts.join(" ");
    }

    if (shape === "straight_underline") {
      const y = h * 0.5;
      const x0 = 2, x1 = w - 2;
      return `M ${x0.toFixed(1)} ${y.toFixed(1)} L ${x1.toFixed(1)} ${y.toFixed(1)}`;
    }

    if (shape === "underline") {
      // Energetic slightly curved double-stroke marker underline
      const y1 = h * 0.56;
      const y2 = h * 0.72;
      const x0 = pad, x1 = w - pad;
      const xm = (x0 + x1) / 2;
      return [
        `M ${x0.toFixed(1)} ${(y1 + jit(2.5)).toFixed(1)}`,
        `Q ${(x0 + (xm - x0) * 0.5).toFixed(1)} ${(y1 - 4 + jit(3)).toFixed(1)} ${xm.toFixed(1)} ${(y1 + 2 + jit(2)).toFixed(1)}`,
        `T ${x1.toFixed(1)} ${(y1 - 2 + jit(3)).toFixed(1)}`,
        `M ${(x0 + 18).toFixed(1)} ${(y2 + jit(2)).toFixed(1)}`,
        `Q ${xm.toFixed(1)} ${(y2 - 3 + jit(3)).toFixed(1)} ${(x1 - 12).toFixed(1)} ${(y2 + jit(2)).toFixed(1)}`,
      ].join(" ");
    }

    if (shape === "box") {
      const x0 = pad, y0 = pad, x1 = w - pad, y1 = h - pad;
      return [
        `M ${(x0 + jit(2)).toFixed(1)} ${(y0 + jit(2)).toFixed(1)}`,
        `L ${(x1 + jit(3)).toFixed(1)} ${(y0 + jit(3)).toFixed(1)}`,
        `L ${(x1 + jit(3)).toFixed(1)} ${(y1 + jit(3)).toFixed(1)}`,
        `L ${(x0 + jit(3)).toFixed(1)} ${(y1 + jit(3)).toFixed(1)}`,
        `L ${(x0 + jit(3)).toFixed(1)} ${(y0 - 4 + jit(2)).toFixed(1)}`,
      ].join(" ");
    }

    if (shape === "bracket") {
      const x0 = pad + 8, x1 = w - pad - 8;
      const y0 = pad + 6, y1 = h - pad - 6;
      const cy = h / 2;
      return [
        `M ${x1.toFixed(1)} ${y0.toFixed(1)}`,
        `Q ${(x0 + 18).toFixed(1)} ${y0.toFixed(1)} ${x0.toFixed(1)} ${(cy - 10).toFixed(1)}`,
        `L ${(x0 - 10).toFixed(1)} ${cy.toFixed(1)}`,
        `L ${x0.toFixed(1)} ${(cy + 10).toFixed(1)}`,
        `Q ${(x0 + 18).toFixed(1)} ${y1.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`,
      ].join(" ");
    }

    // default: curved leader arrow from bottom-left to top-right
    const sx = pad, sy = h - pad;
    const ex = w - pad - 10, ey = pad + 10;
    const cx = (sx + ex) * 0.42, cy = sy - (sy - ey) * 0.85;
    const ang = Math.atan2(ey - cy, ex - cx);
    const hl = Math.min(28, Math.max(16, Math.min(w, h) * 0.22));
    const a1x = ex - Math.cos(ang - 0.52) * hl;
    const a1y = ey - Math.sin(ang - 0.52) * hl;
    const a2x = ex - Math.cos(ang + 0.52) * hl;
    const a2y = ey - Math.sin(ang + 0.52) * hl;
    return [
      `M ${sx.toFixed(1)} ${sy.toFixed(1)}`,
      `Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
      `M ${a1x.toFixed(1)} ${a1y.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)} L ${a2x.toFixed(1)} ${a2y.toFixed(1)}`,
    ].join(" ");
  }

  window.TabletopPlugins.register({
    id: "sketch_annotation",
    name: "Sketch Annotation",
    category: "hooks_callouts",
    tags: ["sketch", "circle", "underline", "arrow", "bracket", "marker", "highlight", "select"],
    moodAffinity: ["mystery", "analytical", "reveal", "tension"],
    beatPurpose: ["proof", "reveal", "callout"],
    defaultDuration: 3.5,
    defaultEntry: "pop",
    defaultSfx: "marker_swipe",
    defaultSize: [280, 120],
    hasOwnShadow: true,
    description: "Organic hand-drawn SVG marker stroke (circle, underline, box, bracket, arrow) animated smoothly via stroke-dashoffset right over zoomed 4K evidence.",
    propsSchema: {
      shape: { type: "select", options: ["circle", "underline", "straight_underline", "box", "bracket", "arrow"], default: "straight_underline" },
      color: { type: "string", default: "#E11D2E" },
      stroke_width: { type: "number", default: 7 },
      draw_duration: { type: "number", default: 0.95 },
      label: { type: "string", default: "" },
      seed: { type: "number", default: 42 },
    },
    sampleProps: {
      shape: "circle",
      color: "#E11D2E",
      stroke_width: 7,
      draw_duration: 0.95,
      label: "LOOK HERE",
      seed: 19,
    },
    mount(ctx) {
      const { item, width, height } = ctx;
      const shape = String(item.shape || "circle").toLowerCase();
      const color = item.color || "#E11D2E";
      const sw = U.num(item.stroke_width, 7);
      const wrap = U.el("div", { className: "tx-sketch-wrap" });
      wrap.style.cssText = "position:relative;width:100%;height:100%;overflow:visible;pointer-events:none;";

      const svg = U.svgEl("svg", {
        viewBox: `0 0 ${width} ${height}`,
        width: String(width),
        height: String(height),
        style: "overflow:visible;display:block;width:100%;height:100%;filter:drop-shadow(0 2px 6px rgba(0,0,0,0.45));",
      });
      const d = buildPath(shape, width, height, U.num(item.seed, 42));
      const path = U.svgEl("path", {
        d,
        fill: "none",
        stroke: color,
        "stroke-width": String(sw),
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        opacity: "0.96",
      });
      svg.appendChild(path);
      wrap.appendChild(svg);

      let badge = null;
      if (item.label) {
        badge = U.el("div", { className: "tx-sketch-label" }, String(item.label));
        badge.style.cssText = `position:absolute;top:-30px;right:8px;padding:5px 12px;border-radius:4px;background:${color};color:${color.toUpperCase() === "#FACC15" ? "#080709" : "#FFFFFF"};font:900 15px/1 var(--font-mono);letter-spacing:0.08em;text-transform:uppercase;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.5);opacity:0;transform:translateY(6px);`;
        wrap.appendChild(badge);
      }

      const approxLen = Math.max(120, (width + height) * (shape === "circle" ? 2.4 : 2.1));
      path.style.strokeDasharray = `${approxLen} ${approxLen}`;
      path.style.strokeDashoffset = String(approxLen);
      return { node: wrap, path, badge, length: approxLen, measured: false };
    },
    update(ctx, t, state) {
      if (!state.measured && typeof state.path.getTotalLength === "function") {
        try {
          const len = state.path.getTotalLength();
          if (Number.isFinite(len) && len > 10) {
            state.length = len;
            state.path.style.strokeDasharray = `${len} ${len}`;
          }
          state.measured = true;
        } catch {}
      }
      const enterAt = U.num(ctx.item.enter_at, 0) + U.num(ctx.item.draw_delay, 0.15);
      const dur = Math.max(0.25, U.num(ctx.item.draw_duration, 0.95));
      const p = U.outCubic(U.phase(t, enterAt, dur));
      state.path.style.strokeDashoffset = (state.length * (1 - p)).toFixed(2);
      state.path.style.opacity = p > 0.01 ? "0.96" : "0";
      if (state.badge) {
        const bp = U.outCubic(U.phase(t, enterAt + dur * 0.55, 0.35));
        state.badge.style.opacity = bp.toFixed(3);
        state.badge.style.transform = `translateY(${((1 - bp) * 6).toFixed(1)}px)`;
      }
    },
  });
})();
