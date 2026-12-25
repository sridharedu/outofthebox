/* Plugin: venn_overlap_diagram (Systems, Comparisons & Mental Models) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "venn_overlap_diagram",
    name: "Venn Overlap Diagram",
    category: "systems_metaphors",
    tags: ["venn", "overlap", "intersection", "incentive", "conflict", "logic", "model"],
    moodAffinity: ["analytical", "reveal", "mystery"],
    beatPurpose: ["comparison", "reveal", "proof"],
    defaultDuration: 5.0,
    defaultEntry: "pop",
    defaultSfx: "soft_whoosh",
    defaultSize: [680, 350],
    description: "Two translucent circles gliding together to spotlight the exact shared conflict, zone, or hidden variable (x).",
    propsSchema: {
      title: { type: "string", default: "WHERE BOTH SYSTEMS COLLIDE" },
      left_label: { type: "string", default: "INCENTIVE A" },
      right_label: { type: "string", default: "RULE B" },
      center_label: { type: "string", default: "THE 𝑥" },
      accent: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      title: "THE HIDDEN INTERSECTION",
      left_label: "POLICY INTENT",
      right_label: "REAL INCENTIVE",
      center_label: "𝑥 ZONE",
      accent: "#E11D2E",
    },
    mount(ctx) {
      const { item } = ctx;
      const root = U.el("div", { className: "txe-card txe-venn-card" });
      if (item.accent) root.style.setProperty("--tx-accent", item.accent);
      root.appendChild(U.el("div", { className: "txe-kicker" }, item.title || "OVERLAP MODEL"));

      const svg = U.svgEl("svg", { viewBox: "0 0 600 250", class: "txe-venn-svg" });
      const leftC = U.svgEl("circle", { cx: 210, cy: 125, r: 96, fill: "rgba(255,255,255,0.08)", stroke: "#FFFFFF", "stroke-width": 2.5 });
      const rightC = U.svgEl("circle", { cx: 390, cy: 125, r: 96, fill: "rgba(225,29,46,0.12)", stroke: "var(--tx-accent, #E11D2E)", "stroke-width": 2.5 });
      const core = U.svgEl("ellipse", { cx: 300, cy: 125, rx: 38, ry: 72, fill: "rgba(225,29,46,0.34)" });
      const lblL = U.svgEl("text", { x: 165, y: 129, fill: "#FFFFFF", "font-size": 16, "font-weight": 700, "font-family": "Archivo, sans-serif", "text-anchor": "middle" }, item.left_label || "SYSTEM A");
      const lblR = U.svgEl("text", { x: 435, y: 129, fill: "#FFFFFF", "font-size": 16, "font-weight": 700, "font-family": "Archivo, sans-serif", "text-anchor": "middle" }, item.right_label || "SYSTEM B");
      const lblC = U.svgEl("text", { x: 300, y: 131, fill: "#FFFFFF", "font-size": 18, "font-weight": 900, "font-family": "JetBrains Mono, monospace", "text-anchor": "middle" }, item.center_label || "𝑥");
      svg.append(leftC, rightC, core, lblL, lblR, lblC);
      root.appendChild(svg);
      U.addGrain(root);
      return { node: root, leftC, rightC, core, lblL, lblR, lblC };
    },
    update(ctx, t, state) {
      const enterAt = U.num(ctx.item.enter_at, 0);
      const p = U.inOutCubic(U.phase(t, enterAt + 0.25, 0.95));
      const lx = U.lerp(165, 240, p);
      const rx = U.lerp(435, 360, p);
      state.leftC.setAttribute("cx", lx.toFixed(1));
      state.rightC.setAttribute("cx", rx.toFixed(1));
      state.lblL.setAttribute("x", (lx - 42).toFixed(1));
      state.lblR.setAttribute("x", (rx + 42).toFixed(1));
      const pc = U.clamp((p - 0.55) / 0.45);
      state.core.style.opacity = pc.toFixed(3);
      state.lblC.style.opacity = pc.toFixed(3);
    },
  });
})();
