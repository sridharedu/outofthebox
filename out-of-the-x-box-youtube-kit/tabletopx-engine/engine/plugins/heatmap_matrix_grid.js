/* Plugin: heatmap_matrix_grid (Data & Finance) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "heatmap_matrix_grid",
    name: "Heatmap Matrix Grid",
    category: "data_finance",
    aliases: ["heatmap_grid"],
    tags: ["heatmap", "matrix", "grid", "states", "intensity"],
    moodAffinity: ["analytical", "reveal"],
    defaultDuration: 5.0,
    defaultEntry: "place",
    defaultSfx: "paper_slap",
    defaultSize: [680, 360],
    description: "Multi-variable color intensity grid for state-by-state or multi-year comparisons.",
    propsSchema: {
      title: { type: "string", default: "RISK INTENSITY MATRIX" },
      rows: { type: "number", default: 4 },
      cols: { type: "number", default: 6 },
    },
    sampleProps: { title: "BANK ALERT DENSITY (2021–2026)", rows: 4, cols: 6 },
    mount(ctx) {
      const { item } = ctx;
      const rows = Math.max(2, Math.min(6, Number(item.rows) || 4));
      const cols = Math.max(2, Math.min(8, Number(item.cols) || 6));
      const card = U.el("div", { className: "paper-card paper-dark" });
      card.style.cssText = "padding:22px 26px;display:flex;flex-direction:column;gap:14px;width:100%;height:100%;box-sizing:border-box;border:1px solid rgba(255,255,255,0.12);";
      card.appendChild(U.el("div", { className: "paper-kicker" }, item.title || "HEATMAP MATRIX"));
      const grid = U.el("div", {});
      grid.style.cssText = `flex:1;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;`;
      const colors = ["#1E293B", "#334155", "#CA8A04", "#EA580C", "#E11D2E"];
      const cells = [];
      for (let i = 0; i < rows * cols; i++) {
        const level = (i * 7 + (i % 3) * 2) % colors.length;
        const c = U.el("div", {});
        c.style.cssText = `background:${colors[level]};border-radius:6px;opacity:0;`;
        grid.appendChild(c);
        cells.push({ el: c, order: i / (rows * cols) });
      }
      card.appendChild(grid);
      U.addGrain(card);
      return { node: card, cells };
    },
    update(ctx, t, state) {
      const p = Math.max(0, Math.min(1, (t - Number(ctx.item.enter_at || 0) - 0.2) / 1.4));
      for (const c of state.cells || []) {
        c.el.style.opacity = p >= c.order * 0.85 ? "1" : "0.1";
      }
    },
  });
})();
