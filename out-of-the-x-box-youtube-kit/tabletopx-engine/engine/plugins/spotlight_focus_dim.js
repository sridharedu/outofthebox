/* Plugin: spotlight_focus_dim (Connectors & Callouts) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "spotlight_focus_dim",
    name: "Spotlight Focus Dim",
    category: "connectors_callouts",
    tags: ["spotlight", "focus", "dim", "highlight", "zoom", "circle"],
    moodAffinity: ["mystery", "reveal", "tension"],
    defaultDuration: 4.5,
    defaultEntry: "z_drop",
    defaultSfx: "soft_whoosh",
    defaultSize: [460, 320],
    hasOwnShadow: true,
    description: "Framing spotlight aperture with glowing corner reticles drawing viewer focus straight onto a key card or detail.",
    propsSchema: {
      label: { type: "string", default: "CRITICAL DETAIL" },
      radius_pct: { type: "number", default: 36 },
    },
    sampleProps: {
      label: "LOOK HERE",
      radius_pct: 38,
    },
    mount(ctx) {
      const { item } = ctx;
      const wrap = U.el("div", { className: "spotlight-wrap" });
      const ring = U.el("div", { className: "spotlight-ring" });
      const reticle = U.el("div", { className: "spotlight-corners" });
      ["tl", "tr", "bl", "br"].forEach((c) => reticle.appendChild(U.el("span", { className: `sc sc-${c}` })));
      wrap.append(ring, reticle);
      if (item.label) {
        wrap.appendChild(U.el("div", { className: "spotlight-label" }, item.label));
      }
      return { node: wrap, ring, reticle };
    },
    update(ctx, t, state) {
      const p = U.outCubic(U.phase(t, U.num(ctx.item.enter_at, 0), 0.55));
      const pulse = 1 + Math.sin(t * 3.4) * 0.025;
      state.ring.style.transform = `scale(${(U.lerp(1.45, 1, p) * pulse).toFixed(3)})`;
      state.reticle.style.opacity = U.clamp(p * 1.4).toFixed(2);
    },
  });
})();
