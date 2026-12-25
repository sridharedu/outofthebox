/* Plugin: magnifying_glass_scan (Creator Hooks, Callouts & Transitions) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "magnifying_glass_scan",
    name: "Magnifying Glass Scan",
    category: "hooks_callouts",
    tags: ["lens", "magnify", "zoom", "inspect", "clue", "fine print", "scan"],
    moodAffinity: ["mystery", "analytical", "reveal"],
    beatPurpose: ["proof", "reveal", "twist"],
    defaultDuration: 5.0,
    defaultEntry: "z_drop",
    defaultSfx: "marker_swipe",
    defaultSize: [680, 320],
    description: "Optical inspection lens gliding smoothly across an evidence line, date, or formula to spotlight the hidden clue.",
    propsSchema: {
      header: { type: "string", default: "CLAUSE 14(B) · FINE PRINT" },
      body_text: { type: "string", default: "All obligations transfer silently upon renewal unless challenged within 72 hours." },
      focus_label: { type: "string", default: "HIDDEN TRIGGER" },
      accent: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      header: "EXHIBIT 04 · FOOTNOTE",
      body_text: "Excluded from headline figures: one silent clause shifted 42% of liability onto downstream partners.",
      focus_label: "KEY CLAUSE",
      accent: "#E11D2E",
    },
    mount(ctx) {
      const { item } = ctx;
      const root = U.el("div", { className: "txe-card txe-lens-card" });
      if (item.accent) root.style.setProperty("--tx-accent", item.accent);
      root.appendChild(U.el("div", { className: "txe-kicker" }, item.header || "FINE PRINT"));
      const txt = U.el("p", { className: "txe-lens-text" }, item.body_text || "");
      const line = U.el("div", { className: "txe-lens-lines" });
      root.append(txt, line);

      const lens = U.el("div", { className: "txe-lens-glass" });
      lens.appendChild(U.el("span", { className: "txe-lens-tag" }, item.focus_label || "FOCUS"));
      lens.appendChild(U.el("div", { className: "txe-lens-handle" }));
      root.appendChild(lens);
      U.addGrain(root);
      return { node: root, lens };
    },
    update(ctx, t, state) {
      const enterAt = U.num(ctx.item.enter_at, 0);
      const p = U.inOutCubic(U.phase(t, enterAt + 0.35, 2.2));
      const xPct = 20 + p * 56;
      const yPct = 52 + Math.sin(p * Math.PI) * -10;
      state.lens.style.left = `${xPct.toFixed(2)}%`;
      state.lens.style.top = `${yPct.toFixed(2)}%`;
      state.lens.style.opacity = U.clamp(U.phase(t, enterAt + 0.15, 0.35)).toFixed(3);
    },
  });
})();
