/* Plugin: split_versus_card (Systems, Comparisons & Mental Models) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "split_versus_card",
    name: "Split Versus Card",
    category: "systems_metaphors",
    tags: ["versus", "compare", "myth", "fact", "before", "after", "claim", "reality"],
    moodAffinity: ["analytical", "reveal", "tension"],
    beatPurpose: ["comparison", "twist", "reveal"],
    defaultDuration: 4.8,
    defaultEntry: "slide_in",
    defaultSfx: "tape_rip",
    defaultSize: [740, 320],
    description: "High-contrast dual comparison card contrasting Claim vs. Reality, Myth vs. Fact, or Before vs. After.",
    propsSchema: {
      left_kicker: { type: "string", default: "CLAIM" },
      left_title: { type: "string", default: "What Everyone Assumed" },
      left_copy: { type: "string", default: "Surface narrative repeats the headline." },
      right_kicker: { type: "string", default: "REALITY" },
      right_title: { type: "string", default: "The Hidden Variable (x)" },
      right_copy: { type: "string", default: "Primary data tells the opposite story." },
      badge: { type: "string", default: "VS" },
      accent: { type: "string", default: "#E11D2E" },
    },
    sampleProps: {
      left_kicker: "POPULAR MYTH",
      left_title: "MORE SUPPLY = LOWER PRICE",
      left_copy: "Textbook assumption ignores choke points.",
      right_kicker: "REAL MECHANISM",
      right_title: "BOTTLENECK CONTROLS MARGIN",
      right_copy: "One refinery sets the global floor.",
      badge: "VS",
      accent: "#E11D2E",
    },
    mount(ctx) {
      const { item } = ctx;
      const root = U.el("div", { className: "txe-versus-card" });
      if (item.accent) root.style.setProperty("--tx-accent", item.accent);

      const left = U.el("div", { className: "txe-vs-pane txe-vs-left" });
      left.appendChild(U.el("div", { className: "txe-kicker txe-muted" }, item.left_kicker || "BEFORE"));
      left.appendChild(U.el("h3", { className: "txe-vs-title" }, item.left_title || "Surface Story"));
      left.appendChild(U.el("p", { className: "txe-vs-copy" }, item.left_copy || ""));

      const right = U.el("div", { className: "txe-vs-pane txe-vs-right" });
      right.appendChild(U.el("div", { className: "txe-kicker" }, item.right_kicker || "REALITY"));
      right.appendChild(U.el("h3", { className: "txe-vs-title" }, item.right_title || "Hidden Variable"));
      right.appendChild(U.el("p", { className: "txe-vs-copy" }, item.right_copy || ""));

      const divider = U.el("div", { className: "txe-vs-divider" });
      divider.appendChild(U.el("span", { className: "txe-vs-badge" }, item.badge || "VS"));

      root.append(left, right, divider);
      U.addGrain(root);
      return { node: root, left, right, divider };
    },
    update(ctx, t, state) {
      const enterAt = U.num(ctx.item.enter_at, 0);
      const pl = U.outCubic(U.phase(t, enterAt + 0.12, 0.45));
      const pr = U.outCubic(U.phase(t, enterAt + 0.55, 0.52));
      state.left.style.opacity = pl.toFixed(3);
      state.left.style.transform = `translateX(${((1 - pl) * -28).toFixed(1)}px)`;
      state.right.style.opacity = pr.toFixed(3);
      state.right.style.transform = `translateX(${((1 - pr) * 32).toFixed(1)}px)`;
      state.divider.style.opacity = U.clamp(pr * 1.4).toFixed(3);
      state.divider.style.transform = `translate(-50%, -50%) scale(${(0.72 + 0.28 * U.outBack(pr)).toFixed(3)})`;
    },
  });
})();
