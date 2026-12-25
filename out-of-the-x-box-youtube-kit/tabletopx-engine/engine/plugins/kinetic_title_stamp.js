/* Plugin: kinetic_title_stamp (Creator Hooks, Callouts & Transitions) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "kinetic_title_stamp",
    name: "Kinetic Title Stamp",
    category: "hooks_callouts",
    tags: ["hook", "chapter", "title", "kinetic", "x variable", "transition", "stamp"],
    moodAffinity: ["tension", "reveal", "mystery", "calm"],
    beatPurpose: ["hook", "transition", "reveal"],
    defaultDuration: 4.0,
    defaultEntry: "stamp",
    defaultSfx: "chapter_stinger",
    defaultSize: [820, 290],
    hasOwnShadow: true,
    description: "Bold editorial chapter opener, thesis statement, or signature italic-x variable reveal with animated underline sweep.",
    propsSchema: {
      chapter_num: { type: "string", default: "CHAPTER 01" },
      headline: { type: "string", default: "THE HIDDEN VARIABLE" },
      highlight_x: { type: "string", default: "𝑥" },
      subtitle: { type: "string", default: "Look one layer deeper than the headline." },
      accent: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      chapter_num: "CHAPTER 01 · THE HOOK",
      headline: "FIND THE HIDDEN",
      highlight_x: "𝑥",
      subtitle: "Every ordinary story hides one lever everyone misses.",
      accent: "#E11D2E",
    },
    mount(ctx) {
      const { item } = ctx;
      const root = U.el("div", { className: "txe-kinetic-wrap" });
      if (item.accent) root.style.setProperty("--tx-accent", item.accent);
      const kicker = U.el("div", { className: "txe-kinetic-kicker" }, item.chapter_num || "OUT OF THE X BOX");
      const row = U.el("div", { className: "txe-kinetic-row" });
      const head = U.el("h1", { className: "txe-kinetic-head" }, item.headline || "THE BIG QUESTION");
      row.appendChild(head);
      if (item.highlight_x) {
        row.appendChild(U.el("span", { className: "txe-kinetic-x" }, item.highlight_x));
      }
      const bar = U.el("div", { className: "txe-kinetic-bar" });
      const sub = U.el("p", { className: "txe-kinetic-sub" }, item.subtitle || "");
      root.append(kicker, row, bar, sub);
      return { node: root, head, bar, sub };
    },
    update(ctx, t, state) {
      const enterAt = U.num(ctx.item.enter_at, 0);
      const p1 = U.outCubic(U.phase(t, enterAt + 0.08, 0.42));
      const p2 = U.outCubic(U.phase(t, enterAt + 0.32, 0.55));
      const p3 = U.outCubic(U.phase(t, enterAt + 0.58, 0.4));
      state.head.style.letterSpacing = `${(-0.04 + (1 - p1) * 0.14).toFixed(4)}em`;
      state.bar.style.transform = `scaleX(${p2.toFixed(3)})`;
      state.sub.style.opacity = p3.toFixed(3);
      state.sub.style.transform = `translateY(${((1 - p3) * 14).toFixed(1)}px)`;
    },
  });
})();
