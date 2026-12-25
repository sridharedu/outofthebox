/* Plugin: receipt_ledger_roll (Digital/Legal/Bills/Logs) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "receipt_ledger_roll",
    name: "Receipt Ledger Roll",
    category: "digital_social",
    tags: ["receipt", "ledger", "invoice", "fees", "clauses", "checklist", "audit", "log"],
    moodAffinity: ["analytical", "reveal", "mystery"],
    beatPurpose: ["proof", "twist", "comparison"],
    defaultDuration: 5.2,
    defaultEntry: "unroll",
    defaultSfx: "paper_slap",
    defaultSize: [460, 400],
    description: "Itemized thermal receipt, audit log, or clause checklist printing line-by-line to expose hidden totals or fees.",
    propsSchema: {
      title: { type: "string", default: "ITEMIZED AUDIT LOG" },
      ref: { type: "string", default: "REF #4082" },
      rows: { type: "array", default: [{ label: "Base Sticker Price", value: "$100" }, { label: "Processing Fee", value: "+$18" }, { label: "Hidden Markup", value: "+$47" }] },
      total_label: { type: "string", default: "TRUE COST" },
      total_value: { type: "string", default: "$165" },
      accent: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      title: "TRUE COST BREAKDOWN",
      ref: "AUDIT #09",
      rows: [
        { label: "Advertised Rate", value: "100" },
        { label: "Middleman Margin", value: "+24" },
        { label: "Silent Surcharge", value: "+39" },
        { label: "Exit Penalty", value: "+19" },
      ],
      total_label: "ACTUAL TOTAL",
      total_value: "182",
      accent: "#E11D2E",
    },
    mount(ctx) {
      const { item } = ctx;
      const root = U.el("div", { className: "txe-receipt-card" });
      if (item.accent) root.style.setProperty("--tx-accent", item.accent);
      root.appendChild(U.el("div", { className: "txe-receipt-head" }, item.title || "AUDIT RECEIPT"));
      root.appendChild(U.el("div", { className: "txe-receipt-ref" }, item.ref || "RECORD #01"));

      const list = U.el("div", { className: "txe-receipt-rows" });
      const rows = (Array.isArray(item.rows) ? item.rows.slice(0, 6) : []).map((r) => {
        const row = U.el("div", { className: "txe-receipt-row" });
        row.append(
          U.el("span", { className: "txe-receipt-lbl" }, String(r.label || "")),
          U.el("span", { className: "txe-receipt-val" }, String(r.value || ""))
        );
        list.appendChild(row);
        return row;
      });
      const total = U.el("div", { className: "txe-receipt-total" });
      total.append(
        U.el("span", {}, item.total_label || "TOTAL"),
        U.el("span", { className: "txe-receipt-total-val" }, item.total_value || "—")
      );
      root.append(list, total);
      U.addGrain(root);
      return { node: root, rows, total };
    },
    update(ctx, t, state) {
      const enterAt = U.num(ctx.item.enter_at, 0);
      state.rows.forEach((row, idx) => {
        const p = U.outCubic(U.phase(t, enterAt + 0.25 + idx * 0.3, 0.3));
        row.style.opacity = p.toFixed(3);
        row.style.transform = `translateY(${((1 - p) * 10).toFixed(1)}px)`;
      });
      const pt = U.outCubic(U.phase(t, enterAt + 0.35 + state.rows.length * 0.3, 0.4));
      state.total.style.opacity = pt.toFixed(3);
    },
  });
})();
