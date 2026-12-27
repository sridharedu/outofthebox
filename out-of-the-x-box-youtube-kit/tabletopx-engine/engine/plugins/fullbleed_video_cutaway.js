/* Plugin: fullbleed_video_cutaway (Media & B-Roll) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "fullbleed_video_cutaway",
    name: "Full-Bleed B-Roll Cutaway",
    category: "user_media",
    tags: ["broll", "cutaway", "fullbleed", "cinema", "transition", "caption"],
    moodAffinity: ["calm", "reveal", "tension", "mystery"],
    defaultDuration: 4.0,
    defaultEntry: "unroll",
    defaultSfx: "soft_whoosh",
    defaultSize: [780, 440],
    description: "Cinema-grade full-bleed B-roll cutaway card with gradient scrim, subtle Ken Burns zoom, kicker, and bold headline caption.",
    propsSchema: {
      src: { type: "string", default: "" },
      kicker: { type: "string", default: "REAL-WORLD CONTEXT" },
      caption: { type: "string", default: "Liquidity keeps circling until someone grabs the handle." },
    },
    sampleProps: {
      kicker: "REAL-WORLD ANALOGY",
      caption: "Every beat stays pinned to a single timeline.",
    },
    mount(ctx) {
      const { item, baseUrl } = ctx;
      const box = U.el("div", { className: "broll-preview-card" });
      if (item.noFrame) {
        box.style.background = "transparent";
        box.style.border = "none";
      }
      let media = null;
      if (item.src && item.media_type === "video") {
        media = document.createElement("video");
        media.src = U.resolveAssetUrl(item.src, baseUrl);
        media.muted = true; media.playsInline = true; media.preload = "auto";
        media.className = "broll-preview-media";
        box.appendChild(media);
      } else if (item.src) {
        media = U.el("img", { src: U.resolveAssetUrl(item.src, baseUrl), className: "broll-preview-media", alt: item.caption || "B-roll" });
        if (item.fit) media.style.objectFit = item.fit;
        box.appendChild(media);
      }
      if (!item.noScrim) {
        box.appendChild(U.el("div", { className: "broll-preview-scrim" }));
        const cap = U.el("div", { className: "broll-preview-cap" });
        cap.appendChild(U.el("div", { className: "broll-preview-kicker" }, item.kicker || "CUTAWAY"));
        cap.appendChild(U.el("div", { className: "broll-preview-head" }, item.caption || "B-roll caption"));
        box.appendChild(cap);
      }
      return { node: box, media };
    },
    update(ctx, t, state) {
      if (state.media) {
        if (state.media.tagName === "VIDEO" && !ctx.asyncRender) {
          const raw = U.num(ctx.item.media_start, 0) + Math.max(0, t - U.num(ctx.item.enter_at, 0));
          const vDur = Number.isFinite(state.media.duration) && state.media.duration > 0 ? state.media.duration : 0;
          const offset = ctx.item.loop && vDur > 0.05 ? (raw % vDur) : raw;
          if (Math.abs(state.media.currentTime - offset) > 0.016) {
            try { state.media.currentTime = offset; } catch {}
          }
        }
        if (ctx.item.staticZoom) {
          state.media.style.transform = "scale(1)";
          return;
        }
        const p = U.phase(t, U.num(ctx.item.enter_at, 0), 4.0);
        state.media.style.transform = `scale(${U.lerp(1.02, 1.09, p).toFixed(4)})`;
      }
    },
  });
})();
