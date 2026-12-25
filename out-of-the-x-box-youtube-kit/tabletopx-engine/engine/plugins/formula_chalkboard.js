/* Plugin: formula_chalkboard (News, Legal, Science & Evidence) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "formula_chalkboard",
    name: "Formula Chalkboard",
    category: "editorial_paper",
    tags: ["equation", "formula", "math", "science", "proof", "law", "x variable"],
    moodAffinity: ["analytical", "reveal", "calm"],
    beatPurpose: ["proof", "reveal", "comparison"],
    defaultDuration: 5.2,
    defaultEntry: "z_drop",
    defaultSfx: "marker_swipe",
    defaultSize: [700, 310],
    description: "Matte obsidian derivation slate revealing a formula, identity, or hidden-variable (x) proof step by step.",
    propsSchema: {
      title: { type: "string", default: "HIDDEN VARIABLE FORMULA" },
      equation: { type: "string", default: "OUTCOME = EFFORT × 𝑥" },
      steps: { type: "array", default: ["1. Baseline stays constant", "2. 𝑥 amplifies every unit", "3. Small shift changes the curve"] },
      accent: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      title: "FIRST-PRINCIPLES EQUATION",
      equation: "OUTCOME = SIGNAL ÷ (NOISE × 𝑥)",
      steps: [
        "01  Hold inputs constant across both cases",
        "02  Isolate the hidden multiplier (𝑥)",
        "03  Watch the outcome diverge sharply",
      ],
      accent: "#E11D2E",
    },
    mount(ctx) {
      const { item } = ctx;
      const root = U.el("div", { className: "txe-card txe-formula-card" });
      if (item.accent) root.style.setProperty("--tx-accent", item.accent);
      root.appendChild(U.el("div", { className: "txe-kicker" }, item.title || "EQUATION"));
      const eq = U.el("div", { className: "txe-formula-eq" }, item.equation || "Y = f(𝑥)");
      const stepsWrap = U.el("div", { className: "txe-formula-steps" });
      const steps = Array.isArray(item.steps) ? item.steps.slice(0, 4) : [];
      const rows = steps.map((line) => {
        const r = U.el("div", { className: "txe-formula-row" }, String(line));
        stepsWrap.appendChild(r);
        return r;
      });
      root.append(eq, stepsWrap);
      U.addGrain(root);
      return { node: root, eq, rows };
    },
    update(ctx, t, state) {
      const enterAt = U.num(ctx.item.enter_at, 0);
      const pe = U.outCubic(U.phase(t, enterAt + 0.15, 0.6));
      state.eq.style.opacity = pe.toFixed(3);
      state.eq.style.transform = `translateY(${((1 - pe) * 12).toFixed(1)}px)`;
      state.rows.forEach((row, idx) => {
        const p = U.outCubic(U.phase(t, enterAt + 0.7 + idx * 0.38, 0.45));
        row.style.opacity = p.toFixed(3);
        row.style.transform = `translateX(${((1 - p) * -14).toFixed(1)}px)`;
      });
    },
  });
})();
