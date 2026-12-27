/* Plugin: my_custom_card (created via TabletopX Studio v2) */
(function () {
  "use strict";
  const U = window.TabletopUtils;

  window.TabletopPlugins.register({
    id: "my_custom_card",
    name: "My Custom Card",
    category: "editorial_paper",
    tags: ["my custom card"],
    moodAffinity: ["analytical"],
    beatPurpose: ["proof"],
    defaultDuration: 4.5,
    defaultEntry: "z_drop",
    defaultSfx: "paper_slap",
    defaultSize: [620, 300],
    bendable: false,
    hasOwnShadow: false,
    isOverlay: false,
    description: "Custom TabletopX documentary card animation.",
    propsSchema: {
          "kicker": {
                "type": "string",
                "default": "OUT OF THE X BOX"
          },
          "headline": {
                "type": "string",
                "default": "NEW EVIDENCE FOUND"
          },
          "accent": {
                "type": "string",
                "default": "#E11D2E"
          }
    },
    sampleProps: {
          "kicker": "OUT OF THE X BOX",
          "headline": "NEW EVIDENCE FOUND",
          "accent": "#E11D2E"
    },
    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "paper-card paper-dark" });
      card.style.cssText = "width:100%;height:100%;padding:28px 32px;display:flex;flex-direction:column;justify-content:center;gap:14px;background:var(--surface-card);border-left:6px solid " + (item.accent || "#E11D2E") + ";border-top:1px solid rgba(208,212,220,.18);";
      const kicker = U.el("div", {}, String(item.kicker || "OUT OF THE X BOX"));
      kicker.style.cssText = "font:700 13px/1 var(--font-mono);letter-spacing:.14em;color:" + (item.accent || "#E11D2E") + ";text-transform:uppercase;";
      const h = U.el("h3", {}, String(item.headline || "NEW EVIDENCE FOUND"));
      h.style.cssText = "margin:0;font:800 34px/1.15 var(--font-head);color:#FFFFFF;";
      card.append(kicker, h);
      return { node: card, h };
    },
    update(ctx, t, state) {
      const p = U.outCubic(U.phase(t, U.num(ctx.item.enter_at, 0) + 0.15, 1.1));
      state.h.style.opacity = (0.3 + 0.7 * p).toFixed(3);
      state.h.style.transform = `translateY(${((1 - p) * 10).toFixed(1)}px)`;
    }
  });
})();
