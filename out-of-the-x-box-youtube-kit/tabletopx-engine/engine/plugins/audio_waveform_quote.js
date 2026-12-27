/* Plugin: audio_waveform_quote (User Media) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "audio_waveform_quote",
    name: "Audio Waveform Quote",
    category: "user_media",
    aliases: ["waveform_quote"],
    tags: ["audio", "waveform", "speech", "quote", "podcast"],
    moodAffinity: ["tension", "mystery", "calm"],
    defaultDuration: 5.0,
    defaultEntry: "place",
    defaultSfx: "paper_slap",
    defaultSize: [700, 260],
    description: "Dark broadcast audio waveform bar with synced quote captions for audio-only speeches, leaks, or calls.",
    propsSchema: {
      speaker: { type: "string", default: "RECORDED CALL // AUDIO" },
      quote: { type: "string", default: "“We stopped asking permission.”" },
    },
    sampleProps: {
      speaker: "INTERNAL CALL // 2026",
      quote: "“It stopped asking. It just acted.”",
    },
    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "paper-card paper-dark" });
      card.style.cssText = "padding:22px 28px;display:flex;flex-direction:column;justify-content:space-between;width:100%;height:100%;box-sizing:border-box;border-left:5px solid #E11D2E;background:#0F172A;";
      card.appendChild(U.el("div", { className: "paper-kicker" }, item.speaker || "RECORDED AUDIO"));
      const barWrap = U.el("div", {});
      barWrap.style.cssText = "display:flex;align-items:center;gap:5px;height:72px;";
      const bars = Array.from({ length: 32 }, (_, i) => {
        const b = U.el("div", {});
        b.style.cssText = "flex:1;height:18px;background:#FACC15;border-radius:3px;opacity:0.85;";
        barWrap.appendChild(b);
        return { el: b, phase: i * 0.55 };
      });
      card.appendChild(barWrap);
      const q = U.el("div", {}, item.quote || "“Quote caption appears here.”");
      q.style.cssText = "font-size:22px;font-weight:700;color:#F8FAFC;";
      card.appendChild(q);
      return { node: card, bars };
    },
    update(ctx, t, state) {
      for (const b of state.bars || []) {
        const h = 14 + Math.abs(Math.sin(t * 5.2 + b.phase)) * 52;
        b.el.style.height = `${h.toFixed(1)}px`;
      }
    },
  });
})();
