/* Plugin: domino_chain (Systems, Comparisons & Mental Models) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "domino_chain",
    name: "Domino Chain",
    category: "systems_metaphors",
    tags: ["domino", "cascade", "contagion", "chain reaction", "cause", "effect"],
    moodAffinity: ["tension", "reveal", "analytical"],
    beatPurpose: ["timeline", "twist", "proof"],
    defaultDuration: 5.0,
    defaultEntry: "slide_in",
    defaultSfx: "stamp_hit",
    defaultSize: [720, 290],
    description: "Row of labeled domino tiles toppling sequentially to visualize cascading causes, crises, or breakthroughs.",
    propsSchema: {
      title: { type: "string", default: "CHAIN REACTION" },
      steps: { type: "array", default: ["SPARK", "DELAY", "PANIC", "FREEZE", "RESET"] },
      accent: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      title: "CASCADE FAILURE",
      steps: ["TRIGGER", "BOTTLENECK", "SHORTAGE", "DEFAULT", "CONTAGION"],
      accent: "#E11D2E",
    },
    mount(ctx) {
      const { item } = ctx;
      const steps = Array.isArray(item.steps) && item.steps.length ? item.steps : ["ONE", "TWO", "THREE", "FOUR"];
      const root = U.el("div", { className: "txe-card txe-domino-card" });
      if (item.accent) root.style.setProperty("--tx-accent", item.accent);
      root.appendChild(U.el("div", { className: "txe-kicker" }, item.title || "CHAIN REACTION"));

      const track = U.el("div", { className: "txe-domino-track" });
      const tiles = steps.slice(0, 7).map((label, idx) => {
        const tile = U.el("div", { className: "txe-domino-tile" });
        if (idx === steps.length - 1 || idx === 0) tile.classList.add("is-key");
        tile.appendChild(U.el("span", { className: "txe-domino-idx" }, String(idx + 1).padStart(2, "0")));
        tile.appendChild(U.el("span", { className: "txe-domino-lbl" }, String(label)));
        track.appendChild(tile);
        return tile;
      });
      root.appendChild(track);
      root.appendChild(U.el("div", { className: "txe-domino-floor" }));
      U.addGrain(root);
      return { node: root, tiles };
    },
    update(ctx, t, state) {
      const enterAt = U.num(ctx.item.enter_at, 0) + 0.3;
      const n = state.tiles.length;
      state.tiles.forEach((tile, idx) => {
        const start = enterAt + idx * 0.34;
        const p = U.outCubic(U.phase(t, start, 0.38));
        const maxDeg = idx === n - 1 ? 82 : 64;
        const deg = maxDeg * p;
        tile.style.transform = `rotate(${deg.toFixed(2)}deg)`;
        tile.classList.toggle("is-fallen", p > 0.72);
      });
    },
  });
})();
