/* Plugin: price_tag_drop (Data & Finance) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "price_tag_drop",
    name: "Price Tag Drop",
    category: "data_finance",
    aliases: ["price_tag", "die_cut_tag"],
    tags: ["price", "tag", "value", "claim", "market", "die-cut"],
    moodAffinity: ["reveal", "tension", "analytical"],
    defaultDuration: 4.5,
    defaultEntry: "feather_drop",
    defaultSfx: "paper_slap",
    defaultSize: [580, 230],
    bendable: true,
    description: "Real pointed die-cut paper price tag with thick crisp white border, punched eyelet hole, kicker, and bold headline figure — bendable for smooth airborne paper bow.",
    propsSchema: {
      variant: { type: "select", options: ["crimson", "light", "dark"], default: "crimson" },
      label: { type: "string", default: "CLAIMED VALUE" },
      headline: { type: "string", default: "$2,657" },
    },
    sampleProps: {
      variant: "crimson",
      label: "PAID",
      headline: "$2,657",
    },
    mount(ctx) {
      const { item, width, height } = ctx;
      const variant = item.variant === "light" ? "light" : (item.variant === "dark" ? "dark" : "crimson");
      const bg = variant === "light" ? "#FFFFFF" : (variant === "dark" ? "#141418" : "#C82E22");
      const fg = variant === "light" ? "#111827" : "#FFFFFF";
      const kickerColor = variant === "light" ? "#374151" : "rgba(255,255,255,0.88)";
      const holeColor = "#141820";
      const border = 10;

      const wrap = U.el("div", { className: "price-tag-card" });
      wrap.style.cssText = "position:relative;width:100%;height:100%;";

      const nose = Math.round(width * 0.145);
      const outerPoly = `polygon(${nose}px 0px, ${width}px 0px, ${width}px ${height}px, ${nose}px ${height}px, 0px ${Math.round(height / 2)}px)`;
      const innerPoly = `polygon(${nose + Math.round(border * 0.5)}px ${border}px, ${width - border}px ${border}px, ${width - border}px ${height - border}px, ${nose + Math.round(border * 0.5)}px ${height - border}px, ${Math.round(border * 1.4)}px ${Math.round(height / 2)}px)`;

      // Crisp white die-cut paper outer border
      const rim = U.el("div", {});
      rim.style.cssText = `position:absolute;inset:0;background:#FFFFFF;clip-path:${outerPoly};`;

      // Inner colored tag face
      const face = U.el("div", {});
      face.style.cssText = `position:absolute;inset:0;background:${bg};clip-path:${innerPoly};display:flex;flex-direction:column;align-items:center;justify-content:center;padding-left:${Math.round(nose * 0.9)}px;padding-right:24px;box-sizing:border-box;`;

      const kicker = U.el("div", {}, String(item.label || "PAID"));
      kicker.style.cssText = `font:800 22px/1 var(--font-mono);letter-spacing:0.12em;text-transform:uppercase;color:${kickerColor};margin-bottom:8px;`;

      const val = U.el("div", {}, String(item.headline || "$2,657"));
      val.style.cssText = `font:900 ${Math.round(height * 0.42)}px/0.95 var(--font-head);letter-spacing:-0.03em;color:${fg};font-variant-numeric:tabular-nums;`;

      // Punched eyelet hole near the pointed nose
      const holeSize = Math.round(height * 0.16);
      const hole = U.el("div", {});
      hole.style.cssText = `position:absolute;left:${Math.round(nose * 0.46)}px;top:${Math.round(height / 2 - holeSize / 2)}px;width:${holeSize}px;height:${holeSize}px;border-radius:50%;background:${holeColor};box-shadow:inset 0 2px 5px rgba(0,0,0,0.65);`;

      face.append(kicker, val);
      U.addGrain(face);
      wrap.append(rim, face, hole);
      return { node: wrap };
    },
  });
})();
