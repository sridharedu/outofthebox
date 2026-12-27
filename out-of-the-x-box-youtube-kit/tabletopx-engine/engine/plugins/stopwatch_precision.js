/* Plugin: stopwatch_precision (Time & Progression) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "stopwatch_precision",
    name: "Stopwatch Precision",
    category: "time_progression",
    aliases: ["stopwatch"],
    tags: ["stopwatch", "timer", "elapsed", "seconds", "speed", "window"],
    moodAffinity: ["tension", "analytical"],
    defaultDuration: 5.5,
    defaultEntry: "z_drop",
    defaultSfx: "card_thud",
    defaultSize: [300, 330],
    hasOwnShadow: true,
    description: "Analog mechanical stopwatch with sweeping crimson wedge, ticking dial marks, and live digital seconds readout.",
    propsSchema: {
      label: { type: "string", default: "ELAPSED" },
      max_seconds: { type: "number", default: 12 },
      max_angle: { type: "number", default: 270 },
      start_at: { type: "number", default: 0.3 },
      end_at: { type: "number", default: 4.5 },
    },
    sampleProps: {
      label: "WINDOW",
      max_seconds: 14,
      max_angle: 280,
      start_at: 0.3,
      end_at: 4.2,
    },
    mount(ctx) {
      const { item } = ctx;
      const wrap = U.el("div", { className: "stopwatch-card" });
      if (item.whiteBorder !== false) {
        wrap.style.filter = "url(#stickerOutline)";
      }
      const svg = U.svgEl("svg", { viewBox: "0 0 320 350", class: "stopwatch-svg", role: "img", "aria-label": item.label || "Stopwatch" });
      svg.appendChild(U.svgEl("rect", { x: 140, y: 8, width: 40, height: 28, rx: 6, fill: "#b7c4cd", stroke: "#080709", "stroke-width": 5 }));
      svg.appendChild(U.svgEl("rect", { x: 128, y: 30, width: 64, height: 18, rx: 4, fill: "#7a8994", stroke: "#080709", "stroke-width": 4 }));
      svg.appendChild(U.svgEl("rect", { x: 242, y: 52, width: 22, height: 34, rx: 6, fill: "#b7c4cd", stroke: "#080709", "stroke-width": 4, transform: "rotate(38 253 69)" }));
      svg.appendChild(U.svgEl("circle", { cx: 160, cy: 190, r: 136, fill: "#d0d4dc", stroke: "#080709", "stroke-width": 8 }));
      svg.appendChild(U.svgEl("circle", { cx: 160, cy: 190, r: 118, fill: "#FFFFFF", stroke: "#5b6a75", "stroke-width": 4 }));
      const wedge = U.svgEl("path", { d: "M 160 190", fill: item.wedge_color || "rgba(225, 29, 46, 0.34)" });
      svg.appendChild(wedge);
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
        const major = i % 5 === 0;
        const r1 = major ? 94 : 104;
        const r2 = 112;
        svg.appendChild(U.svgEl("line", {
          x1: (160 + Math.cos(a) * r1).toFixed(1),
          y1: (190 + Math.sin(a) * r1).toFixed(1),
          x2: (160 + Math.cos(a) * r2).toFixed(1),
          y2: (190 + Math.sin(a) * r2).toFixed(1),
          stroke: major ? "#080709" : "#6c7680",
          "stroke-width": major ? 4.5 : 2,
          "stroke-linecap": "round",
        }));
      }
      const readout = U.svgEl("text", { x: 160, y: 248, "text-anchor": "middle", fill: "#080709", "font-size": 28, "font-weight": 800, "font-family": "JetBrains Mono, monospace" }, "0.0s");
      const label = U.svgEl("text", { x: 160, y: 140, "text-anchor": "middle", fill: "#525b64", "font-size": 16, "font-weight": 700, "letter-spacing": 2, "font-family": "JetBrains Mono, monospace" }, item.label || "ELAPSED");
      const hand = U.svgEl("line", { x1: 160, y1: 190, x2: 160, y2: 92, stroke: "#E11D2E", "stroke-width": 7, "stroke-linecap": "round" });
      svg.append(readout, label, hand, U.svgEl("circle", { cx: 160, cy: 190, r: 10, fill: "#080709" }));
      wrap.appendChild(svg);
      return { node: wrap, wedge, hand, readout };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const startAt = item.start_at !== undefined ? U.num(item.start_at) : U.num(item.enter_at, 0);
      const endAt = item.end_at !== undefined ? U.num(item.end_at) : startAt + 4.5;
      const p = U.phase(t, startAt, Math.max(0.1, endAt - startAt));
      const maxSec = U.num(item.max_seconds, 12);
      const sweepDeg = U.clamp(p * U.num(item.max_angle, 270), 0, 359.5);
      const rad = ((sweepDeg - 90) * Math.PI) / 180;
      const r = 108;
      const x2 = 160 + Math.cos(rad) * r;
      const y2 = 190 + Math.sin(rad) * r;
      if (sweepDeg > 0.5) {
        state.wedge.setAttribute("d", `M 160 190 L 160 ${190 - r} A ${r} ${r} 0 ${sweepDeg > 180 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`);
      } else {
        state.wedge.setAttribute("d", "M 160 190");
      }
      state.hand.setAttribute("x2", (160 + Math.cos(rad) * 98).toFixed(1));
      state.hand.setAttribute("y2", (190 + Math.sin(rad) * 98).toFixed(1));
      state.readout.textContent = `${(p * maxSec).toFixed(1)}s`;
    },
  });
})();
