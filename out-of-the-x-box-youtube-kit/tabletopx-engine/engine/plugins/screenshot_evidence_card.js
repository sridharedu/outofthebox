/* Plugin: screenshot_evidence_card (Media & B-Roll) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "screenshot_evidence_card",
    name: "Screenshot Evidence Card",
    category: "user_media",
    tags: ["screenshot", "image", "photo", "evidence", "document", "media"],
    moodAffinity: ["mystery", "analytical", "reveal", "calm"],
    defaultDuration: 5.5,
    defaultEntry: "tape_down",
    defaultSfx: "paper_slap",
    defaultSize: [740, 440],
    description: "Grounded evidence frame displaying user-supplied images/screenshots from media/ with optional caption and graceful typographic fallback.",
    propsSchema: {
      src: { type: "string", default: "" },
      kicker: { type: "string", default: "EVIDENCE EXHIBIT A" },
      caption: { type: "string", default: "User-supplied filing screenshot pinned to the desk." },
      attribution: { type: "string", default: "" },
    },
    sampleProps: {
      kicker: "EXHIBIT // 04",
      caption: "Drop any screenshot into episodes/<name>/media/ to display it here.",
      attribution: "Priority 1 user input slot",
    },
    mount(ctx) {
      const { item, baseUrl, width, height } = ctx;
      if (item.style === "torn_clipping") {
        const pair = U.makeTornPair(item.id, width, height, { tornSides: item.tornSides || "lrb", lip: item.lip !== undefined ? item.lip : 1.6, jag: item.jag || 14 });
        const shell = U.el("div", { className: "torn-clipping-card torn-paper" });
        shell.style.setProperty("--torn-points", pair.outer);
        shell.style.clipPath = `polygon(${pair.outer})`;

        const pulp = U.el("div", { className: "torn-fiber-base" });
        pulp.style.clipPath = `polygon(${pair.outer})`;

        const body = U.el("div", { className: "torn-clipping-body" });
        body.style.padding = "18px 26px 14px";
        body.style.clipPath = `polygon(${pair.inner})`;
        let highlightHost = null;
        if (item.src) {
          const imgWrap = U.el("div", { className: "torn-clipping-img-wrap" });
          imgWrap.style.position = "relative";
          imgWrap.style.flex = "1";
          imgWrap.style.minHeight = "0";
          const img = U.el("img", {
            src: U.resolveAssetUrl(item.src, baseUrl),
            alt: item.caption || "Source clipping",
            className: "torn-clipping-img",
          });
          if (Array.isArray(item.highlight_rects) && item.highlight_rects.length) {
            img.style.objectFit = "fill";
            img.style.width = "100%";
            img.style.height = "100%";
            img.style.display = "block";
            highlightHost = imgWrap;
          }
          imgWrap.appendChild(img);
          body.appendChild(imgWrap);
        } else if (item.headline) {
          body.appendChild(U.el("h3", { className: "torn-clipping-headline" }, item.headline));
        }
        const metaParts = [item.published || item.meta || "", item.readTime || ""].filter(Boolean);
        if (metaParts.length || item.caption || item.attribution) {
          const metaRow = U.el("div", { className: "clip-meta-row" });
          metaRow.appendChild(U.el("span", { className: "clip-meta-text" }, metaParts.join(" · ") || item.caption || item.attribution || ""));
          if (item.url || item.attribution || item.showLinkIcon !== false) {
            metaRow.appendChild(U.makeLinkIconSvg());
          }
          body.appendChild(metaRow);
        }
        U.addGrain(body);
        shell.append(pulp, body);
        return { node: shell, img: body.querySelector("img"), highlightHost };
      }

      const frame = U.el("div", { className: "evidence-card" });
      frame.appendChild(U.el("span", { className: "tape-strip tape-tl", "aria-hidden": "true" }));
      frame.appendChild(U.el("span", { className: "tape-strip tape-tr", "aria-hidden": "true" }));
      const viewport = U.el("div", { className: "evidence-viewport" });
      if (item.src) {
        const img = U.el("img", {
          src: U.resolveAssetUrl(item.src, baseUrl),
          alt: item.caption || "Evidence image",
          className: "evidence-img",
        });
        img.onerror = () => {
          img.remove();
          viewport.appendChild(U.el("div", { className: "evidence-fallback" }, item.kicker || "IMAGE SLOT"));
        };
        viewport.appendChild(img);
      } else {
        const ph = U.el("div", { className: "evidence-fallback" });
        ph.appendChild(U.el("div", { className: "evidence-ph-kicker" }, item.kicker || "EXHIBIT SLOT"));
        ph.appendChild(U.el("div", { className: "evidence-ph-sub" }, "Ready for user photo / snapshot / PDF page"));
        viewport.appendChild(ph);
      }
      const meta = U.el("div", { className: "evidence-meta" });
      meta.appendChild(U.el("div", { className: "evidence-caption" }, item.caption || ""));
      if (item.attribution) meta.appendChild(U.el("div", { className: "evidence-attr" }, item.attribution));
      frame.append(viewport, meta);
      U.addGrain(frame);
      return { node: frame, img: viewport.querySelector("img") };
    },
    update(ctx, t, state) {
      if (state.img) {
        const p = U.phase(t, U.num(ctx.item.enter_at, 0), 5.0);
        state.img.style.transform = `scale(${U.lerp(1.0, 1.02, p).toFixed(4)})`;
      }
    },
  });
})();
