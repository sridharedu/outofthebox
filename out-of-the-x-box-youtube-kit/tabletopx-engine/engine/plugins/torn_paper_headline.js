/* Plugin: torn_paper_headline (Editorial & Paper) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "torn_paper_headline",
    name: "Torn Paper Headline",
    category: "editorial_paper",
    aliases: ["torn_paper"],
    tags: ["headline", "paper", "chapter", "title", "torn"],
    moodAffinity: ["reveal", "tension", "analytical", "calm"],
    defaultDuration: 4.5,
    defaultEntry: "z_drop",
    defaultSfx: "paper_slap",
    defaultSize: [680, 260],
    bendable: true,
    description: "Seeded jagged torn-paper editorial card with kicker, high-impact display headline, subline, and multiply paper grain.",
    propsSchema: {
      variant: { type: "select", options: ["light", "crimson", "dark", "amber"], default: "light" },
      label: { type: "string", default: "EVIDENCE // 01" },
      headline: { type: "string", default: "IT STOPPED ASKING." },
      subline: { type: "string", default: "" },
    },
    sampleProps: {
      variant: "light",
      label: "TURNING POINT",
      headline: "IT STOPPED ASKING.",
      subline: "Deterministic motion locked to every syllable.",
    },
    mount(ctx) {
      const { item, width, height } = ctx;
      const variant = ["crimson", "dark", "amber"].includes(item.variant) ? item.variant : "light";
      const tornSides = item.tornSides || "all";
      const lip = item.lip !== undefined ? item.lip : (variant === "light" ? 1.6 : 3.2);
      const pair = U.makeTornPair(item.id, width, height, { tornSides, lip, jag: item.jag || 15 });

      const shell = U.el("div", { className: "torn-sheet torn-paper" });
      shell.style.setProperty("--torn-points", pair.outer);
      shell.style.clipPath = `polygon(${pair.outer})`;

      const pulp = U.el("div", { className: "torn-fiber-base" });
      pulp.style.clipPath = `polygon(${pair.outer})`;

      const isCompactBadge = !item.label && !item.subline && height <= 180;
      const alignCenter = item.align === "center" || (isCompactBadge && variant === "crimson");
      const card = U.el("div", { className: `torn-face-inner paper-card paper-${variant}${isCompactBadge ? " paper-badge-compact" : ""}${alignCenter ? " paper-center" : ""}` });
      card.style.clipPath = `polygon(${pair.inner})`;
      if (item.label) {
        const kicker = U.el("div", { className: "paper-kicker" }, item.label);
        if (item.label_color) kicker.style.setProperty("--paper-kicker-color", item.label_color);
        card.appendChild(kicker);
      }
      card.appendChild(U.el("h2", { className: "paper-headline" }, item.headline || "HEADLINE"));
      if (item.subline) card.appendChild(U.el("p", { className: "paper-subline" }, item.subline));
      U.addGrain(card);

      shell.append(pulp, card);
      return { node: shell };
    },
  });
})();
