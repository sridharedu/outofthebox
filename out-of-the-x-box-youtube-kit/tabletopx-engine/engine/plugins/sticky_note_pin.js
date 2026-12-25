/* Plugin: sticky_note_pin (Editorial & Paper) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "sticky_note_pin",
    name: "Sticky Note Pin",
    category: "editorial_paper",
    tags: ["note", "sticky", "pin", "memo", "reminder", "clue"],
    moodAffinity: ["mystery", "calm", "analytical"],
    defaultDuration: 4.0,
    defaultEntry: "tape_down",
    defaultSfx: "paper_slap",
    defaultSize: [340, 340],
    description: "Tactile pinned desk note with glossy pushpin, subtle bottom curl shade, and handwritten-style annotation layout.",
    propsSchema: {
      note: { type: "string", default: "Check who signed page 4 before Friday." },
      kicker: { type: "string", default: "NOTE // 04" },
      tone: { type: "select", options: ["ivory", "amber", "crimson", "charcoal"], default: "ivory" },
    },
    sampleProps: {
      kicker: "FOLLOW THE KEY",
      note: "Why did the transfer pause for 14 minutes before market close?",
      tone: "ivory",
    },
    mount(ctx) {
      const { item } = ctx;
      const tone = item.tone || "ivory";
      const wrap = U.el("div", { className: `sticky-note sticky-${tone}` });
      wrap.appendChild(U.el("div", { className: "sticky-pin", "aria-hidden": "true" }));
      wrap.appendChild(U.el("div", { className: "sticky-kicker" }, item.kicker || "MEMO"));
      wrap.appendChild(U.el("div", { className: "sticky-body" }, item.note || item.text || ""));
      if (item.footer) wrap.appendChild(U.el("div", { className: "sticky-footer" }, item.footer));
      U.addGrain(wrap);
      return { node: wrap };
    },
  });
})();
