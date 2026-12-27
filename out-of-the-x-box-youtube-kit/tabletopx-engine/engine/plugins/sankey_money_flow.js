/* Plugin: sankey_money_flow (Data & Finance) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "sankey_money_flow",
    name: "Sankey Money Flow",
    category: "data_finance",
    aliases: ["sankey"],
    tags: ["budget", "money", "flow", "tax", "revenue"],
    moodAffinity: ["analytical", "reveal"],
    defaultDuration: 5.5,
    defaultEntry: "unroll",
    defaultSfx: "paper_slap",
    defaultSize: [740, 380],
    description: "Proportional money-flow ribbons where stroke width maps directly to currency amounts (budgets, tax splits, revenue waterfalls).",
    propsSchema: {
      title: { type: "string", default: "REVENUE FLOW" },
      source: { type: "string", default: "₹100 Cr" },
      flows: { type: "string", default: "Ops:45,R&D:30,Tax:25" },
    },
    sampleProps: {
      title: "BUDGET SPLIT",
      source: "₹100 Cr",
      flows: "Infra:45,Tech:30,Debt:25",
    },
    mount(ctx) {
      const { item, width, height } = ctx;
      const card = U.el("div", { className: "paper-card paper-dark" });
      card.style.cssText = "padding:22px 26px;display:flex;flex-direction:column;gap:12px;width:100%;height:100%;box-sizing:border-box;border:1px solid rgba(255,255,255,0.12);";
      card.appendChild(U.el("div", { className: "paper-kicker" }, item.title || "REVENUE FLOW"));

      const svg = U.svgEl("svg", { viewBox: `0 0 ${width - 52} ${height - 96}`, width: "100%", height: "100%" });
      const rawFlows = String(item.flows || "Ops:45,R&D:30,Tax:25").split(",").map((s) => {
        const [label, val] = s.split(":");
        return { label: (label || "Flow").trim(), val: Math.max(1, Number(val) || 10) };
      });
      const total = rawFlows.reduce((a, b) => a + b.val, 0);
      const colors = ["#E11D2E", "#FACC15", "#38BDF8", "#10B981"];
      const H = height - 110;
      const W = width - 52;
      let yCursor = 16;
      const paths = [];
      rawFlows.forEach((f, i) => {
        const band = Math.max(14, (f.val / total) * (H - 32));
        const yMid = yCursor + band / 2;
        const srcY = H / 2;
        const d = `M 90 ${srcY} C ${W * 0.42} ${srcY}, ${W * 0.55} ${yMid}, ${W - 150} ${yMid}`;
        const path = U.svgEl("path", { d, fill: "none", stroke: colors[i % colors.length], "stroke-width": String(band.toFixed(1)), opacity: "0.78", "stroke-linecap": "round" });
        const len = 620;
        path.setAttribute("stroke-dasharray", String(len));
        path.setAttribute("stroke-dashoffset", String(len));
        svg.appendChild(path);
        const lbl = U.svgEl("text", { x: String(W - 138), y: String(yMid + 5), fill: "#F3F4F6", "font-size": "15", "font-weight": "700" });
        lbl.textContent = `${f.label} (${f.val}%)`;
        svg.appendChild(lbl);
        paths.push({ path, len });
        yCursor += band + 10;
      });
      const srcBox = U.svgEl("rect", { x: "6", y: String(H / 2 - 28), width: "86", height: "56", rx: "8", fill: "#1F2937", stroke: "#FACC15", "stroke-width": "2" });
      const srcTxt = U.svgEl("text", { x: "49", y: String(H / 2 + 6), fill: "#FFFFFF", "font-size": "14", "font-weight": "700", "text-anchor": "middle" });
      srcTxt.textContent = item.source || "₹100 Cr";
      svg.append(srcBox, srcTxt);
      card.appendChild(svg);
      U.addGrain(card);
      return { node: card, paths };
    },
    update(ctx, t, state) {
      const p = Math.max(0, Math.min(1, (t - Number(ctx.item.enter_at || 0) - 0.25) / 1.4));
      const e = 1 - Math.pow(1 - p, 3);
      for (const it of state.paths || []) {
        it.path.setAttribute("stroke-dashoffset", String((it.len * (1 - e)).toFixed(1)));
      }
    },
  });
})();
