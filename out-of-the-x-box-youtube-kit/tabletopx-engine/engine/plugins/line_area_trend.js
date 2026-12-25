/* Plugin: line_area_trend (Data & Finance) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "line_area_trend",
    name: "Line Area Trend",
    category: "data_finance",
    tags: ["line", "trend", "area", "graph", "growth", "crash", "metric"],
    moodAffinity: ["analytical", "tension", "reveal"],
    defaultDuration: 5.5,
    defaultEntry: "unroll",
    defaultSfx: "marker_swipe",
    defaultSize: [780, 410],
    description: "High-DPI progressive line-and-area graph sweeping left to right with a glowing leading marker dot and endpoint readout.",
    propsSchema: {
      title: { type: "string", default: "GROWTH TRAJECTORY" },
      subtitle: { type: "string", default: "2020 — 2026" },
      points: { type: "json", default: [18, 26, 29, 45, 72, 61, 22] },
      unit: { type: "string", default: "%" },
    },
    sampleProps: {
      title: "TRUST INDEX",
      subtitle: "QUARTERLY SURVEY",
      unit: "%",
      points: [74, 71, 68, 63, 49, 28, 19],
    },
    mount(ctx) {
      const { item, width, height } = ctx;
      const card = U.el("div", { className: "data-card" });
      const head = U.el("div", { className: "data-card-head" });
      head.appendChild(U.el("span", { className: "data-card-title" }, item.title || "TREND"));
      head.appendChild(U.el("span", { className: "data-card-meta" }, item.subtitle || "INDEX"));
      card.appendChild(head);
      const wrap = U.el("div", { className: "chart-canvas-wrap" });
      const canvas = document.createElement("canvas");
      const dprInfo = U.drawDprCanvas(canvas, Math.max(260, width - 72), Math.max(180, height - 116));
      wrap.appendChild(canvas);
      card.appendChild(wrap);
      U.addGrain(card);
      const points = Array.isArray(item.points) && item.points.length >= 2
        ? item.points.map((v) => U.num(v, 0))
        : [14, 28, 24, 52, 68, 86, 40];
      return { node: card, dprInfo, points };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const { ctx: c, dpr, w, h } = state.dprInfo;
      const pts = state.points;
      const p = U.outCubic(U.phase(t, U.num(item.enter_at, 0) + 0.25, Math.max(0.6, U.num(item.draw_duration, 2.8))));
      const minV = Math.min(...pts) * 0.85;
      const maxV = Math.max(...pts) * 1.12 || 1;
      const padL = 52, padR = 26, padT = 22, padB = 34;
      const pw = w - padL - padR;
      const ph = h - padT - padB;
      const xOf = (i) => padL + (i / (pts.length - 1)) * pw;
      const yOf = (v) => padT + ph - ((v - minV) / Math.max(0.001, maxV - minV)) * ph;

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);

      // Subtle grid lines
      c.strokeStyle = "rgba(208,212,220,0.16)";
      c.lineWidth = 1;
      c.font = "600 12px 'JetBrains Mono', monospace";
      c.fillStyle = "rgba(208,212,220,0.72)";
      for (let g = 0; g <= 3; g++) {
        const gy = padT + (g / 3) * ph;
        const val = U.lerp(maxV, minV, g / 3);
        c.beginPath();
        c.moveTo(padL, gy);
        c.lineTo(w - padR, gy);
        c.stroke();
        c.fillText(`${Math.round(val)}${item.unit || ""}`, 4, gy + 4);
      }

      const drawTo = p * (pts.length - 1);
      const lastFull = Math.floor(drawTo);
      const frac = drawTo - lastFull;
      const accent = item.color || "#E11D2E";

      const coords = [];
      for (let i = 0; i <= lastFull; i++) coords.push([xOf(i), yOf(pts[i])]);
      if (lastFull < pts.length - 1) {
        const x = U.lerp(xOf(lastFull), xOf(lastFull + 1), frac);
        const y = U.lerp(yOf(pts[lastFull]), yOf(pts[lastFull + 1]), frac);
        coords.push([x, y]);
      }

      if (coords.length >= 2) {
        const grad = c.createLinearGradient(0, padT, 0, padT + ph);
        grad.addColorStop(0, "rgba(225,29,46,0.34)");
        grad.addColorStop(1, "rgba(225,29,46,0.0)");
        c.beginPath();
        c.moveTo(coords[0][0], padT + ph);
        coords.forEach(([x, y]) => c.lineTo(x, y));
        c.lineTo(coords[coords.length - 1][0], padT + ph);
        c.closePath();
        c.fillStyle = grad;
        c.fill();

        c.beginPath();
        coords.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
        c.strokeStyle = accent;
        c.lineWidth = 4.5;
        c.lineJoin = "round";
        c.lineCap = "round";
        c.stroke();

        const tip = coords[coords.length - 1];
        c.beginPath();
        c.arc(tip[0], tip[1], 8, 0, Math.PI * 2);
        c.fillStyle = "#FFFFFF";
        c.fill();
        c.strokeStyle = accent;
        c.lineWidth = 4;
        c.stroke();
      }
    },
  });
})();
