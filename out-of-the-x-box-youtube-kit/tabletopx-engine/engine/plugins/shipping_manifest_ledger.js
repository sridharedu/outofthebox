/* Plugin: shipping_manifest_ledger (Time & Spatial) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "shipping_manifest_ledger",
    name: "Shipping Manifest Ledger",
    category: "time_spatial",
    aliases: ["cargo_manifest"],
    tags: ["shipping", "trade", "cargo", "geopolitics", "manifest"],
    moodAffinity: ["analytical", "mystery"],
    defaultDuration: 5.0,
    defaultEntry: "unroll",
    defaultSfx: "paper_slap",
    defaultSize: [720, 340],
    description: "Trade/geopolitics cargo manifest with origin/destination codes, tonnage, and chokepoint alert flags.",
    propsSchema: {
      title: { type: "string", default: "MARITIME MANIFEST // 2026" },
      route: { type: "string", default: "INMAA → NLRTM" },
      tonnage: { type: "string", default: "142,000 MT" },
      flag: { type: "string", default: "CHOKEPOINT: SUEZ" },
    },
    sampleProps: {
      title: "CARGO MANIFEST // RED SEA",
      route: "INBOM → DEHAM",
      tonnage: "98,400 MT",
      flag: "ALERT: REROUTED",
    },
    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "paper-card paper-light" });
      card.style.cssText = "padding:22px 26px;display:flex;flex-direction:column;gap:14px;width:100%;height:100%;box-sizing:border-box;border:2px solid #1F2937;font-family:monospace;";
      card.appendChild(U.el("div", { className: "paper-kicker" }, item.title || "SHIPPING MANIFEST"));

      const route = U.el("div", {}, item.route || "INMAA → NLRTM");
      route.style.cssText = "font-size:34px;font-weight:900;color:#111827;letter-spacing:0.06em;";
      const meta = U.el("div", {});
      meta.style.cssText = "display:flex;justify-content:space-between;border-top:2px dashed #9CA3AF;padding-top:14px;font-size:18px;font-weight:700;color:#374151;";
      const ton = U.el("span", {}, `TONNAGE: ${item.tonnage || "142,000 MT"}`);
      const fl = U.el("span", {}, item.flag || "CHOKEPOINT: SUEZ");
      fl.style.cssText = "background:#E11D2E;color:#FFFFFF;padding:4px 10px;border-radius:4px;font-size:14px;";
      meta.append(ton, fl);
      card.append(route, meta);
      U.addGrain(card);
      return { node: card, fl };
    },
    update(ctx, t, state) {
      const pulse = 0.72 + 0.28 * Math.sin(t * 5.0);
      state.fl.style.opacity = pulse.toFixed(2);
    },
  });
})();
