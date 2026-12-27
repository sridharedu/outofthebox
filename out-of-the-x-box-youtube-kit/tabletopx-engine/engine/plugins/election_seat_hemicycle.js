/* Plugin: election_seat_hemicycle (Data & Finance) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "election_seat_hemicycle",
    name: "Election Seat Hemicycle",
    category: "data_finance",
    aliases: ["hemicycle"],
    tags: ["parliament", "election", "seats", "majority", "politics"],
    moodAffinity: ["analytical", "reveal"],
    defaultDuration: 5.0,
    defaultEntry: "place",
    defaultSfx: "paper_slap",
    defaultSize: [680, 360],
    description: "Parliament / State Assembly semicircular seat chart with animated majority threshold line.",
    propsSchema: {
      title: { type: "string", default: "ASSEMBLY SEATS" },
      majorityLabel: { type: "string", default: "MAJORITY: 272" },
    },
    sampleProps: {
      title: "PARLIAMENT SEATS",
      majorityLabel: "MAJORITY: 272",
    },
    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "paper-card paper-dark" });
      card.style.cssText = "padding:20px 24px;display:flex;flex-direction:column;align-items:center;width:100%;height:100%;box-sizing:border-box;border:1px solid rgba(255,255,255,0.12);";
      card.appendChild(U.el("div", { className: "paper-kicker" }, item.title || "ASSEMBLY SEATS"));

      const svg = U.svgEl("svg", { viewBox: "0 0 560 270", width: "100%", height: "250" });
      const dots = [];
      const rings = [110, 145, 180, 215];
      const palette = ["#FACC15", "#FACC15", "#E11D2E", "#38BDF8", "#6B7280"];
      let idx = 0;
      rings.forEach((r, ri) => {
        const count = 14 + ri * 5;
        for (let i = 0; i < count; i++) {
          const a = Math.PI - (i / (count - 1)) * Math.PI;
          const cx = 280 + Math.cos(a) * r;
          const cy = 248 - Math.sin(a) * r;
          const c = U.svgEl("circle", { cx: cx.toFixed(1), cy: cy.toFixed(1), r: "8.5", fill: palette[Math.min(palette.length - 1, Math.floor((i / count) * palette.length))], opacity: "0" });
          svg.appendChild(c);
          dots.push({ el: c, order: idx++ / 90 });
        }
      });
      const maj = U.svgEl("line", { x1: "280", y1: "16", x2: "280", y2: "252", stroke: "#FFFFFF", "stroke-width": "2.5", "stroke-dasharray": "6 6" });
      const majTxt = U.svgEl("text", { x: "280", y: "265", fill: "#FACC15", "font-size": "13", "font-weight": "800", "text-anchor": "middle" });
      majTxt.textContent = item.majorityLabel || "MAJORITY: 272";
      svg.append(maj, majTxt);
      card.appendChild(svg);
      U.addGrain(card);
      return { node: card, dots };
    },
    update(ctx, t, state) {
      const p = Math.max(0, Math.min(1, (t - Number(ctx.item.enter_at || 0) - 0.2) / 1.5));
      for (const d of state.dots || []) {
        d.el.setAttribute("opacity", p >= d.order * 0.75 ? "1" : "0.12");
      }
    },
  });
})();
