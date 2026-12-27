/* Plugin: tabletop_video_card (Media & B-Roll) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "tabletop_video_card",
    name: "Tabletop Video Card",
    category: "user_media",
    tags: ["video", "clip", "mp4", "broll", "footage", "media"],
    moodAffinity: ["reveal", "tension", "calm"],
    defaultDuration: 6.0,
    defaultEntry: "z_drop",
    defaultSfx: "card_thud",
    defaultSize: [780, 460],
    description: "Pinned archival monitor frame playing deterministic seek-locked CFR 60fps video clips from media/ with graceful fallback.",
    propsSchema: {
      src: { type: "string", default: "" },
      title: { type: "string", default: "CLIP // ARCHIVE" },
      caption: { type: "string", default: "Frame-accurate playback synced to voiceover." },
    },
    sampleProps: {
      title: "FOOTAGE // 60FPS",
      caption: "Normalize clips via prep-media for instant frame seeking.",
    },
    mount(ctx) {
      const { item, baseUrl } = ctx;
      const card = U.el("div", { className: "video-card" });
      const top = U.el("div", { className: "video-card-top" });
      top.append(U.el("span", { className: "video-rec-dot" }), U.el("span", { className: "video-card-title" }, item.title || "CLIP"));
      const stage = U.el("div", { className: "video-card-stage" });
      let video = null;
      if (item.src) {
        video = document.createElement("video");
        video.src = U.resolveAssetUrl(item.src, baseUrl);
        video.muted = true;
        video.playsInline = true;
        video.preload = "auto";
        video.className = "video-card-el";
        stage.appendChild(video);
      } else {
        const ph = U.el("div", { className: "evidence-fallback" });
        ph.appendChild(U.el("div", { className: "evidence-ph-kicker" }, "VIDEO CLIP SLOT"));
        ph.appendChild(U.el("div", { className: "evidence-ph-sub" }, "CFR 60fps · -g 15 fast-seek ready"));
        stage.appendChild(ph);
      }
      const cap = U.el("div", { className: "video-card-cap" }, item.caption || "");
      card.append(top, stage, cap);
      U.addGrain(card);
      return { node: card, video };
    },
    update(ctx, t, state) {
      if (state.video && !ctx.asyncRender) {
        const raw = U.num(ctx.item.media_start, 0) + Math.max(0, t - U.num(ctx.item.enter_at, 0));
        const vDur = Number.isFinite(state.video.duration) && state.video.duration > 0 ? state.video.duration : 0;
        const offset = ctx.item.loop && vDur > 0.05 ? (raw % vDur) : raw;
        if (Math.abs(state.video.currentTime - offset) > 0.016) {
          try { state.video.currentTime = offset; } catch {}
        }
      }
    },
  });
})();
