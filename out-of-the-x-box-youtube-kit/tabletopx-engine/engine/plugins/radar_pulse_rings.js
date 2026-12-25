/* Plugin: radar_pulse_rings (Systems & Metaphors) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "radar_pulse_rings",
    name: "Radar Pulse Rings",
    category: "systems_metaphors",
    tags: ["radar", "pulse", "rings", "scan", "signal", "alert", "sonar"],
    moodAffinity: ["mystery", "tension"],
    defaultDuration: 5.0,
    defaultEntry: "z_drop",
    defaultSfx: "soft_whoosh",
    defaultSize: [340, 340],
    hasOwnShadow: true,
    description: "Sweeping investigative radar scope emitting concentric crimson sonar rings around a detected anomaly.",
    propsSchema: {
      label: { type: "string", default: "SIGNAL DETECTED" },
    },
    sampleProps: {
      label: "ANOMALY FOUND",
    },
    mount(ctx) {
      const { item } = ctx;
      const wrap = U.el("div", { className: "radar-wrap" });
      const svg = U.svgEl("svg", { viewBox: "0 0 320 320", class: "radar-svg" });
      svg.appendChild(U.svgEl("circle", { cx: 160, cy: 160, r: 142, fill: "rgba(20,20,24,0.88)", stroke: "rgba(208,212,220,0.32)", "stroke-width": 3 }));
      [48, 96, 138].forEach((r) => svg.appendChild(U.svgEl("circle", { cx: 160, cy: 160, r, fill: "none", stroke: "rgba(208,212,220,0.16)", "stroke-width": 1.5 })));
      svg.appendChild(U.svgEl("line", { x1: 18, y1: 160, x2: 302, y2: 160, stroke: "rgba(208,212,220,0.16)", "stroke-width": 1.5 }));
      svg.appendChild(U.svgEl("line", { x1: 160, y1: 18, x2: 160, y2: 302, stroke: "rgba(208,212,220,0.16)", "stroke-width": 1.5 }));
      const sweep = U.svgEl("path", { d: "M 160 160 L 160 22 A 138 138 0 0 1 256 62 Z", fill: "rgba(225,29,46,0.28)" });
      const ping = U.svgEl("circle", { cx: 214, cy: 108, r: 8, fill: "#E11D2E" });
      const pingRing = U.svgEl("circle", { cx: 214, cy: 108, r: 10, fill: "none", stroke: "#E11D2E", "stroke-width": 3 });
      svg.append(sweep, pingRing, ping);
      wrap.appendChild(svg);
      wrap.appendChild(U.el("div", { className: "radar-label" }, item.label || "SCANNING"));
      return { node: wrap, sweep, pingRing };
    },
    update(_ctx, t, state) {
      const deg = (t * 115) % 360;
      state.sweep.setAttribute("transform", `rotate(${deg.toFixed(1)} 160 160)`);
      const p = (t * 0.9) % 1;
      state.pingRing.setAttribute("r", (8 + p * 28).toFixed(1));
      state.pingRing.setAttribute("opacity", (1 - p).toFixed(2));
    },
  });
})();
