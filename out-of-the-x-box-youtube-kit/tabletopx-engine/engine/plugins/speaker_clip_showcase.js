/* Plugin: speaker_clip_showcase (Full-Focus Solo Audio Proof Clip Cutaway) */
(function () {
  const U = window.TabletopUtils;

  window.TabletopPlugins.register({
    id: "speaker_clip_showcase",
    name: "Speaker Clip Showcase",
    category: "user_media",
    tags: ["clip", "ceo", "interview", "quote", "lower-third", "solo", "proof", "video"],
    moodAffinity: ["reveal", "tension", "analytical", "calm"],
    beatPurpose: ["proof", "reveal", "hook"],
    defaultDuration: 5.0,
    defaultEntry: "z_drop",
    defaultSfx: "soft_whoosh",
    defaultSize: [1600, 920],
    description: "Full-focus broadcast cutaway for solo original-audio speaker clips with dimmed backdrop, corner reticles, animated LIVE badge, masked speaker name, company pill, word-by-word quote reveal, subtle audio bars, and exact progress rail.",
    propsSchema: {
      src: { type: "string", default: "" },
      speaker: { type: "string", default: "SPEAKER NAME" },
      org: { type: "string", default: "ORGANIZATION" },
      role: { type: "string", default: "" },
      quote: { type: "string", default: "Key statement from the original recording." },
      duration: { type: "number", default: 5.0 },
      accent: { type: "string", default: "#E11D2E" },
      soloAudio: { type: "boolean", default: true },
    },
    sampleProps: {
      speaker: "SAM ALTMAN",
      org: "OPENAI",
      role: "INTERVIEW EXCERPT",
      quote: "Agents that actually take actions",
      duration: 5.0,
      accent: "#E11D2E",
      soloAudio: true,
    },
    mount(ctx) {
      const { item, baseUrl } = ctx;
      const accent = item.accent || "#E11D2E";
      const dur = Math.max(0.5, U.num(item.duration, 5.0));

      const root = U.el("div", { className: "scs-root" });
      root.style.setProperty("--scs-accent", accent);

      const scrim = U.el("div", { className: "scs-scrim" });
      const card = U.el("div", { className: "scs-card" });

      // Top broadcast bar
      const top = U.el("div", { className: "scs-top" });
      const liveGroup = U.el("div", { className: "scs-live-group" });
      const recDot = U.el("span", { className: "scs-rec-dot" });
      const topLabel = U.el("span", { className: "scs-top-label" }, `ORIGINAL AUDIO // ${String(item.org || "SOURCE").toUpperCase()}`);
      liveGroup.append(recDot, topLabel);
      const timerEl = U.el("span", { className: "scs-timer" }, `${dur.toFixed(1)}s`);
      top.append(liveGroup, timerEl);

      // Video stage with corner reticles
      const stage = U.el("div", { className: "scs-stage" });
      let video = null;
      if (item.src) {
        video = document.createElement("video");
        video.src = U.resolveAssetUrl(item.src, baseUrl);
        video.muted = true;
        video.playsInline = true;
        video.preload = "auto";
        video.className = "scs-video";
        stage.appendChild(video);
      } else {
        const ph = U.el("div", { className: "scs-placeholder" });
        ph.append(
          U.el("div", { className: "scs-ph-kicker" }, "SPEAKER CLIP SLOT"),
          U.el("div", { className: "scs-ph-sub" }, "CFR 60fps · Solo original audio")
        );
        stage.appendChild(ph);
      }
      const retTL = U.el("span", { className: "scs-ret scs-ret-tl" });
      const retTR = U.el("span", { className: "scs-ret scs-ret-tr" });
      const retBL = U.el("span", { className: "scs-ret scs-ret-bl" });
      const retBR = U.el("span", { className: "scs-ret scs-ret-br" });
      stage.append(retTL, retTR, retBL, retBR);

      // Lower-third speaker & quote area
      const lower = U.el("div", { className: "scs-lower" });
      const rail = U.el("div", { className: "scs-rail" });
      const info = U.el("div", { className: "scs-info" });

      const nameRow = U.el("div", { className: "scs-name-row" });
      const nameMask = U.el("div", { className: "scs-name-mask" });
      const nameEl = U.el("div", { className: "scs-name" }, String(item.speaker || "SPEAKER").toUpperCase());
      nameMask.appendChild(nameEl);

      const orgEl = U.el("span", { className: "scs-org-pill" }, String(item.org || "SOURCE").toUpperCase());
      nameRow.append(nameMask, orgEl);

      let roleEl = null;
      if (item.role) {
        roleEl = U.el("span", { className: "scs-role" }, String(item.role));
        roleEl.style.opacity = "0";
        nameRow.appendChild(roleEl);
      }

      const eq = U.el("div", { className: "scs-eq" });
      const bars = [];
      for (let i = 0; i < 7; i++) {
        const b = U.el("span", { className: "scs-eq-bar" });
        eq.appendChild(b);
        bars.push(b);
      }
      const headerRow = U.el("div", { className: "scs-header-row" });
      headerRow.append(nameRow, eq);

      const quoteWrap = U.el("div", { className: "scs-quote-wrap" });
      const glyph = U.el("span", { className: "scs-quote-glyph" }, "“");
      const quoteLine = U.el("div", { className: "scs-quote" });
      const words = String(item.quote || "").trim().split(/\s+/).filter(Boolean);
      const wordEls = words.map((w) => {
        const sp = U.el("span", { className: "scs-word" }, w);
        quoteLine.appendChild(sp);
        return sp;
      });
      const glyphClose = U.el("span", { className: "scs-quote-glyph scs-quote-glyph-close" }, "”");
      quoteLine.appendChild(glyphClose);
      quoteWrap.append(glyph, quoteLine);

      info.append(headerRow, quoteWrap);
      lower.append(rail, info);

      // Bottom exact progress rail
      const track = U.el("div", { className: "scs-progress-track" });
      const progress = U.el("div", { className: "scs-progress-fill" });
      track.appendChild(progress);

      card.append(top, stage, lower, track);
      root.append(scrim, card);
      U.addGrain(card);

      return {
        node: root,
        scrim,
        card,
        top,
        recDot,
        timerEl,
        video,
        reticles: [retTL, retTR, retBL, retBR],
        rail,
        nameEl,
        orgEl,
        roleEl,
        lower,
        glyph,
        glyphClose,
        wordEls,
        bars,
        progress,
        dur,
      };
    },
    update(ctx, t, state) {
      const enterAt = U.num(ctx.item.enter_at, 0);
      const dur = state.dur || Math.max(0.5, U.num(ctx.item.duration, 5.0));
      const dt = Math.max(0, t - enterAt);

      // During async CDP capture, renderer.js drives the single awaited seek so frame 0 never freezes.
      if (state.video && !ctx.asyncRender) {
        const start = U.num(ctx.item.media_start, 0);
        const raw = start + Math.min(Math.max(0, dt), Math.max(0, dur - 0.02));
        const vDur = Number.isFinite(state.video.duration) && state.video.duration > 0 ? state.video.duration : dur;
        const clamped = ctx.item.loop ? (raw % vDur) : Math.min(raw, Math.max(0, vDur - 0.02));
        if (Math.abs(state.video.currentTime - clamped) > 0.016) {
          try { state.video.currentTime = clamped; } catch {}
        }
      }

      // Smooth exit fade in final 0.32s
      const exitStart = Math.max(0.4, dur - 0.32);
      const exitP = dt > exitStart ? U.outCubic(U.phase(t, enterAt + exitStart, 0.32)) : 0;
      const alive = 1 - exitP;

      // 0.00 -> 0.30s: Backdrop dim + card scale settle + corner reticles draw inward
      const pFrame = U.outCubic(U.phase(t, enterAt, 0.30));
      state.scrim.style.opacity = (0.88 * pFrame * alive).toFixed(3);
      const scale = U.lerp(0.95, 1.0, pFrame) - exitP * 0.02;
      state.card.style.opacity = (pFrame * alive).toFixed(3);
      state.card.style.transform = `scale(${scale.toFixed(4)})`;

      const retOff = (1 - pFrame) * 18;
      state.reticles[0].style.transform = `translate(${-retOff}px, ${-retOff}px)`;
      state.reticles[1].style.transform = `translate(${retOff}px, ${-retOff}px)`;
      state.reticles[2].style.transform = `translate(${-retOff}px, ${retOff}px)`;
      state.reticles[3].style.transform = `translate(${retOff}px, ${retOff}px)`;

      // 0.16 -> 0.45s: Top broadcast bar + pulse dot + countdown timer
      const pTop = U.outCubic(U.phase(t, enterAt + 0.16, 0.29));
      state.top.style.opacity = (pTop * alive).toFixed(3);
      state.top.style.transform = `translateY(${((1 - pTop) * -10).toFixed(1)}px)`;
      const pulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(dt * 5.2));
      state.recDot.style.opacity = pulse.toFixed(3);
      state.timerEl.textContent = `${Math.max(0, dur - dt).toFixed(1)}s`;

      // 0.32 -> 0.68s: Crimson rail wipe + masked speaker name + org pill
      const pRail = U.outCubic(U.phase(t, enterAt + 0.32, 0.36));
      const pName = U.outCubic(U.phase(t, enterAt + 0.38, 0.34));
      const pOrg = U.outCubic(U.phase(t, enterAt + 0.48, 0.28));
      state.rail.style.transform = `scaleY(${pRail.toFixed(3)})`;
      state.nameEl.style.transform = `translateY(${((1 - pName) * 105).toFixed(1)}%)`;
      state.orgEl.style.opacity = pOrg.toFixed(3);
      state.orgEl.style.transform = `scale(${U.lerp(0.86, 1.0, pOrg).toFixed(3)})`;
      if (state.roleEl) state.roleEl.style.opacity = pOrg.toFixed(3);

      // 0.58 -> 1.25s: Oversized quote glyph + word-by-word reveal
      const pGlyph = U.outCubic(U.phase(t, enterAt + 0.55, 0.28));
      state.glyph.style.opacity = (0.42 * pGlyph).toFixed(3);
      const stagger = 0.06;
      state.wordEls.forEach((el, idx) => {
        const pw = U.outCubic(U.phase(t, enterAt + 0.62 + idx * stagger, 0.28));
        el.style.opacity = pw.toFixed(3);
        el.style.transform = `translateY(${((1 - pw) * 12).toFixed(1)}px)`;
      });
      const closeStart = enterAt + 0.62 + state.wordEls.length * stagger;
      const pClose = U.outCubic(U.phase(t, closeStart, 0.25));
      state.glyphClose.style.opacity = (0.42 * pClose).toFixed(3);

      // 0.30s -> end: subtle 7-bar voice meter + exact bottom progress rail
      const pEq = U.outCubic(U.phase(t, enterAt + 0.30, 0.25));
      state.bars.forEach((bar, i) => {
        const wave =
          0.25 +
          0.75 *
            Math.abs(
              Math.sin(dt * (4.1 + i * 0.73) + i * 1.37) *
                (0.6 + 0.4 * Math.cos(dt * (2.3 + i * 0.41)))
            );
        bar.style.transform = `scaleY(${(wave * pEq * alive).toFixed(3)})`;
      });

      const prog = Math.min(1, Math.max(0, dt / dur));
      state.progress.style.transform = `scaleX(${prog.toFixed(4)})`;

      state.lower.style.transform = `translateY(${(exitP * 14).toFixed(1)}px)`;
      state.lower.style.opacity = alive.toFixed(3);
    },
  });
})();
