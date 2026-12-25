/* Plugin: map_coordinate_board (Maps, Timelines, Clocks & Geography) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "map_coordinate_board",
    name: "Map Coordinate Board",
    category: "time_spatial",
    tags: ["map", "geography", "coordinates", "route", "geopolitics", "border", "pin"],
    moodAffinity: ["mystery", "analytical", "tension", "calm"],
    beatPurpose: ["timeline", "proof", "reveal"],
    defaultDuration: 5.5,
    defaultEntry: "unroll",
    defaultSfx: "page_flip",
    defaultSize: [740, 380],
    description: "Stylized vector latitude/longitude intelligence board with great-circle arc, origin/target pins, and shaded region.",
    propsSchema: {
      title: { type: "string", default: "CHOKEPOINT CORRIDOR" },
      origin_label: { type: "string", default: "ORIGIN PORT" },
      dest_label: { type: "string", default: "TARGET HUB" },
      coords: { type: "string", default: "12.58°N · 43.33°E" },
      distance: { type: "string", default: "4,820 KM" },
      accent: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      title: "STRATEGIC CORRIDOR · LIVE TRACE",
      origin_label: "STRAIT ORIGIN",
      dest_label: "GLOBAL HUB",
      coords: "12.58°N · 43.33°E",
      distance: "4,820 KM",
      accent: "#E11D2E",
    },
    mount(ctx) {
      const { item } = ctx;
      const root = U.el("div", { className: "txe-card txe-map-card" });
      if (item.accent) root.style.setProperty("--tx-accent", item.accent);
      const top = U.el("div", { className: "txe-map-top" });
      top.append(
        U.el("div", { className: "txe-kicker" }, item.title || "COORDINATE MAP"),
        U.el("span", { className: "txe-map-coords" }, item.coords || "00.00°N · 00.00°E")
      );
      root.appendChild(top);

      const svg = U.svgEl("svg", { viewBox: "0 0 680 260", class: "txe-map-svg" });
      // Subtle grid + stylized abstract landmass silhouettes
      for (let x = 68; x < 680; x += 68) {
        svg.appendChild(U.svgEl("line", { x1: x, y1: 0, x2: x, y2: 260, stroke: "rgba(208,212,220,0.09)", "stroke-width": 1 }));
      }
      for (let y = 52; y < 260; y += 52) {
        svg.appendChild(U.svgEl("line", { x1: 0, y1: y, x2: 680, y2: y, stroke: "rgba(208,212,220,0.09)", "stroke-width": 1 }));
      }
      svg.appendChild(U.svgEl("path", {
        d: "M42,88 L145,56 L220,92 L205,152 L148,194 L72,175 Z",
        fill: "rgba(208,212,220,0.10)",
        stroke: "rgba(208,212,220,0.34)",
        "stroke-width": 1.5,
      }));
      svg.appendChild(U.svgEl("path", {
        d: "M395,52 L542,40 L630,96 L608,188 L490,210 L420,164 L368,118 Z",
        fill: "rgba(208,212,220,0.10)",
        stroke: "rgba(208,212,220,0.34)",
        "stroke-width": 1.5,
      }));
      const arc = U.svgEl("path", {
        d: "M154,132 Q325,18 518,128",
        fill: "none",
        stroke: "var(--tx-accent, #E11D2E)",
        "stroke-width": 4,
        "stroke-linecap": "round",
      });
      const ring = U.svgEl("circle", { cx: 518, cy: 128, r: 8, fill: "none", stroke: "var(--tx-accent, #E11D2E)", "stroke-width": 2.5 });
      const pinA = U.svgEl("circle", { cx: 154, cy: 132, r: 7, fill: "#FFFFFF", stroke: "#080709", "stroke-width": 2 });
      const pinB = U.svgEl("circle", { cx: 518, cy: 128, r: 8, fill: "var(--tx-accent, #E11D2E)", stroke: "#FFFFFF", "stroke-width": 2 });
      const lblA = U.svgEl("text", { x: 154, y: 162, fill: "#D0D4DC", "font-size": 14, "font-family": "JetBrains Mono, monospace", "text-anchor": "middle" }, item.origin_label || "ORIGIN");
      const lblB = U.svgEl("text", { x: 518, y: 162, fill: "#FFFFFF", "font-size": 14, "font-weight": 700, "font-family": "JetBrains Mono, monospace", "text-anchor": "middle" }, item.dest_label || "TARGET");
      const dist = U.svgEl("text", { x: 336, y: 54, fill: "#FFFFFF", "font-size": 15, "font-weight": 700, "font-family": "JetBrains Mono, monospace", "text-anchor": "middle" }, item.distance || "");
      svg.append(arc, ring, pinA, pinB, lblA, lblB, dist);
      root.appendChild(svg);
      U.addGrain(root);
      return { node: root, arc, ring, length: 460 };
    },
    update(ctx, t, state) {
      const enterAt = U.num(ctx.item.enter_at, 0);
      const p = U.inOutCubic(U.phase(t, enterAt + 0.3, 1.3));
      state.arc.style.strokeDasharray = `${state.length} ${state.length}`;
      state.arc.style.strokeDashoffset = String((state.length * (1 - p)).toFixed(2));
      const pulse = ((t - enterAt) * 0.9) % 1;
      state.ring.setAttribute("r", String((8 + pulse * 30).toFixed(1)));
      state.ring.style.opacity = String(((1 - pulse) * U.clamp(p * 1.6)).toFixed(3));
    },
  });
})();
