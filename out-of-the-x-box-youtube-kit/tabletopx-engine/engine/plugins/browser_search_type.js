/* Plugin: browser_search_type (Digital & Social UI) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "browser_search_type",
    name: "Browser Search Type",
    category: "digital_social",
    tags: ["browser", "search", "url", "query", "typing", "web"],
    moodAffinity: ["mystery", "analytical", "calm"],
    defaultDuration: 4.5,
    defaultEntry: "slide_in",
    defaultSfx: "mouse_click",
    defaultSize: [720, 210],
    description: "Minimal dark browser address and search bar typing out a key investigative query character by character.",
    propsSchema: {
      url: { type: "string", default: "search://filings" },
      query: { type: "string", default: "who owns northstar clearing" },
      result_hint: { type: "string", default: "12 matching documents found" },
    },
    sampleProps: {
      url: "archive.public-records.gov",
      query: "beneficial owner filing 2024",
      result_hint: "3 PDF disclosures matched",
    },
    mount(ctx) {
      const { item } = ctx;
      const win = U.el("div", { className: "browser-card" });
      const top = U.el("div", { className: "browser-top" });
      top.append(U.el("span", { className: "terminal-dot" }), U.el("span", { className: "terminal-dot" }), U.el("span", { className: "terminal-dot" }));
      top.appendChild(U.el("span", { className: "browser-url" }, item.url || "records.local"));
      const bar = U.el("div", { className: "browser-search-bar" });
      const typed = U.el("span", { className: "browser-typed" }, "");
      const caret = U.el("span", { className: "browser-caret" }, "|");
      bar.append(typed, caret);
      const hint = U.el("div", { className: "browser-hint" }, item.result_hint || "READY");
      win.append(top, bar, hint);
      U.addGrain(win);
      return { node: win, typed, caret, hint, query: String(item.query || "search query") };
    },
    update(ctx, t, state) {
      const start = U.num(ctx.item.enter_at, 0) + 0.45;
      const dur = Math.max(0.4, U.num(ctx.item.type_duration, 1.9));
      const p = U.phase(t, start, dur);
      const count = Math.round(p * state.query.length);
      state.typed.textContent = state.query.slice(0, count);
      state.caret.style.opacity = Math.floor(t * 2.5) % 2 === 0 ? "1" : "0.15";
      const hp = U.outCubic(U.phase(t, start + dur * 0.85, 0.45));
      state.hint.style.opacity = hp.toFixed(3);
    },
  });
})();
