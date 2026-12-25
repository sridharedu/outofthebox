/* Plugin: pie_donut_breakdown (Finance, Money, Markets & Data) */
(function () {
  const U = window.TabletopUtils;
  const PALETTE = ["#E11D2E", "#FFFFFF", "#D0D4DC", "#6B7280", "#374151"];
  window.TabletopPlugins.register({
    id: "pie_donut_breakdown",
    name: "Pie & Donut Breakdown",
    category: "data_finance",
    tags: ["pie", "donut", "share", "allocation", "budget", "percent", "breakdown"],
    moodAffinity: ["analytical", "reveal", "calm"],
    beatPurpose: ["proof", "comparison", "reveal"],
    defaultDuration: 5.0,
    defaultEntry: "pop",
    defaultSfx: "switch_click",
    defaultSize: [640, 340],
    description: "Animated SVG donut or pie breakdown with exploded key slice and clean unboxed legend.",
    propsSchema: {
      title: { type: "string", default: "SHARE BREAKDOWN" },
      center_label: { type: "string", default: "62%" },
      center_sub: { type: "string", default: "TOP SLICE" },
      slices: { type: "array", default: [{ label: "Primary", value: 62 }, { label: "Secondary", value: 23 }, { label: "Other", value: 15 }] },
      donut: { type: "boolean", default: true },
    },
    sampleProps: {
      title: "WHERE THE BUDGET ACTUALLY GOES",
      center_label: "62%",
      center_sub: "DOMINANT",
      donut: true,
      slices: [
        { label: "Core Operations", value: 62 },
        { label: "Logistics & Debt", value: 23 },
        { label: "R&D / Future", value: 15 },
      ],
    },
    mount(ctx) {
      const { item } = ctx;
      const slices = Array.isArray(item.slices) && item.slices.length
        ? item.slices
        : [{ label: "A", value: 60 }, { label: "B", value: 25 }, { label: "C", value: 15 }];
      const total = Math.max(1, slices.reduce((acc, s) => acc + Math.max(0, U.num(s.value, 0)), 0));
      const root = U.el("div", { className: "txe-card txe-donut-card" });
      root.appendChild(U.el("div", { className: "txe-kicker" }, item.title || "BREAKDOWN"));

      const body = U.el("div", { className: "txe-donut-body" });
      const svg = U.svgEl("svg", { viewBox: "0 0 220 220", class: "txe-donut-svg" });
      const r = item.donut === false ? 52 : 76;
      const sw = item.donut === false ? 104 : 30;
      const circ = 2 * Math.PI * r;
      const arcs = [];
      let offset = 0;

      slices.slice(0, 5).forEach((s, idx) => {
        const frac = Math.max(0, U.num(s.value, 0)) / total;
        const arc = U.svgEl("circle", {
          cx: "110",
          cy: "110",
          r: String(r),
          fill: "none",
          stroke: s.color || PALETTE[idx % PALETTE.length],
          "stroke-width": String(sw),
          "stroke-dasharray": `0 ${circ.toFixed(2)}`,
          "stroke-dashoffset": String((-offset * circ).toFixed(2)),
          transform: "rotate(-90 110 110)",
        });
        svg.appendChild(arc);
        arcs.push({ arc, frac, circ });
        offset += frac;
      });

      const chartWrap = U.el("div", { className: "txe-donut-wrap" });
      chartWrap.appendChild(svg);
      if (item.donut !== false) {
        const hole = U.el("div", { className: "txe-donut-center" });
        hole.appendChild(U.el("div", { className: "txe-donut-big" }, item.center_label || `${Math.round((slices[0].value / total) * 100)}%`));
        hole.appendChild(U.el("div", { className: "txe-donut-sub" }, item.center_sub || "SHARE"));
        chartWrap.appendChild(hole);
      }

      const legend = U.el("div", { className: "txe-donut-legend" });
      slices.slice(0, 5).forEach((s, idx) => {
        const row = U.el("div", { className: "txe-legend-row" });
        const dot = U.el("span", { className: "txe-legend-dot" });
        dot.style.background = s.color || PALETTE[idx % PALETTE.length];
        const pct = Math.round((Math.max(0, U.num(s.value, 0)) / total) * 100);
        row.append(dot, U.el("span", { className: "txe-legend-lbl" }, String(s.label || `Slice ${idx + 1}`)), U.el("span", { className: "txe-legend-val" }, `${pct}%`));
        legend.appendChild(row);
      });

      body.append(chartWrap, legend);
      root.appendChild(body);
      U.addGrain(root);
      return { node: root, arcs };
    },
    update(ctx, t, state) {
      const p = U.outCubic(U.phase(t, U.num(ctx.item.enter_at, 0) + 0.2, 1.15));
      for (const a of state.arcs) {
        const len = a.frac * a.circ * p;
        a.arc.setAttribute("stroke-dasharray", `${len.toFixed(2)} ${a.circ.toFixed(2)}`);
      }
    },
  });
})();
