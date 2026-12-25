/* Plugin: wallet_slot (Systems & Metaphors — legacy ep02 compatibility) */
(function () {
  const U = window.TabletopUtils;
  const M = () => window.TabletopMotion;
  window.TabletopPlugins.register({
    id: "wallet_slot",
    name: "Wallet Slot Node",
    category: "systems_metaphors",
    tags: ["wallet", "slot", "vault", "account", "balance", "node"],
    moodAffinity: ["analytical", "mystery"],
    defaultDuration: 5.5,
    defaultEntry: "pop",
    defaultSfx: "card_thud",
    defaultSize: [290, 185],
    hasOwnShadow: true,
    description: "Dashed metallic drop zone displaying a live animated account or wallet balance for chapter transfer choreography.",
    propsSchema: {
      label: { type: "string", default: "HOT WALLET" },
      prefix: { type: "string", default: "$" },
      decimals: { type: "number", default: 0 },
      keys: { type: "json", default: [] },
    },
    sampleProps: {
      label: "COLD VAULT",
      prefix: "$",
      decimals: 0,
      keys: [{ t: 0.4, value: 18000 }, { t: 2.6, value: 48000 }],
    },
    mount(ctx) {
      const { item } = ctx;
      const slot = U.el("div", { className: "wallet-slot" });
      slot.appendChild(U.el("div", { className: "wallet-label" }, item.label || "WALLET"));
      const balance = U.el("div", { className: "wallet-balance" }, item.balance || "$0");
      slot.appendChild(balance);
      return { node: slot, balance };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      if (!Array.isArray(item.keys) || !item.keys.length) return;
      const val = M().counterValue(item, t);
      const txt = U.formatNumber(val, item);
      if (state.balance.textContent !== txt) state.balance.textContent = txt;
    },
  });
})();
