/* Plugin: iceberg_hidden_x (Climax Reveal) */
(function () {
  const U = window.TabletopUtils;
  const M = window.TabletopMotion;
  window.TabletopPlugins.register({
    id: "iceberg_hidden_x",
    name: "Iceberg Hidden X",
    category: "systems",
    tags: ["iceberg", "hidden-x", "climax", "feedback", "reveal", "power-shift"],
    moodAffinity: ["reveal", "mystery", "analytical"],
    defaultDuration: 7.0,
    defaultEntry: "stamp",
    defaultSfx: "chapter_stinger",
    defaultSize: [960, 580],
    description: "Signature [ x ] reveal splitting the frame with a waterline: obvious surface story above, plunging beneath to expose the deep hidden variable.",
    propsSchema: {
      surfaceTitle: { type: "string", default: "SURFACE: REPLACING TYPING" },
      surfaceSub: { type: "string", default: "What headlines notice first" },
      deepTitle: { type: "string", default: "HIDDEN [ x ]: FEEDBACK & AUTHORITY" },
      deepPoints: { type: "array", default: ["Runtime Memory", "Workflow Telemetry", "Quality Evals", "Platform Leverage"] },
      xLabel: { type: "string", default: "[ x ]" },
      icebergSrc: { type: "string", default: "" },
    },
    sampleProps: {
      surfaceTitle: "SURFACE: FASTER OUTPUT",
      deepTitle: "HIDDEN [ x ]: WHO OWNS CORRECTIONS?",
      deepPoints: ["Workflow Bottlenecks", "Domain Edge Cases", "Permission Control", "Compounding Evals"],
    },
    mount(ctx) {
      const { item, baseUrl } = ctx;
      const root = U.el("div", {
        style: {
          position: "relative",
          width: "100%",
          height: "100%",
          borderRadius: "16px",
          overflow: "hidden",
          border: "2px solid rgba(208,212,220,0.22)",
          background: "linear-gradient(180deg, #1E222B 0%, #141720 35%, #1A0A0E 36%, #090608 100%)",
          color: "#FFFFFF",
          display: "grid",
          gridTemplateColumns: "390px 1fr",
          gap: "24px",
          padding: "28px 34px",
          boxSizing: "border-box",
          isolation: "isolate",
        },
      });

      // Horizontal waterline divider
      const waterline = U.el("div", {
        style: {
          position: "absolute",
          left: "0",
          right: "0",
          top: "35.5%",
          height: "3px",
          background: "linear-gradient(90deg, rgba(208,212,220,0.2), rgba(208,212,220,0.85), rgba(208,212,220,0.2))",
          zIndex: "3",
        },
      });
      root.appendChild(waterline);

      // Iceberg cutout or vector fallback
      const bergWrap = U.el("div", {
        style: { position: "relative", display: "grid", placeItems: "center", zIndex: "4" },
      });
      let bergEl;
      if (item.icebergSrc) {
        bergEl = U.el("img", {
          src: U.resolveAssetUrl(item.icebergSrc, baseUrl),
          alt: "Iceberg Hidden X",
          style: {
            width: "350px",
            height: "auto",
            filter: "drop-shadow(0 20px 34px rgba(0,0,0,0.85))",
          },
        });
      } else {
        bergEl = U.el("div", { style: { font: "900 84px/1 var(--font-head)", color: "#E11D2E" } }, item.xLabel || "[ x ]");
      }
      bergWrap.appendChild(bergEl);
      root.appendChild(bergWrap);

      // Right copy column split across waterline
      const col = U.el("div", {
        style: {
          position: "relative",
          zIndex: "4",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          paddingTop: "12px",
          paddingBottom: "10px",
        },
      });

      const surfaceBox = U.el("div", { style: { display: "flex", flexDirection: "column", gap: "8px" } });
      surfaceBox.appendChild(U.el("div", {
        style: { font: "800 18px/1 var(--font-mono)", letterSpacing: "0.12em", color: "#9BA3B4" },
      }, "ABOVE THE SURFACE"));
      surfaceBox.appendChild(U.el("div", {
        style: { font: "900 34px/1.15 var(--font-head)", color: "#D0D4DC" },
      }, item.surfaceTitle || "SURFACE: REPLACING TYPING"));
      surfaceBox.appendChild(U.el("div", {
        style: { font: "500 22px/1.3 var(--font-body)", color: "#9BA3B4" },
      }, item.surfaceSub || "What headlines notice first"));

      const deepBox = U.el("div", { style: { display: "flex", flexDirection: "column", gap: "14px", opacity: "0" } });
      deepBox.appendChild(U.el("div", {
        style: { font: "800 18px/1 var(--font-mono)", letterSpacing: "0.14em", color: "#E11D2E" },
      }, "BENEATH THE WATERLINE"));
      deepBox.appendChild(U.el("div", {
        style: { font: "900 38px/1.12 var(--font-head)", color: "#FFFFFF" },
      }, item.deepTitle || "HIDDEN [ x ]: FEEDBACK & AUTHORITY"));

      const pts = Array.isArray(item.deepPoints) ? item.deepPoints : ["Runtime Memory", "Telemetry", "Evals", "Platform Power"];
      const list = U.el("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" } });
      const ptEls = pts.map((txt) => {
        const pill = U.el("div", {
          style: {
            padding: "13px 16px",
            borderRadius: "8px",
            background: "rgba(225,29,46,0.16)",
            border: "1.5px solid rgba(225,29,46,0.68)",
            font: "800 20px/1.2 var(--font-mono)",
            color: "#FFFFFF",
          },
        }, txt);
        list.appendChild(pill);
        return pill;
      });
      deepBox.appendChild(list);

      col.append(surfaceBox, deepBox);
      root.appendChild(col);
      U.addGrain(root);
      return { node: root, root, bergEl, deepBox, ptEls };
    },
    update(ctx, t, s) {
      const enterAt = U.num(ctx.item.enter_at, 0);
      const dt = Math.max(0, t - enterAt);
      const bob = Math.sin(dt * 1.45) * 6.5;
      const revealP = M.inOutCubic(M.clamp((dt - 0.85) / 1.4));
      s.bergEl.style.transform = `translateY(${(bob + (1 - revealP) * 20).toFixed(1)}px) scale(${M.lerp(0.95, 1.03, revealP).toFixed(4)})`;
      s.deepBox.style.opacity = revealP.toFixed(3);
      s.deepBox.style.transform = `translateY(${((1 - revealP) * 26).toFixed(1)}px)`;
      s.ptEls.forEach((pill, i) => {
        const pp = M.outCubic(M.clamp((dt - (1.2 + i * 0.25)) / 0.4));
        pill.style.opacity = pp.toFixed(3);
        pill.style.transform = `translateX(${((1 - pp) * 18).toFixed(1)}px)`;
      });
    },
  });
})();
