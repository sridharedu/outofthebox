/* Plugin: underlay_connector_path (Connectors & Callouts) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "underlay_connector_path",
    name: "Underlay Connector Path",
    category: "connectors_callouts",
    tags: ["path", "line", "connector", "branch", "graph", "link"],
    moodAffinity: ["analytical", "calm"],
    defaultDuration: 4.5,
    defaultEntry: "unroll",
    defaultSfx: "marker_swipe",
    defaultSize: [540, 200],
    hasOwnShadow: true,
    description: "Clean multi-stop orthogonal subway connector line routing across the tabletop with glowing active stop nodes.",
    propsSchema: {
      stops: { type: "json", default: [] },
      color: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      stops: ["ORIGIN", "PROXY", "EXCHANGE", "EXIT"],
      color: "#E11D2E",
    },
    mount(ctx) {
      const { item } = ctx;
      const wrap = U.el("div", { className: "underlay-path-wrap" });
      const stops = Array.isArray(item.stops) && item.stops.length ? item.stops : ["A", "B", "C"];
      const lineBg = U.el("div", { className: "upath-bg" });
      const lineFg = U.el("div", { className: "upath-fg" });
      if (item.color) lineFg.style.background = item.color;
      wrap.append(lineBg, lineFg);
      const nodes = stops.map((label, idx) => {
        const pct = stops.length === 1 ? 50 : (idx / (stops.length - 1)) * 100;
        const n = U.el("div", { className: "upath-stop", style: { left: `${pct}%` } });
        n.append(U.el("span", { className: "upath-dot" }), U.el("span", { className: "upath-label" }, String(label)));
        wrap.appendChild(n);
        return { n, thr: stops.length === 1 ? 0 : idx / (stops.length - 1) };
      });
      return { node: wrap, lineFg, nodes };
    },
    update(ctx, t, state) {
      const p = U.outCubic(U.phase(t, U.num(ctx.item.enter_at, 0) + 0.1, 1.4));
      state.lineFg.style.transform = `scaleX(${p.toFixed(4)})`;
      for (const s of state.nodes) s.n.classList.toggle("active", p >= s.thr - 0.02);
    },
  });
})();
