/* Plugin: decision_tree_fork (Strategy & Finale) */
(function () {
  const U = window.TabletopUtils;
  const M = window.TabletopMotion;
  window.TabletopPlugins.register({
    id: "decision_tree_fork",
    name: "Decision Tree Fork",
    category: "systems",
    tags: ["decision-tree", "fork", "two-paths", "strategy", "finale", "choice"],
    moodAffinity: ["analytical", "reveal", "calm"],
    defaultDuration: 7.0,
    defaultEntry: "slide_in",
    defaultSfx: "soft_whoosh",
    defaultSize: [980, 560],
    description: "Orthogonal decision tree splitting a root choice into two glowing branches (silver vs. crimson) with animated traveler pulses.",
    propsSchema: {
      rootLabel: { type: "string", default: "HUMAN + AGENT FUTURE" },
      leftPathTitle: { type: "string", default: "PATH A · AMPLIFY JUDGMENT" },
      leftOutcome: { type: "string", default: "Independent verification stays sharp." },
      rightPathTitle: { type: "string", default: "PATH B · BLIND DEPENDENCE" },
      rightOutcome: { type: "string", default: "Delegation drift erodes real skill." },
      signpostSrc: { type: "string", default: "" },
    },
    sampleProps: {
      rootLabel: "AUTOMATION SPLIT",
      leftPathTitle: "PATH A · LEVERAGE",
      leftOutcome: "Use agents, keep independent verification.",
      rightPathTitle: "PATH B · DEPENDENCE",
      rightOutcome: "Rubber-stamp outputs without checking.",
    },
    mount(ctx) {
      const { item, baseUrl } = ctx;
      const root = U.el("div", {
        style: {
          position: "relative",
          width: "100%",
          height: "100%",
          background: "radial-gradient(circle at 50% 24%, #1A1C24 0%, #0A0A0E 78%)",
          border: "2px solid rgba(208,212,220,0.22)",
          borderRadius: "16px",
          overflow: "hidden",
          color: "#FFFFFF",
          padding: "26px 34px",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          isolation: "isolate",
        },
      });

      const topLabel = U.el("div", {
        style: {
          alignSelf: "center",
          padding: "12px 26px",
          borderRadius: "999px",
          border: "1.5px solid rgba(208,212,220,0.45)",
          background: "rgba(20,20,26,0.92)",
          font: "800 20px/1 var(--font-mono)",
          letterSpacing: "0.14em",
          color: "#FFFFFF",
          zIndex: "4",
        },
      }, item.rootLabel || "HUMAN + AGENT FUTURE");

      // SVG orthogonal branches + animated traveler dots
      const svgNS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNS, "svg");
      svg.setAttribute("viewBox", "0 0 900 280");
      svg.style.cssText = "position:absolute;left:40px;right:40px;top:92px;width:calc(100% - 80px);height:280px;overflow:visible;z-index:2;";

      const makePath = (d, color) => {
        const p = document.createElementNS(svgNS, "path");
        p.setAttribute("d", d);
        p.setAttribute("fill", "none");
        p.setAttribute("stroke", color);
        p.setAttribute("stroke-width", "5");
        p.setAttribute("stroke-linecap", "round");
        p.setAttribute("stroke-linejoin", "round");
        p.setAttribute("pathLength", "100");
        p.setAttribute("stroke-dasharray", "100");
        p.setAttribute("stroke-dashoffset", "100");
        return p;
      };
      const leftPath = makePath("M 450 24 L 450 130 L 185 130 L 185 258", "#D0D4DC");
      const rightPath = makePath("M 450 24 L 450 130 L 715 130 L 715 258", "#E11D2E");
      svg.append(leftPath, rightPath);

      const dotL = document.createElementNS(svgNS, "circle");
      dotL.setAttribute("r", "9");
      dotL.setAttribute("fill", "#FFFFFF");
      const dotR = document.createElementNS(svgNS, "circle");
      dotR.setAttribute("r", "9");
      dotR.setAttribute("fill", "#FF4D5A");
      svg.append(dotL, dotR);
      root.appendChild(svg);

      // Center signpost vertex cutout
      let signEl = null;
      if (item.signpostSrc) {
        signEl = U.el("img", {
          src: U.resolveAssetUrl(item.signpostSrc, baseUrl),
          alt: "Decision signpost",
          style: {
            position: "absolute",
            left: "50%",
            top: "128px",
            width: "165px",
            height: "auto",
            transform: "translate(-50%, -18%)",
            zIndex: "5",
            filter: "drop-shadow(0 16px 26px rgba(0,0,0,0.85))",
          },
        });
        root.appendChild(signEl);
      }

      const cards = U.el("div", {
        style: {
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "120px",
          zIndex: "4",
          marginTop: "auto",
        },
      });
      const makeCard = (title, body, accent, bg) => {
        const c = U.el("div", {
          style: {
            padding: "20px 24px",
            borderRadius: "12px",
            border: `2px solid ${accent}`,
            background: bg,
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            opacity: "0",
          },
        });
        c.appendChild(U.el("div", { style: { font: "800 22px/1.15 var(--font-head)", letterSpacing: "0.04em", color: accent } }, title));
        c.appendChild(U.el("div", { style: { font: "500 21px/1.35 var(--font-body)", color: "#E6E8EE" } }, body));
        return c;
      };
      const leftCard = makeCard(
        item.leftPathTitle || "PATH A · AMPLIFY JUDGMENT",
        item.leftOutcome || "Independent verification stays sharp.",
        "#D0D4DC",
        "rgba(208,212,220,0.10)"
      );
      const rightCard = makeCard(
        item.rightPathTitle || "PATH B · BLIND DEPENDENCE",
        item.rightOutcome || "Delegation drift erodes real skill.",
        "#E11D2E",
        "rgba(225,29,46,0.14)"
      );
      cards.append(leftCard, rightCard);

      root.append(topLabel, cards);
      U.addGrain(root);
      return { node: root, root, leftPath, rightPath, dotL, dotR, leftCard, rightCard, signEl };
    },
    update(ctx, t, s) {
      const enterAt = U.num(ctx.item.enter_at, 0);
      const dt = Math.max(0, t - enterAt);
      const drawP = M.inOutCubic(M.clamp((dt - 0.35) / 1.55));
      const off = (100 * (1 - drawP)).toFixed(2);
      s.leftPath.setAttribute("stroke-dashoffset", off);
      s.rightPath.setAttribute("stroke-dashoffset", off);

      const moveDot = (pathEl, dot, p) => {
        try {
          const len = pathEl.getTotalLength();
          const pt = pathEl.getPointAtLength(len * p);
          dot.setAttribute("cx", pt.x.toFixed(1));
          dot.setAttribute("cy", pt.y.toFixed(1));
        } catch (_e) {
          dot.setAttribute("cx", "450");
          dot.setAttribute("cy", "24");
        }
      };
      const pulse = (dt * 0.48) % 1;
      moveDot(s.leftPath, s.dotL, drawP < 1 ? drawP : pulse);
      moveDot(s.rightPath, s.dotR, drawP < 1 ? drawP : ((pulse + 0.12) % 1));

      const cardP = M.outCubic(M.clamp((dt - 1.35) / 0.55));
      s.leftCard.style.opacity = cardP.toFixed(3);
      s.leftCard.style.transform = `translateY(${((1 - cardP) * 20).toFixed(1)}px)`;
      s.rightCard.style.opacity = cardP.toFixed(3);
      s.rightCard.style.transform = `translateY(${((1 - cardP) * 20).toFixed(1)}px)`;
      if (s.signEl) {
        const sp = M.outCubic(M.clamp((dt - 0.1) / 0.55));
        s.signEl.style.transform = `translate(-50%, -18%) scale(${M.lerp(0.86, 1.0, sp).toFixed(4)})`;
      }
    },
  });
})();
