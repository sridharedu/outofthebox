/* Plugin: org_chart_hierarchy (Systems & Metaphors) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "org_chart_hierarchy",
    name: "Org Chart Hierarchy",
    category: "systems_metaphors",
    aliases: ["org_chart"],
    tags: ["ownership", "hierarchy", "shell", "ministry", "corporate"],
    moodAffinity: ["analytical", "mystery"],
    defaultDuration: 5.0,
    defaultEntry: "place",
    defaultSfx: "paper_slap",
    defaultSize: [700, 360],
    description: "Corporate, ministry, or shell-company ownership tree with animated connector reveal lines.",
    propsSchema: {
      title: { type: "string", default: "OWNERSHIP TREE" },
      root: { type: "string", default: "HOLDING CO." },
      children: { type: "string", default: "SUB A,SUB B,SHELL C" },
    },
    sampleProps: {
      title: "OWNERSHIP TREE",
      root: "PARENT CORP",
      children: "BANK A,MEDIA B,HOLDCO C",
    },
    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "paper-card paper-light" });
      card.style.cssText = "padding:22px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;width:100%;height:100%;box-sizing:border-box;";
      card.appendChild(U.el("div", { className: "paper-kicker" }, item.title || "OWNERSHIP TREE"));

      const rootBox = U.el("div", {}, item.root || "HOLDING CO.");
      rootBox.style.cssText = "padding:12px 26px;background:#111827;color:#FFFFFF;font-weight:800;border-radius:8px;letter-spacing:0.06em;border:2px solid #E11D2E;";
      card.appendChild(rootBox);

      const kids = String(item.children || "SUB A,SUB B,SHELL C").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 4);
      const lineSvg = U.svgEl("svg", { viewBox: "0 0 600 60", width: "100%", height: "60" });
      const lines = kids.map((_, i) => {
        const x = (i + 0.5) * (600 / kids.length);
        const p = U.svgEl("path", { d: `M 300 0 L 300 28 L ${x} 28 L ${x} 60`, fill: "none", stroke: "#E11D2E", "stroke-width": "3" });
        p.setAttribute("stroke-dasharray", "360");
        p.setAttribute("stroke-dashoffset", "360");
        lineSvg.appendChild(p);
        return p;
      });
      card.appendChild(lineSvg);

      const row = U.el("div", {});
      row.style.cssText = "display:flex;gap:16px;justify-content:center;width:100%;";
      const boxes = kids.map((k) => {
        const b = U.el("div", {}, k);
        b.style.cssText = "flex:1;max-width:180px;padding:12px 10px;background:#FFFFFF;border:2px solid #1F2937;border-radius:6px;text-align:center;font-weight:700;color:#111827;font-size:14px;";
        row.appendChild(b);
        return b;
      });
      card.appendChild(row);
      U.addGrain(card);
      return { node: card, lines, boxes };
    },
    update(ctx, t, state) {
      const p = Math.max(0, Math.min(1, (t - Number(ctx.item.enter_at || 0) - 0.3) / 1.1));
      const e = 1 - Math.pow(1 - p, 3);
      for (const ln of state.lines || []) ln.setAttribute("stroke-dashoffset", String((360 * (1 - e)).toFixed(1)));
      (state.boxes || []).forEach((b, i) => {
        const bp = Math.max(0, Math.min(1, (p - i * 0.12) / 0.55));
        b.style.opacity = bp.toFixed(2);
      });
    },
  });
})();
