/* Plugin: vault_key_lock_turn (Hooks & Pointers) */
(function () {
  const U = window.TabletopUtils;
  const M = window.TabletopMotion;
  window.TabletopPlugins.register({
    id: "vault_key_lock_turn",
    name: "Vault Key Lock Turn",
    category: "systems",
    tags: ["vault", "key", "lock", "security", "access", "hook", "permission"],
    moodAffinity: ["mystery", "tension", "reveal"],
    defaultDuration: 6.5,
    defaultEntry: "z_drop",
    defaultSfx: "stamp_hit",
    defaultSize: [960, 560],
    description: "Mechanical vault lock where a metallic key inserts, rotates 90 degrees, clicks tumblers from silver to crimson, and flips status from LOCKED to GRANTED.",
    propsSchema: {
      title: { type: "string", default: "LIVE ACCESS GRANT" },
      lockedLabel: { type: "string", default: "LOCKED · CHAT ONLY" },
      grantedLabel: { type: "string", default: "GRANTED · LIVE EXECUTION" },
      keySrc: { type: "string", default: "" },
      lockSrc: { type: "string", default: "" },
      stampSrc: { type: "string", default: "" },
      keyTagSrc: { type: "string", default: "" },
      pinCardSrc: { type: "string", default: "" },
      permissions: { type: "array", default: ["HOME KEYS", "BANK PIN", "OFFICE ACCESS"] },
    },
    sampleProps: {
      title: "WE HANDED OVER THE KEYS",
      lockedLabel: "LOCKED · CHAT ONLY",
      grantedLabel: "GRANTED · LIVE EXECUTION",
      permissions: ["BROWSER", "TERMINAL", "API KEYS"],
    },
    mount(ctx) {
      const { item, baseUrl } = ctx;
      const root = U.el("div", {
        style: {
          position: "relative",
          width: "100%",
          height: "100%",
          background: "radial-gradient(circle at 50% 44%, #1E1E26 0%, #0D0D12 72%)",
          border: "2px solid rgba(208,212,220,0.22)",
          borderRadius: "18px",
          padding: "28px 34px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          overflow: "hidden",
          color: "#FFFFFF",
          isolation: "isolate",
          boxSizing: "border-box",
        },
      });

      const header = U.el("div", {
        style: {
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          font: "700 22px/1 var(--font-mono)",
          letterSpacing: "0.11em",
          color: "#D0D4DC",
        },
      });
      header.appendChild(U.el("span", {}, item.title || "LIVE ACCESS GRANT"));
      const statusPill = U.el("span", {
        style: {
          padding: "10px 20px",
          borderRadius: "999px",
          border: "1.5px solid rgba(208,212,220,0.45)",
          background: "rgba(20,20,24,0.9)",
          color: "#D0D4DC",
          font: "800 19px/1 var(--font-mono)",
          letterSpacing: "0.1em",
        },
      }, item.lockedLabel || "LOCKED · CHAT ONLY");
      header.appendChild(statusPill);

      const stage = U.el("div", {
        style: {
          position: "relative",
          flex: "1",
          minHeight: "0",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        },
      });

      // Concentric brushed-obsidian dial rings
      const dial = U.el("div", {
        style: {
          position: "relative",
          width: "320px",
          height: "320px",
          borderRadius: "50%",
          background: "radial-gradient(circle, #18181F 34%, #252630 62%, #0E0E13 100%)",
          border: "3px solid rgba(208,212,220,0.34)",
          boxShadow: "inset 0 0 42px rgba(0,0,0,0.85), 0 0 0 12px rgba(20,20,26,0.65)",
          display: "grid",
          placeItems: "center",
        },
      });

      const tumblerNodes = [];
      for (let i = 0; i < 6; i++) {
        const ang = (i * 60 - 90) * (Math.PI / 180);
        const dot = U.el("div", {
          style: {
            position: "absolute",
            width: "18px",
            height: "18px",
            borderRadius: "50%",
            left: `${160 + Math.cos(ang) * 132 - 9}px`,
            top: `${160 + Math.sin(ang) * 132 - 9}px`,
            background: "#D0D4DC",
            boxShadow: "0 0 8px rgba(208,212,220,0.45)",
          },
        });
        dial.appendChild(dot);
        tumblerNodes.push(dot);
      }

      // Optional lock cutout on left-back
      let lockEl = null;
      if (item.lockSrc) {
        lockEl = U.el("img", {
          src: U.resolveAssetUrl(item.lockSrc, baseUrl),
          alt: "Padlock",
          style: {
            position: "absolute",
            left: "42px",
            top: "50%",
            width: "180px",
            height: "auto",
            transform: "translateY(-50%)",
            filter: "drop-shadow(0 18px 26px rgba(0,0,0,0.75))",
          },
        });
        stage.appendChild(lockEl);
      }

      // Key visual (cutout PNG or vector key fallback)
      let keyWrap = U.el("div", {
        style: {
          position: "relative",
          width: "170px",
          height: "240px",
          display: "grid",
          placeItems: "center",
          transformOrigin: "50% 42%",
        },
      });
      if (item.keySrc) {
        keyWrap.appendChild(U.el("img", {
          src: U.resolveAssetUrl(item.keySrc, baseUrl),
          alt: "Vault key",
          style: {
            width: "100%",
            height: "100%",
            objectFit: "contain",
            filter: "drop-shadow(0 16px 26px rgba(0,0,0,0.8))",
          },
        }));
      } else {
        keyWrap.innerHTML = `<svg viewBox="0 0 120 180" width="120" height="180"><circle cx="60" cy="48" r="34" fill="none" stroke="#D0D4DC" stroke-width="14"/><circle cx="60" cy="48" r="10" fill="#E11D2E"/><rect x="52" y="78" width="16" height="84" rx="5" fill="#D0D4DC"/><rect x="68" y="122" width="22" height="12" rx="3" fill="#E11D2E"/><rect x="68" y="142" width="18" height="12" rx="3" fill="#E11D2E"/></svg>`;
      }
      dial.appendChild(keyWrap);
      stage.appendChild(dial);

      // Optional brief side toss props (keys tag / ATM PIN card)
      let tagEl = null;
      if (item.keyTagSrc) {
        tagEl = U.el("img", {
          src: U.resolveAssetUrl(item.keyTagSrc, baseUrl),
          alt: "House keys tag",
          style: {
            position: "absolute",
            right: "30px",
            top: "14%",
            width: "165px",
            height: "auto",
            filter: "drop-shadow(0 14px 24px rgba(0,0,0,0.72))",
            opacity: "0",
          },
        });
        stage.appendChild(tagEl);
      }
      let pinEl = null;
      if (item.pinCardSrc) {
        pinEl = U.el("img", {
          src: U.resolveAssetUrl(item.pinCardSrc, baseUrl),
          alt: "Bank PIN card",
          style: {
            position: "absolute",
            right: "28px",
            bottom: "12%",
            width: "170px",
            height: "auto",
            filter: "drop-shadow(0 14px 24px rgba(0,0,0,0.72))",
            opacity: "0",
          },
        });
        stage.appendChild(pinEl);
      }

      // Optional GRANTED stamp slam at climax
      let stampEl = null;
      if (item.stampSrc) {
        stampEl = U.el("img", {
          src: U.resolveAssetUrl(item.stampSrc, baseUrl),
          alt: "Granted stamp",
          style: {
            position: "absolute",
            left: "50%",
            top: "50%",
            width: "300px",
            height: "auto",
            transform: "translate(-50%, -50%) rotate(-10deg) scale(1.6)",
            opacity: "0",
            pointerEvents: "none",
            filter: "drop-shadow(0 18px 28px rgba(0,0,0,0.85))",
          },
        });
        stage.appendChild(stampEl);
      }

      // Bottom permissions rail
      const perms = Array.isArray(item.permissions) ? item.permissions : ["HOME KEYS", "BANK PIN", "OFFICE ACCESS"];
      const permRow = U.el("div", {
        style: {
          display: "flex",
          gap: "12px",
          justifyContent: "center",
          flexWrap: "wrap",
        },
      });
      const permEls = perms.map((label) => {
        const chip = U.el("div", {
          style: {
            padding: "11px 20px",
            borderRadius: "8px",
            border: "1px solid rgba(208,212,220,0.28)",
            background: "rgba(255,255,255,0.04)",
            font: "800 19px/1 var(--font-mono)",
            letterSpacing: "0.09em",
            color: "#D0D4DC",
          },
        }, label);
        permRow.appendChild(chip);
        return chip;
      });

      root.append(header, stage, permRow);
      U.addGrain(root);
      return { node: root, root, dial, keyWrap, tumblerNodes, statusPill, lockEl, tagEl, pinEl, stampEl, permEls, item };
    },
    update(ctx, t, s) {
      const enterAt = U.num(ctx.item.enter_at, 0);
      const dur = Math.max(2.0, U.num(ctx.item.duration, 10.0));
      const dt = Math.max(0, t - enterAt);
      const turnP = M.inOutCubic(M.clamp((dt - 0.8) / 1.9));
      const insertP = M.outCubic(M.clamp((dt - 0.25) / 0.65));
      const rot = turnP * 90;
      const scaleKey = M.lerp(1.22, 0.96, insertP);
      s.keyWrap.style.transform = `translateY(${((1 - insertP) * -42).toFixed(1)}px) scale(${scaleKey.toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;

      // Dial glow shifts from silver to crimson as lock turns
      const crimsonOn = turnP > 0.55;
      s.dial.style.borderColor = crimsonOn ? "rgba(225,29,46,0.92)" : "rgba(208,212,220,0.34)";
      s.dial.style.boxShadow = crimsonOn
        ? "inset 0 0 44px rgba(225,29,46,0.25), 0 0 38px rgba(225,29,46,0.35), 0 0 0 12px rgba(20,20,26,0.65)"
        : "inset 0 0 42px rgba(0,0,0,0.85), 0 0 0 12px rgba(20,20,26,0.65)";

      s.tumblerNodes.forEach((dot, i) => {
        const hit = turnP >= (i + 1) / 6.6;
        dot.style.background = hit ? "#E11D2E" : "#D0D4DC";
        dot.style.boxShadow = hit ? "0 0 14px rgba(225,29,46,0.95)" : "0 0 8px rgba(208,212,220,0.45)";
      });

      s.permEls.forEach((chip, i) => {
        const active = turnP >= (i + 1) / (s.permEls.length + 0.4);
        chip.style.borderColor = active ? "#E11D2E" : "rgba(208,212,220,0.28)";
        chip.style.background = active ? "rgba(225,29,46,0.2)" : "rgba(255,255,255,0.04)";
        chip.style.color = active ? "#FFFFFF" : "#D0D4DC";
      });

      if (crimsonOn) {
        s.statusPill.textContent = s.item.grantedLabel || "GRANTED · LIVE EXECUTION";
        s.statusPill.style.borderColor = "#E11D2E";
        s.statusPill.style.background = "rgba(225,29,46,0.24)";
        s.statusPill.style.color = "#FFFFFF";
      } else {
        s.statusPill.textContent = s.item.lockedLabel || "LOCKED · CHAT ONLY";
        s.statusPill.style.borderColor = "rgba(208,212,220,0.45)";
        s.statusPill.style.background = "rgba(20,20,24,0.9)";
        s.statusPill.style.color = "#D0D4DC";
      }

      if (s.lockEl) {
        const lp = M.outCubic(M.clamp((dt - 1.6) / 0.6));
        s.lockEl.style.transform = `translateY(${(-50 + (1 - lp) * 8).toFixed(2)}%) rotate(${(lp * -8).toFixed(2)}deg) scale(${M.lerp(0.92, 1.04, lp).toFixed(4)})`;
      }
      if (s.tagEl) {
        const tp = M.outCubic(M.clamp((dt - 2.2) / 0.48));
        const fade = dt > dur * 0.62 ? 1 - M.clamp((dt - dur * 0.62) / 0.5) : 1;
        s.tagEl.style.opacity = (tp * fade).toFixed(3);
        s.tagEl.style.transform = `translateX(${((1 - tp) * 140).toFixed(1)}px) rotate(${M.lerp(18, -5, tp).toFixed(2)}deg)`;
      }
      if (s.pinEl) {
        const pp = M.outCubic(M.clamp((dt - 2.8) / 0.48));
        const fade = dt > dur * 0.62 ? 1 - M.clamp((dt - dur * 0.62) / 0.5) : 1;
        s.pinEl.style.opacity = (pp * fade).toFixed(3);
        s.pinEl.style.transform = `translateX(${((1 - pp) * 160).toFixed(1)}px) rotate(${M.lerp(-14, 4, pp).toFixed(2)}deg)`;
      }
      if (s.stampEl) {
        const sp = M.outCubic(M.clamp((dt - Math.min(4.6, dur * 0.45)) / 0.28));
        s.stampEl.style.opacity = sp > 0 ? Math.min(0.96, sp * 1.15).toFixed(3) : "0";
        s.stampEl.style.transform = `translate(-50%, -50%) rotate(-10deg) scale(${M.lerp(1.55, 1.0, sp).toFixed(4)})`;
      }
    },
  });
})();
