/* Plugin: stat_odometer_counter (Data & Finance) */
(function () {
  const U = window.TabletopUtils;
  const M = () => window.TabletopMotion;
  window.TabletopPlugins.register({
    id: "stat_odometer_counter",
    name: "Stat Odometer Counter",
    category: "data_finance",
    aliases: ["counter"],
    tags: ["number", "money", "counter", "stat", "odometer", "kpi", "currency"],
    moodAffinity: ["analytical", "reveal", "tension"],
    defaultDuration: 4.5,
    defaultEntry: "z_drop",
    defaultSfx: "card_thud",
    defaultSize: [540, 230],
    description: "Torn-paper tabular rolling counter interpolating smoothly across multi-keyframe numeric trajectories with subtle odometer jitter.",
    propsSchema: {
      variant: { type: "select", options: ["dark", "light", "crimson"], default: "dark" },
      label: { type: "string", default: "TOTAL EXPOSURE" },
      prefix: { type: "string", default: "$" },
      suffix: { type: "string", default: "" },
      decimals: { type: "number", default: 0 },
      caption: { type: "string", default: "Audited balance delta" },
      keys: { type: "json", default: [{ t: 0.3, value: 0 }, { t: 2.8, value: 48200000 }] },
    },
    sampleProps: {
      variant: "dark",
      label: "POSITION VALUE",
      prefix: "$",
      decimals: 0,
      caption: "Live mark-to-market drawdown",
      keys: [
        { t: 0.2, value: 10000000 },
        { t: 2.0, value: 6420000 },
        { t: 3.4, value: 1850000 },
      ],
    },
    mount(ctx) {
      const { item, width, height } = ctx;
      const variant = item.variant === "dark" ? "counter-dark" : item.variant === "crimson" ? "counter-crimson" : "counter-light";
      const card = U.el("div", { className: `counter-card ${variant} torn-paper` });
      card.style.setProperty("--torn-points", U.makeTornPolygon(item.id, width, height));
      if (item.label) card.appendChild(U.el("div", { className: "counter-label" }, item.label));
      const readout = U.el("div", { className: "counter-readout" }, U.formatNumber(M().counterValue(item, 0), item));
      card.appendChild(readout);
      if (item.caption) card.appendChild(U.el("div", { className: "counter-caption" }, item.caption));
      U.addGrain(card);
      return { node: card, readout };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const val = M().counterValue(item, t);
      const text = U.formatNumber(val, item);
      if (state.readout.textContent !== text) state.readout.textContent = text;
      const prev = M().counterValue(item, Math.max(0, t - 0.04));
      const moving = Math.abs(val - prev) > 0.05;
      state.readout.style.transform = moving ? `translateY(${(Math.sin(t * 48) * 1.4).toFixed(2)}px)` : "translateY(0)";
    },
  });
})();
