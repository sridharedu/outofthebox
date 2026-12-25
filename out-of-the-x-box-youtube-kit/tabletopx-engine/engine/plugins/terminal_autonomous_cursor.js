/* Plugin: terminal_autonomous_cursor (Digital & Social UI) */
(function () {
  const U = window.TabletopUtils;
  const M = () => window.TabletopMotion;
  window.TabletopPlugins.register({
    id: "terminal_autonomous_cursor",
    name: "Terminal Autonomous Cursor",
    category: "digital_social",
    aliases: ["terminal_card"],
    tags: ["terminal", "code", "cursor", "agent", "checklist", "process"],
    moodAffinity: ["analytical", "tension", "reveal"],
    defaultDuration: 5.5,
    defaultEntry: "z_drop",
    defaultSfx: "card_thud",
    defaultSize: [630, 460],
    description: "Dark glowing process terminal with autonomous crimson pointer clicking through timed execution pills.",
    propsSchema: {
      title: { type: "string", default: "PROCESS // LIVE" },
      pills: { type: "json", default: [] },
      cursor_path: { type: "json", default: [] },
    },
    sampleProps: {
      title: "AGENTIC_RUNNER // 2026",
      pills: [
        { id: "p1", text: "BOOKED", activate_at: 0.9 },
        { id: "p2", text: "NEGOTIATED", activate_at: 1.7 },
        { id: "p3", text: "DEPLOYED", activate_at: 2.5 },
      ],
      cursor_path: [
        { t: 0.5, x: 470, y: 290, click: false },
        { t: 0.9, x: 300, y: 120, click: true },
        { t: 1.7, x: 300, y: 205, click: true },
        { t: 2.5, x: 300, y: 290, click: true },
      ],
    },
    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "terminal-card" });
      const header = U.el("div", { className: "terminal-header" });
      for (let i = 0; i < 3; i++) header.appendChild(U.el("span", { className: "terminal-dot" }));
      header.appendChild(U.el("span", { className: "terminal-title" }, item.title || "PROCESS // LIVE"));
      card.appendChild(header);

      const pills = (item.pills || []).map((p) => {
        const pill = U.el("div", { className: "terminal-pill" });
        pill.dataset.activateAt = String(U.num(p.activate_at, 0));
        pill.appendChild(U.el("span", { className: "pill-check" }, "✓"));
        pill.appendChild(U.el("span", {}, p.text || "STEP"));
        card.appendChild(pill);
        return pill;
      });
      const cursor = U.el("div", { className: "terminal-cursor", "aria-hidden": "true" });
      const cSvg = U.svgEl("svg", { viewBox: "0 0 38 48" });
      cSvg.appendChild(U.svgEl("path", { d: "M3 2 L3 37 L12 28 L19 45 L26 42 L19 25 L33 24 Z", fill: "#E11D2E", stroke: "#FFFFFF", "stroke-width": 2, "stroke-linejoin": "round" }));
      cursor.appendChild(cSvg);
      card.appendChild(cursor);
      U.addGrain(card);
      return { node: card, cursor, pills };
    },
    update(ctx, t, state) {
      const path = ctx.item.cursor_path || [];
      if (!path.length || t < U.num(path[0].t)) {
        state.cursor.style.opacity = "0";
      } else {
        let a = path[0], b = a;
        for (let i = 0; i < path.length - 1; i++) {
          if (t >= U.num(path[i].t) && t <= U.num(path[i + 1].t)) {
            a = path[i]; b = path[i + 1]; break;
          }
          if (t > U.num(path[i + 1].t)) a = b = path[i + 1];
        }
        const span = Math.max(1e-9, U.num(b.t) - U.num(a.t));
        const u = a === b ? 0 : M().outCubic((t - U.num(a.t)) / span);
        let pulse = 1;
        for (const pt of path) {
          if (pt.click) pulse = Math.min(pulse, 1 - 0.18 * U.clamp(1 - Math.abs(t - U.num(pt.t)) / 0.12));
        }
        state.cursor.style.opacity = "1";
        state.cursor.style.left = `${U.lerp(U.num(a.x), U.num(b.x), u).toFixed(1)}px`;
        state.cursor.style.top = `${U.lerp(U.num(a.y), U.num(b.y), u).toFixed(1)}px`;
        state.cursor.style.transform = `scale(${pulse.toFixed(3)})`;
      }
      for (const pill of state.pills) {
        pill.classList.toggle("active", t >= U.num(pill.dataset.activateAt));
      }
    },
  });
})();
