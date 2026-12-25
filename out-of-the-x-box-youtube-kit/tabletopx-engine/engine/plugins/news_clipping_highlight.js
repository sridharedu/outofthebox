/* Plugin: news_clipping_highlight (Editorial & Paper) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "news_clipping_highlight",
    name: "News Clipping Highlight",
    category: "editorial_paper",
    aliases: ["clipping"],
    tags: ["news", "article", "quote", "highlighter", "source", "press"],
    moodAffinity: ["mystery", "analytical", "reveal"],
    defaultDuration: 5.5,
    defaultEntry: "tape_down",
    defaultSfx: "marker_swipe",
    defaultSize: [700, 290],
    bendable: true,
    description: "Editorial newspaper excerpt with source masthead and animated sweeping highlighter bar across key phrases.",
    propsSchema: {
      source: { type: "string", default: "FIELD REPORT // 2026" },
      html: { type: "string", default: "Entry-level tasks: <span data-hl='hl_1'>80% AUTOMATED.</span>" },
      highlight_color: { type: "string", default: "rgba(225, 29, 46, 0.34)" },
      highlight_at: { type: "number", default: 0.7 },
    },
    sampleProps: {
      source: "INVESTIGATIVE BRIEF // Q4",
      html: "Internal filings show <span data-hl='hl_demo'>$48 MILLION VANISHED</span> before the audit closed.",
      highlight_color: "rgba(225, 29, 46, 0.34)",
      highlight_at: 0.75,
    },
    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "clipping-card" });
      card.appendChild(U.el("div", { className: "clip-source" }, item.source || "FIELD REPORT"));
      const copy = U.el("p", { className: "clip-copy" });
      U.addSafeRichText(copy, item.html || item.quote || "");
      card.appendChild(copy);
      // Optional translucent scotch tape corners when taped down
      if ((item.enter && item.enter.style === "tape_down") || item.taped) {
        card.appendChild(U.el("span", { className: "tape-strip tape-tl", "aria-hidden": "true" }));
        card.appendChild(U.el("span", { className: "tape-strip tape-tr", "aria-hidden": "true" }));
      }
      U.addGrain(card);
      const hls = Array.from(card.querySelectorAll("[data-hl]"));
      return { node: card, hls };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      // Only auto-sweep when standalone highlight_at is set or inside previewer without external actions
      if (item.highlight_at !== undefined || item._autoHighlight) {
        const start = U.num(item.enter_at, 0) + U.num(item.highlight_at, 0.65);
        const prog = U.outCubic(U.phase(t, start, U.num(item.highlight_duration, 0.45)));
        const color = item.highlight_color || "rgba(225, 29, 46, 0.34)";
        for (const el of state.hls) {
          el.style.setProperty("--highlight-progress", prog.toFixed(4));
          el.style.setProperty("--highlight-color", color);
        }
      }
    },
  });
})();
