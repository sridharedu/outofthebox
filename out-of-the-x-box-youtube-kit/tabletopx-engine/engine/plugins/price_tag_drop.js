/* Plugin: price_tag_drop (Data & Finance) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "price_tag_drop",
    name: "Price Tag Drop",
    category: "data_finance",
    aliases: ["price_tag"],
    tags: ["price", "tag", "cost", "fee", "money", "label", "shipping"],
    moodAffinity: ["analytical", "reveal", "tension"],
    defaultDuration: 4.0,
    defaultEntry: "z_drop",
    defaultSfx: "paper_slap",
    defaultSize: [360, 175],
    description: "Angled die-cut shipping tag with metal eyelet, optional twine string, crisp tabular valuation, and paper texture.",
    propsSchema: {
      variant: { type: "select", options: ["crimson", "light", "amber", "green"], default: "crimson" },
      label: { type: "string", default: "VALUATION" },
      value: { type: "string", default: "$2,657" },
      sublabel: { type: "string", default: "PEAK PRICE" },
      string: { type: "boolean", default: true },
    },
    sampleProps: {
      variant: "crimson",
      label: "SOLD AT",
      value: "$1,443",
      sublabel: "FORCED EXIT",
      string: true,
    },
    mount(ctx) {
      const { item } = ctx;
      const variant = item.variant || "crimson";
      const tag = U.el("div", { className: `price-tag price-tag-${variant}` });
      if (item.string !== false) tag.appendChild(U.el("div", { className: "tag-twine" }));
      tag.appendChild(U.el("span", { className: "tag-eyelet" }));
      const content = U.el("div", { className: "tag-content" });
      content.appendChild(U.el("div", { className: "tag-label" }, item.label || "PRICE"));
      content.appendChild(U.el("div", { className: "tag-value" }, item.value || "$0"));
      if (item.sublabel) content.appendChild(U.el("div", { className: "tag-sublabel" }, item.sublabel));
      tag.appendChild(content);
      U.addGrain(tag);
      return { node: tag };
    },
  });
})();
