/* Plugin: quote_monolith_card (News, Legal, Quotes & Evidence) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "quote_monolith_card",
    name: "Quote Monolith Card",
    category: "editorial_paper",
    tags: ["quote", "speech", "testimony", "history", "source", "lower third", "witness"],
    moodAffinity: ["calm", "reveal", "mystery", "tension"],
    beatPurpose: ["proof", "hook", "reveal"],
    defaultDuration: 5.0,
    defaultEntry: "slide_in",
    defaultSfx: "page_flip",
    defaultSize: [760, 290],
    description: "Editorial pull-quote card with oversized quotation glyph, progressive text reveal, and crisp source attribution.",
    propsSchema: {
      quote: { type: "string", default: "The hardest part isn't finding new data. It's noticing the assumption nobody questioned." },
      author: { type: "string", default: "ARCHIVAL BRIEFING" },
      source: { type: "string", default: "Primary Record · 1998" },
      accent: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      quote: "The hardest part isn't finding new data. It's noticing the one assumption nobody questioned.",
      author: "COMMISSION TRANSCRIPT",
      source: "Exhibit 12 · Declassified Record",
      accent: "#E11D2E",
    },
    mount(ctx) {
      const { item } = ctx;
      const root = U.el("div", { className: "txe-card txe-quote-card" });
      if (item.accent) root.style.setProperty("--tx-accent", item.accent);
      const rail = U.el("div", { className: "txe-quote-rail" });
      const glyph = U.el("div", { className: "txe-quote-glyph" }, "“");
      const text = U.el("blockquote", { className: "txe-quote-text" }, item.quote || "");
      const meta = U.el("div", { className: "txe-quote-meta" });
      meta.append(
        U.el("span", { className: "txe-quote-author" }, item.author || "SOURCE"),
        U.el("span", { className: "txe-quote-sep" }, "·"),
        U.el("span", { className: "txe-quote-src" }, item.source || "")
      );
      root.append(rail, glyph, text, meta);
      U.addGrain(root);
      return { node: root, rail, text, meta };
    },
    update(ctx, t, state) {
      const enterAt = U.num(ctx.item.enter_at, 0);
      const pr = U.outCubic(U.phase(t, enterAt + 0.18, 0.95));
      const pt = U.outCubic(U.phase(t, enterAt + 0.42, 1.25));
      const pm = U.outCubic(U.phase(t, enterAt + 0.95, 0.85));
      state.rail.style.transform = `scaleY(${pr.toFixed(3)})`;
      state.text.style.opacity = pt.toFixed(3);
      state.text.style.transform = `translateY(${((1 - pt) * 14).toFixed(1)}px)`;
      state.meta.style.opacity = pm.toFixed(3);
    },
  });
})();
