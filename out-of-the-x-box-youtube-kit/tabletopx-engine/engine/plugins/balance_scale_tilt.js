/* Plugin: balance_scale_tilt (Systems, Comparisons & Mental Models) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "balance_scale_tilt",
    name: "Balance Scale Tilt",
    category: "systems_metaphors",
    tags: ["balance", "scale", "tradeoff", "risk", "reward", "justice", "compare"],
    moodAffinity: ["analytical", "reveal", "tension"],
    beatPurpose: ["comparison", "twist", "proof"],
    defaultDuration: 5.0,
    defaultEntry: "z_drop",
    defaultSfx: "card_thud",
    defaultSize: [680, 340],
    description: "Weighted mechanical balance beam tipping dynamically toward the dominant force, argument, or incentive.",
    propsSchema: {
      title: { type: "string", default: "INCENTIVE IMBALANCE" },
      left_label: { type: "string", default: "PUBLIC PROMISE" },
      left_value: { type: "number", default: 28 },
      right_label: { type: "string", default: "HIDDEN COST" },
      right_value: { type: "number", default: 76 },
      unit: { type: "string", default: "" },
      accent: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      title: "INCENTIVE IMBALANCE",
      left_label: "SHORT-TERM GAIN",
      left_value: 28,
      right_label: "LONG-TERM RISK",
      right_value: 76,
      accent: "#E11D2E",
    },
    mount(ctx) {
      const { item } = ctx;
      const root = U.el("div", { className: "txe-card txe-scale-card" });
      if (item.accent) root.style.setProperty("--tx-accent", item.accent);
      root.appendChild(U.el("div", { className: "txe-kicker" }, item.title || "TRADE-OFF"));

      const stage = U.el("div", { className: "txe-scale-stage" });
      const pillar = U.el("div", { className: "txe-scale-pillar" });
      const fulcrum = U.el("div", { className: "txe-scale-fulcrum" });
      const beam = U.el("div", { className: "txe-scale-beam" });

      const leftPan = U.el("div", { className: "txe-scale-pan txe-pan-left" });
      leftPan.appendChild(U.el("span", { className: "txe-pan-val" }, `${U.num(item.left_value, 30)}${item.unit || ""}`));
      leftPan.appendChild(U.el("span", { className: "txe-pan-lbl" }, item.left_label || "OPTION A"));

      const rightPan = U.el("div", { className: "txe-scale-pan txe-pan-right" });
      rightPan.appendChild(U.el("span", { className: "txe-pan-val" }, `${U.num(item.right_value, 72)}${item.unit || ""}`));
      rightPan.appendChild(U.el("span", { className: "txe-pan-lbl" }, item.right_label || "OPTION B"));

      beam.append(leftPan, rightPan);
      stage.append(pillar, fulcrum, beam);
      root.appendChild(stage);
      U.addGrain(root);
      return { node: root, beam, leftPan, rightPan };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const l = U.num(item.left_value, 30);
      const r = U.num(item.right_value, 72);
      const diff = (r - l) / Math.max(1, Math.abs(l) + Math.abs(r));
      const targetAngle = U.clamp(diff * 28, -16, 16);
      const p = U.phase(t, U.num(item.enter_at, 0) + 0.35, 1.35);
      const wobble = p > 0 && p < 1 ? Math.sin(p * Math.PI * 3.5) * (1 - p) * 6 : 0;
      const angle = targetAngle * U.outBack(p, 1.1) + wobble;
      state.beam.style.transform = `translate(-50%, -50%) rotate(${angle.toFixed(2)}deg)`;
      state.leftPan.style.transform = `rotate(${(-angle).toFixed(2)}deg)`;
      state.rightPan.style.transform = `rotate(${(-angle).toFixed(2)}deg)`;
    },
  });
})();
