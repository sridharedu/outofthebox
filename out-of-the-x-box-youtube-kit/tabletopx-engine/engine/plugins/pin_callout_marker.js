/* Plugin: pin_callout_marker (Connectors & Callouts) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "pin_callout_marker",
    name: "Pin Callout Marker",
    category: "connectors_callouts",
    tags: ["pin", "callout", "marker", "location", "map", "annotation"],
    moodAffinity: ["mystery", "analytical", "reveal"],
    defaultDuration: 4.0,
    defaultEntry: "stamp",
    defaultSfx: "mouse_click",
    defaultSize: [300, 150],
    hasOwnShadow: true,
    description: "Sharp target beacon pin emitting concentric pulse rings paired with a crisp dark callout tag.",
    propsSchema: {
      title: { type: "string", default: "SINGAPORE" },
      subtitle: { type: "string", default: "HQ REGISTERED" },
    },
    sampleProps: {
      title: "ZURICH",
      subtitle: "ROUTING NODE #3",
    },
    mount(ctx) {
      const { item } = ctx;
      const wrap = U.el("div", { className: "pin-callout-wrap" });
      const beacon = U.el("div", { className: "pin-beacon" });
      const r1 = U.el("span", { className: "beacon-ring" });
      const r2 = U.el("span", { className: "beacon-ring" });
      beacon.append(r1, r2, U.el("span", { className: "beacon-core" }));
      const tag = U.el("div", { className: "callout-tag" });
      tag.appendChild(U.el("div", { className: "callout-title" }, item.title || "MARKER"));
      if (item.subtitle) tag.appendChild(U.el("div", { className: "callout-sub" }, item.subtitle));
      wrap.append(beacon, tag);
      return { node: wrap, r1, r2 };
    },
    update(_ctx, t, state) {
      const p1 = (t * 0.85) % 1;
      const p2 = (t * 0.85 + 0.5) % 1;
      state.r1.style.transform = `scale(${(0.4 + p1 * 1.9).toFixed(2)})`;
      state.r1.style.opacity = ((1 - p1) * 0.75).toFixed(2);
      state.r2.style.transform = `scale(${(0.4 + p2 * 1.9).toFixed(2)})`;
      state.r2.style.opacity = ((1 - p2) * 0.75).toFixed(2);
    },
  });
})();
