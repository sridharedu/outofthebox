/* Plugin: gauge_dial_meter (Creator Hooks, Callouts & Transitions) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "gauge_dial_meter",
    name: "Gauge Dial Meter",
    category: "hooks_callouts",
    tags: ["gauge", "meter", "dial", "risk", "pressure", "redline", "confidence", "speedometer"],
    moodAffinity: ["tension", "reveal", "analytical"],
    beatPurpose: ["hook", "proof", "twist"],
    defaultDuration: 4.5,
    defaultEntry: "z_drop",
    defaultSfx: "switch_click",
    defaultSize: [520, 320],
    description: "Analog semicircular meter whose needle sweeps deterministically from baseline into caution or crimson redline.",
    propsSchema: {
      title: { type: "string", default: "SYSTEM PRESSURE INDEX" },
      value: { type: "number", default: 84 },
      max: { type: "number", default: 100 },
      unit: { type: "string", default: "%" },
      status_text: { type: "string", default: "CRITICAL THRESHOLD" },
      accent: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      title: "SYSTEMIC STRESS LEVEL",
      value: 84,
      max: 100,
      unit: "%",
      status_text: "CRITICAL ZONE",
      accent: "#E11D2E",
    },
    mount(ctx) {
      const { item } = ctx;
      const root = U.el("div", { className: "txe-card txe-gauge-card" });
      if (item.accent) root.style.setProperty("--tx-accent", item.accent);
      root.appendChild(U.el("div", { className: "txe-kicker" }, item.title || "RISK GAUGE"));

      const svg = U.svgEl("svg", { viewBox: "0 0 360 190", class: "txe-gauge-svg" });
      svg.appendChild(U.svgEl("path", { d: "M40,170 A140,140 0 0,1 320,170", fill: "none", stroke: "rgba(208,212,220,0.20)", "stroke-width": 22, "stroke-linecap": "butt" }));
      const arcFill = U.svgEl("path", { d: "M40,170 A140,140 0 0,1 320,170", fill: "none", stroke: "var(--tx-accent, #E11D2E)", "stroke-width": 22 });
      const needle = U.svgEl("g", { transform: "rotate(-90 180 170)" });
      needle.appendChild(U.svgEl("line", { x1: 180, y1: 170, x2: 180, y2: 52, stroke: "#FFFFFF", "stroke-width": 5, "stroke-linecap": "round" }));
      needle.appendChild(U.svgEl("circle", { cx: 180, cy: 170, r: 12, fill: "var(--tx-accent, #E11D2E)", stroke: "#FFFFFF", "stroke-width": 3 }));
      svg.append(arcFill, needle);

      const readout = U.el("div", { className: "txe-gauge-readout" });
      const valEl = U.el("span", { className: "txe-gauge-val" }, "0");
      const statusEl = U.el("span", { className: "txe-gauge-status" }, item.status_text || "");
      readout.append(valEl, statusEl);
      root.append(svg, readout);
      U.addGrain(root);
      return { node: root, arcFill, needle, valEl, arcLen: Math.PI * 140 };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const max = Math.max(1, U.num(item.max, 100));
      const target = U.clamp(U.num(item.value, 75), 0, max);
      const frac = target / max;
      const p = U.outBack(U.phase(t, U.num(item.enter_at, 0) + 0.25, 1.15), 1.05);
      const curFrac = U.clamp(frac * p, 0, 1);
      const deg = -90 + curFrac * 180;
      state.needle.setAttribute("transform", `rotate(${deg.toFixed(2)} 180 170)`);
      state.arcFill.setAttribute("stroke-dasharray", `${(state.arcLen * curFrac).toFixed(1)} ${state.arcLen.toFixed(1)}`);
      state.valEl.textContent = `${Math.round(target * U.clamp(p))}${item.unit || ""}`;
    },
  });
})();
