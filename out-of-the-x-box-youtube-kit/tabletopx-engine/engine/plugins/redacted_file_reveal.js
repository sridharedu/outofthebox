/* Plugin: redacted_file_reveal (Editorial & Paper) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "redacted_file_reveal",
    name: "Redacted File Reveal",
    category: "editorial_paper",
    tags: ["redacted", "classified", "leak", "secret", "document", "declassify"],
    moodAffinity: ["mystery", "reveal", "tension"],
    defaultDuration: 5.0,
    defaultEntry: "unroll",
    defaultSfx: "tape_rip",
    defaultSize: [680, 390],
    description: "Classified dossier page with black censor bars that peel back cleanly on cue to expose hidden names or amounts.",
    propsSchema: {
      doc_id: { type: "string", default: "CASE FILE // 09-X" },
      classification: { type: "string", default: "DECLASSIFIED" },
      lines: { type: "json", default: [] },
      reveal_at: { type: "number", default: 1.0 },
    },
    sampleProps: {
      doc_id: "DOSSIER // FILE 408-B",
      classification: "EYES ONLY",
      reveal_at: 1.0,
      lines: [
        { label: "ENTITY", text: "Northstar Clearing Corp", redacted: true },
        { label: "AMOUNT", text: "$142,800,000 USD", redacted: true },
        { label: "STATUS", text: "Unresolved discrepancy", redacted: false },
      ],
    },
    mount(ctx) {
      const { item } = ctx;
      const sheet = U.el("div", { className: "redacted-sheet" });
      const head = U.el("div", { className: "redacted-head" });
      head.appendChild(U.el("span", { className: "redacted-doc-id" }, item.doc_id || "CASE FILE // 01"));
      head.appendChild(U.el("span", { className: "redacted-badge" }, item.classification || "RESTRICTED"));
      sheet.appendChild(head);

      const lines = Array.isArray(item.lines) && item.lines.length
        ? item.lines
        : [
            { label: "SUBJECT", text: "Confidential transfer", redacted: true },
            { label: "VALUE", text: "$12.4 MILLION", redacted: true },
          ];

      const bars = [];
      lines.forEach((ln, idx) => {
        const row = U.el("div", { className: "redacted-row" });
        row.appendChild(U.el("span", { className: "redacted-label" }, ln.label || `LINE ${idx + 1}`));
        const valWrap = U.el("span", { className: "redacted-val-wrap" });
        valWrap.appendChild(U.el("span", { className: "redacted-text" }, ln.text || ""));
        if (ln.redacted !== false) {
          const bar = U.el("span", { className: "redacted-bar", "aria-hidden": "true" });
          valWrap.appendChild(bar);
          bars.push({ bar, idx });
        }
        row.appendChild(valWrap);
        sheet.appendChild(row);
      });
      U.addGrain(sheet);
      return { node: sheet, bars };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const revealAt = U.num(item.enter_at, 0) + U.num(item.reveal_at, 0.95);
      const stagger = U.num(item.reveal_stagger, 0.42);
      state.bars.forEach(({ bar, idx }) => {
        const p = U.outCubic(U.phase(t, revealAt + idx * stagger, 0.42));
        bar.style.transform = `scaleX(${(1 - p).toFixed(4)})`;
        bar.style.opacity = p >= 0.99 ? "0" : "1";
      });
    },
  });
})();
