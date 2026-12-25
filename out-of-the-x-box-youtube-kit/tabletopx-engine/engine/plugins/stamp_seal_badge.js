/* Plugin: stamp_seal_badge (Editorial & Paper) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "stamp_seal_badge",
    name: "Stamp Seal Badge",
    category: "editorial_paper",
    tags: ["stamp", "verified", "denied", "approved", "seal", "verdict"],
    moodAffinity: ["reveal", "tension", "analytical"],
    defaultDuration: 3.5,
    defaultEntry: "stamp",
    defaultSfx: "stamp_hit",
    defaultSize: [420, 170],
    hasOwnShadow: false,
    description: "Heavy double-bordered rubber ink stamp with distressed speckling slamming down to deliver a verdict.",
    propsSchema: {
      text: { type: "string", default: "EXPOSED" },
      subtext: { type: "string", default: "VERIFIED RECORD" },
      color: { type: "select", options: ["crimson", "white", "emerald", "amber"], default: "crimson" },
      shape: { type: "select", options: ["rect", "circle"], default: "rect" },
    },
    sampleProps: {
      text: "DENIED",
      subtext: "FILED · DEC 2026",
      color: "crimson",
      shape: "rect",
    },
    mount(ctx) {
      const { item } = ctx;
      const color = item.color || "crimson";
      const shape = item.shape === "circle" ? "stamp-circle" : "stamp-rect";
      const el = U.el("div", { className: `stamp-badge stamp-${color} ${shape}` });
      const inner = U.el("div", { className: "stamp-inner" });
      inner.appendChild(U.el("div", { className: "stamp-text" }, item.text || "VERIFIED"));
      if (item.subtext) inner.appendChild(U.el("div", { className: "stamp-sub" }, item.subtext));
      el.appendChild(inner);
      return { node: el };
    },
  });
})();
