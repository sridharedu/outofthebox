/* Plugin: missing_rung_ladder (Systems & Metaphors) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "missing_rung_ladder",
    name: "Missing Rung Ladder",
    category: "systems_metaphors",
    tags: ["ladder", "gap", "missing", "career", "ai", "metaphor", "steps"],
    moodAffinity: ["reveal", "tension", "analytical"],
    defaultDuration: 5.5,
    defaultEntry: "unroll",
    defaultSfx: "stamp_hit",
    defaultSize: [460, 440],
    description: "Visual career or process ladder where a critical middle rung cracks and drops out on cue.",
    propsSchema: {
      title: { type: "string", default: "BROKEN PIPELINE" },
      rungs: { type: "json", default: [] },
      missing_index: { type: "number", default: 2 },
    },
    sampleProps: {
      title: "THE CAREER LADDER",
      missing_index: 2,
      rungs: ["PRINCIPAL", "SENIOR", "JUNIOR (REMOVED)", "INTERN"],
    },
    mount(ctx) {
      const { item } = ctx;
      const wrap = U.el("div", { className: "ladder-card" });
      wrap.appendChild(U.el("div", { className: "ladder-title" }, item.title || "BROKEN LADDER"));
      const frame = U.el("div", { className: "ladder-frame" });
      frame.append(U.el("div", { className: "ladder-rail rail-l" }), U.el("div", { className: "ladder-rail rail-r" }));
      const rungs = Array.isArray(item.rungs) && item.rungs.length
        ? item.rungs
        : ["TOP", "MIDDLE", "ENTRY (GAP)", "START"];
      const missIdx = Math.max(0, Math.min(rungs.length - 1, Math.round(U.num(item.missing_index, 2))));
      const nodes = rungs.map((label, idx) => {
        const el = U.el("div", { className: `ladder-rung${idx === missIdx ? " is-missing" : ""}` }, String(label));
        frame.appendChild(el);
        return { el, isMissing: idx === missIdx };
      });
      wrap.appendChild(frame);
      U.addGrain(wrap);
      return { node: wrap, nodes };
    },
    update(ctx, t, state) {
      const dropAt = U.num(ctx.item.enter_at, 0) + U.num(ctx.item.drop_at, 1.35);
      const p = U.outCubic(U.phase(t, dropAt, 0.55));
      for (const n of state.nodes) {
        if (!n.isMissing) continue;
        n.el.style.transform = `translateY(${(p * 34).toFixed(1)}px) rotate(${(p * -9).toFixed(2)}deg)`;
        n.el.style.opacity = U.lerp(1, 0.35, p).toFixed(2);
      }
    },
  });
})();
