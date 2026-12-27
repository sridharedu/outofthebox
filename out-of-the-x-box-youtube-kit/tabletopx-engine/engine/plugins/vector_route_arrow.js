/* Plugin: vector_route_arrow (Connectors & Callouts) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "vector_route_arrow",
    name: "Vector Route Arrow",
    category: "connectors_callouts",
    tags: ["arrow", "direction", "route", "pointer", "curve", "flow"],
    moodAffinity: ["analytical", "reveal", "tension"],
    defaultDuration: 3.5,
    defaultEntry: "unroll",
    defaultSfx: "marker_swipe",
    defaultSize: [520, 180],
    hasOwnShadow: true,
    description: "Curved hand-drafted SVG arrow with animated stroke draw and directional head pointing between two beats.",
    propsSchema: {
      label: { type: "string", default: "FLOW SHIFT" },
      dashed: { type: "boolean", default: true },
      color: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      label: "NEXT STEP",
      dashed: false,
      color: "#E11D2E",
    },
    mount(ctx) {
      const { item, width, height } = ctx;
      const wrap = U.el("div", { className: "vector-arrow-wrap" });
      const svg = U.svgEl("svg", { viewBox: `0 0 ${width} ${height}`, class: "connector-svg" });
      const defs = U.svgEl("defs");
      const mId = `va_head_${U.safeId(item.id)}`;
      const color = item.color || "#E11D2E";
      const marker = U.svgEl("marker", { id: mId, viewBox: "0 0 12 12", refX: 10, refY: 6, markerWidth: 12, markerHeight: 12, orient: "auto" });
      marker.appendChild(U.svgEl("path", { d: "M 0 1 L 11 6 L 0 11 z", fill: color }));
      defs.appendChild(marker);
      svg.appendChild(defs);
      const d = item.d || `M 32 ${height * 0.72} C ${width * 0.34} ${height * 0.08}, ${width * 0.66} ${height * 0.16}, ${width - 42} ${height * 0.66}`;
      const path = U.svgEl("path", { d, fill: "none", stroke: color, "stroke-width": 8, "stroke-linecap": "round", "marker-end": `url(#${mId})` });
      svg.appendChild(path);
      wrap.appendChild(svg);
      if (item.label) {
        wrap.appendChild(U.el("div", { className: "arrow-badge" }, item.label));
      }
      const len = Math.max(400, width * 1.35);
      path.style.strokeDasharray = item.dashed ? "18 12" : `${len} ${len}`;
      return { node: wrap, path, len, dashed: Boolean(item.dashed) };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const dur = Math.max(0.4, U.num(item.draw_duration, 1.45));
      const p = U.inOutCubic(U.phase(t, U.num(item.enter_at, 0) + 0.15, dur));
      if (state.dashed) {
        state.path.style.opacity = U.clamp(p * 1.4).toFixed(3);
        state.path.style.strokeDashoffset = (-(t * 42)).toFixed(1);
      } else {
        state.path.style.strokeDashoffset = (state.len * (1 - p)).toFixed(1);
      }
    },
  });
})();
