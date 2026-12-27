/* Plugin: process_cycle_wheel (Systems, Comparisons & Mental Models) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "process_cycle_wheel",
    name: "Process Cycle Wheel",
    category: "systems_metaphors",
    tags: ["cycle", "loop", "feedback", "spiral", "method", "flywheel", "habit"],
    moodAffinity: ["analytical", "mystery", "calm", "tension"],
    beatPurpose: ["timeline", "proof", "reveal"],
    defaultDuration: 5.5,
    defaultEntry: "pop",
    defaultSfx: "soft_whoosh",
    defaultSize: [600, 380],
    description: "Four-node circular feedback loop visualizing spirals, scientific cycles, economic flywheels, or behavioral habits.",
    propsSchema: {
      title: { type: "string", default: "FEEDBACK LOOP" },
      center_label: { type: "string", default: "LOOP 𝑥" },
      nodes: { type: "array", default: ["TRIGGER", "REACTION", "REWARD", "LOCK-IN"] },
      accent: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      title: "SELF-REINFORCING CYCLE",
      center_label: "SPIRAL 𝑥",
      nodes: ["SHOCK", "SHORTAGE", "HOARDING", "HIGHER SHOCK"],
      accent: "#E11D2E",
    },
    mount(ctx) {
      const { item } = ctx;
      const labels = Array.isArray(item.nodes) && item.nodes.length ? item.nodes.slice(0, 4) : ["ONE", "TWO", "THREE", "FOUR"];
      const root = U.el("div", { className: "txe-card txe-cycle-card" });
      if (item.accent) root.style.setProperty("--tx-accent", item.accent);
      root.appendChild(U.el("div", { className: "txe-kicker" }, item.title || "FEEDBACK CYCLE"));

      const svg = U.svgEl("svg", { viewBox: "0 0 500 310", class: "txe-cycle-svg" });
      const track = U.svgEl("circle", { cx: 250, cy: 155, r: 108, fill: "none", stroke: "rgba(208,212,220,0.22)", "stroke-width": 4 });
      const spinner = U.svgEl("circle", {
        cx: 250, cy: 155, r: 108, fill: "none",
        stroke: "var(--tx-accent, #E11D2E)", "stroke-width": 5,
        "stroke-dasharray": "145 535", "stroke-linecap": "round",
      });
      const center = U.svgEl("text", { x: 250, y: 161, fill: "#FFFFFF", "font-size": 15.5, "font-weight": 800, "font-family": "Archivo, sans-serif", "text-anchor": "middle", "letter-spacing": 0.8 }, item.center_label || "LOOP");
      svg.append(track, spinner, center);

      const coords = [[250, 47], [408, 155], [250, 263], [92, 155]];
      const nodeEls = coords.map(([cx, cy], idx) => {
        const g = U.svgEl("g", {});
        const box = U.svgEl("rect", { x: cx - 59, y: cy - 22, width: 118, height: 44, rx: 4, fill: "#141418", stroke: idx === 0 ? "var(--tx-accent, #E11D2E)" : "#D0D4DC", "stroke-width": 2 });
        const txt = U.svgEl("text", { x: cx, y: cy + 5, fill: "#FFFFFF", "font-size": 12, "font-weight": 700, "font-family": "JetBrains Mono, monospace", "text-anchor": "middle" }, String(labels[idx] || `STEP ${idx + 1}`));
        g.append(box, txt);
        svg.appendChild(g);
        return g;
      });
      root.appendChild(svg);
      U.addGrain(root);
      return { node: root, spinner, nodeEls };
    },
    update(ctx, t, state) {
      const enterAt = U.num(ctx.item.enter_at, 0);
      const elapsed = Math.max(0, t - enterAt);
      const rot = (elapsed * 92) % 360;
      state.spinner.setAttribute("transform", `rotate(${rot.toFixed(1)} 250 155)`);
      state.nodeEls.forEach((g, idx) => {
        const p = U.outCubic(U.phase(t, enterAt + 0.15 + idx * 0.22, 0.35));
        g.style.opacity = p.toFixed(3);
      });
    },
  });
})();
