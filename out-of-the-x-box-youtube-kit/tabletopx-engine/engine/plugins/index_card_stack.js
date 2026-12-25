/* Plugin: index_card_stack (Editorial & Paper) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "index_card_stack",
    name: "Index Card Stack",
    category: "editorial_paper",
    tags: ["stack", "cards", "list", "points", "rules", "facts"],
    moodAffinity: ["analytical", "calm", "reveal"],
    defaultDuration: 5.5,
    defaultEntry: "slide_in",
    defaultSfx: "page_flip",
    defaultSize: [600, 380],
    description: "Fanned deck of lined archival index cards dealing into place one by one across the tabletop.",
    propsSchema: {
      heading: { type: "string", default: "3 UNEXPLAINED GAPS" },
      cards: { type: "json", default: [{ code: "01", text: "Missing audit trail" }] },
      stagger: { type: "number", default: 0.48 },
    },
    sampleProps: {
      heading: "THREE RED FLAGS",
      stagger: 0.55,
      cards: [
        { code: "01", text: "Unverified offshore reserve statement" },
        { code: "02", text: "Executive exit 72 hours before freeze" },
        { code: "03", text: "Server logs wiped during maintenance" },
      ],
    },
    mount(ctx) {
      const { item } = ctx;
      const deck = U.el("div", { className: "index-stack-wrap" });
      const cards = Array.isArray(item.cards) && item.cards.length
        ? item.cards
        : [{ code: "01", text: "First evidence point" }, { code: "02", text: "Second evidence point" }];
      const nodes = cards.map((c, idx) => {
        const card = U.el("div", { className: "index-card-sheet" });
        const top = U.el("div", { className: "index-card-top" });
        top.appendChild(U.el("span", { className: "index-card-code" }, c.code || String(idx + 1).padStart(2, "0")));
        top.appendChild(U.el("span", { className: "index-card-head" }, idx === 0 ? (item.heading || "KEY FACTS") : "ARCHIVAL CARD"));
        card.appendChild(top);
        card.appendChild(U.el("div", { className: "index-card-body" }, typeof c === "string" ? c : (c.text || c.headline || "")));
        U.addGrain(card);
        deck.appendChild(card);
        return card;
      });
      return { node: deck, nodes };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const baseAt = U.num(item.enter_at, 0) + 0.12;
      const stagger = Math.max(0.15, U.num(item.stagger, 0.52));
      state.nodes.forEach((node, idx) => {
        const p = U.outCubic(U.phase(t, baseAt + idx * stagger, 0.36));
        const tx = (idx - 1) * 18 * p + (1 - p) * -180;
        const ty = idx * 54 * p + (1 - p) * -28;
        const rot = ((idx % 2 === 0 ? -1 : 1) * (1.2 + idx * 0.7)) * p;
        node.style.opacity = U.clamp(p * 2.2).toFixed(3);
        node.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
        node.style.zIndex = String(idx + 1);
      });
    },
  });
})();
