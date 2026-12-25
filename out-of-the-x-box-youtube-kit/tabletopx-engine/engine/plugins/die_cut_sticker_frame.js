/* Plugin: die_cut_sticker_frame (Stickers & Props) */
(function () {
  const U = window.TabletopUtils;
  const C = () => window.TabletopComponents;
  window.TabletopPlugins.register({
    id: "die_cut_sticker_frame",
    name: "Die-Cut Sticker / Prop",
    category: "stickers_props",
    aliases: ["sticker"],
    tags: ["sticker", "prop", "coin", "mug", "cash", "suitcase", "key", "icon"],
    moodAffinity: ["calm", "analytical", "reveal", "mystery"],
    defaultDuration: 4.5,
    defaultEntry: "z_drop",
    defaultSfx: "card_thud",
    defaultSize: [300, 260],
    description: "Thick matte white die-cut tabletop prop supporting built-in SVG presets (chat_box, coffee_mug, cash_note, brand_token, eth_coin, usdt_coin, btc_coin, suitcase, key_fob) or custom user PNG/WebP/SVG files.",
    propsSchema: {
      preset: {
        type: "select",
        options: ["chat_box", "coffee_mug", "cash_note", "brand_token", "eth_coin", "usdt_coin", "btc_coin", "suitcase", "key_fob"],
        default: "brand_token",
      },
      label: { type: "string", default: "OCT 29" },
      src: { type: "string", default: "" },
    },
    sampleProps: {
      preset: "suitcase",
      label: "OCT 29",
      accent: "#E11D2E",
    },
    mount(ctx) {
      const { item, baseUrl } = ctx;
      const wrap = U.el("div", { className: "sticker-wrap" });
      const art = U.el("div", { className: "sticker-art" });
      if (item.src) {
        const img = U.el("img", {
          alt: item.alt || "Sticker",
          src: U.resolveAssetUrl(item.src, baseUrl),
        });
        img.style.cssText = "width:100%;height:100%;object-fit:contain;";
        art.appendChild(img);
      } else {
        art.appendChild(C().createPresetStickerSvg(item.preset || "chat_box", item));
      }
      wrap.appendChild(art);
      return { node: wrap };
    },
  });
})();
