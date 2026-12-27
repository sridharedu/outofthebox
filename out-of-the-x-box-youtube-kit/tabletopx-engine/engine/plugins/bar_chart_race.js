/* Plugin: bar_chart_race (Data & Finance) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "bar_chart_race",
    name: "Bar Chart Race",
    category: "data_finance",
    tags: ["bar", "chart", "ranking", "compare", "race", "growth", "data"],
    moodAffinity: ["analytical", "reveal"],
    defaultDuration: 5.5,
    defaultEntry: "slide_in",
    defaultSfx: "card_thud",
    defaultSize: [740, 390],
    description: "Animated horizontal comparison bars expanding smoothly into position with highlighted crimson leader bar and numeric tags.",
    propsSchema: {
      title: { type: "string", default: "MARKET SHARE (%)" },
      unit: { type: "string", default: "%" },
      decimals: { type: "number", default: 0 },
      bars: { type: "json", default: [] },
    },
    sampleProps: {
      title: "ANNUAL REVENUE ($M)",
      unit: "M",
      prefix: "$",
      bars: [
        { label: "Firm A", value: 94, highlight: true },
        { label: "Firm B", value: 62 },
        { label: "Firm C", value: 41 },
        { label: "Firm D", value: 23 },
      ],
    },
    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "data-card" });
      const head = U.el("div", { className: "data-card-head" });
      head.appendChild(U.el("span", { className: "data-card-title" }, item.title || "COMPARISON"));
      head.appendChild(U.el("span", { className: "data-card-meta" }, item.subtitle || "RANKED"));
      card.appendChild(head);
      const bars = Array.isArray(item.bars) && item.bars.length
        ? item.bars
        : [
            { label: "Alpha", value: 88, highlight: true },
            { label: "Beta", value: 56 },
            { label: "Gamma", value: 34 },
          ];
      const maxVal = Math.max(1, ...bars.map((b) => U.num(b.value, 0)));
      const list = U.el("div", { className: "bar-list" });
      const rows = bars.map((b, idx) => {
        const row = U.el("div", { className: "bar-row" });
        const lbl = U.el("div", { className: "bar-label" }, b.label || `Item ${idx + 1}`);
        const track = U.el("div", { className: "bar-track" });
        const fill = U.el("div", { className: `bar-fill${b.highlight ? " is-hero" : ""}` });
        track.appendChild(fill);
        const val = U.el("div", { className: "bar-val" }, "0");
        row.append(lbl, track, val);
        list.appendChild(row);
        return { fill, val, target: U.num(b.value, 0), maxVal, idx };
      });
      card.appendChild(list);
      U.addGrain(card);
      return { node: card, rows };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const start = U.num(item.enter_at, 0) + 0.25;
      const prefix = item.prefix || "";
      const unit = item.unit || "";
      const dec = Math.max(0, Math.min(3, Math.floor(U.num(item.decimals, 0))));
      state.rows.forEach((r) => {
        const p = U.outCubic(U.phase(t, start + r.idx * 0.16, 0.9));
        const pct = (r.target / r.maxVal) * 100 * p;
        r.fill.style.width = `${pct.toFixed(2)}%`;
        const valNum = r.target * p;
        r.val.textContent = `${prefix}${dec > 0 ? valNum.toFixed(dec) : Math.round(valNum)}${unit}`;
      });
    },
  });
})();
