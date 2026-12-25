/* Plugin: funnel_pyramid_model (Systems, Comparisons & Mental Models) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "funnel_pyramid_model",
    name: "Funnel & Pyramid Model",
    category: "systems_metaphors",
    tags: ["funnel", "pyramid", "hierarchy", "dropoff", "tiers", "layers", "filter"],
    moodAffinity: ["analytical", "reveal", "calm"],
    beatPurpose: ["proof", "comparison", "reveal"],
    defaultDuration: 5.0,
    defaultEntry: "z_drop",
    defaultSfx: "card_thud",
    defaultSize: [680, 350],
    description: "Multi-tier narrowing funnel or rising hierarchy pyramid showing drop-off, leverage, or structural strata.",
    propsSchema: {
      title: { type: "string", default: "SELECTION FUNNEL" },
      mode: { type: "select", options: ["funnel", "pyramid"], default: "funnel" },
      tiers: { type: "array", default: [{ label: "TOTAL POOL", value: "100%" }, { label: "ELIGIBLE", value: "42%" }, { label: "SURVIVORS", value: "11%" }, { label: "WINNERS", value: "2%" }] },
      accent: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      title: "WHERE 98% DISAPPEAR",
      mode: "funnel",
      tiers: [
        { label: "INITIAL INPUT", value: "100%" },
        { label: "PASS FIRST GATE", value: "46%" },
        { label: "SURVIVE BOTTLENECK", value: "14%" },
        { label: "FINAL OUTCOME", value: "2%" },
      ],
      accent: "#E11D2E",
    },
    mount(ctx) {
      const { item } = ctx;
      const isPyramid = item.mode === "pyramid";
      const tiers = Array.isArray(item.tiers) && item.tiers.length
        ? item.tiers.slice(0, 5)
        : [{ label: "TOP", value: "100%" }, { label: "MID", value: "40%" }, { label: "BASE", value: "8%" }];
      const root = U.el("div", { className: "txe-card txe-funnel-card" });
      if (item.accent) root.style.setProperty("--tx-accent", item.accent);
      root.appendChild(U.el("div", { className: "txe-kicker" }, item.title || (isPyramid ? "PYRAMID MODEL" : "FUNNEL MODEL")));

      const wrap = U.el("div", { className: "txe-funnel-wrap" });
      const count = tiers.length;
      const nodes = tiers.map((tier, idx) => {
        const frac = count === 1 ? 1 : idx / (count - 1);
        const wPct = isPyramid ? 42 + frac * 58 : 100 - frac * 58;
        const bar = U.el("div", { className: `txe-funnel-tier${idx === (isPyramid ? 0 : count - 1) ? " is-hot" : ""}` });
        bar.style.width = `${wPct.toFixed(1)}%`;
        bar.append(
          U.el("span", { className: "txe-funnel-lbl" }, String(tier.label || `TIER ${idx + 1}`)),
          U.el("span", { className: "txe-funnel-val" }, String(tier.value || ""))
        );
        wrap.appendChild(bar);
        return bar;
      });
      root.appendChild(wrap);
      U.addGrain(root);
      return { node: root, nodes };
    },
    update(ctx, t, state) {
      const enterAt = U.num(ctx.item.enter_at, 0);
      state.nodes.forEach((bar, idx) => {
        const p = U.outCubic(U.phase(t, enterAt + 0.18 + idx * 0.24, 0.42));
        bar.style.opacity = p.toFixed(3);
        bar.style.transform = `scaleX(${(0.7 + 0.3 * p).toFixed(3)})`;
      });
    },
  });
})();
