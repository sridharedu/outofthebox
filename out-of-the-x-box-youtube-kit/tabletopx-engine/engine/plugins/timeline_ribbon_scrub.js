/* Plugin: timeline_ribbon_scrub (Time & Progression) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "timeline_ribbon_scrub",
    name: "Timeline Ribbon Scrub",
    category: "time_progression",
    tags: ["timeline", "history", "sequence", "dates", "milestones", "chronology"],
    moodAffinity: ["analytical", "calm", "mystery"],
    defaultDuration: 6.0,
    defaultEntry: "unroll",
    defaultSfx: "soft_whoosh",
    defaultSize: [960, 260],
    description: "Horizontal investigative timeline rail lighting up dated milestone pins sequentially with a crisp crimson playhead.",
    propsSchema: {
      title: { type: "string", default: "HOW IT UNRAVELED" },
      milestones: { type: "json", default: [] },
    },
    sampleProps: {
      title: "72-HOUR SEQUENCE",
      milestones: [
        { date: "DAY 01", label: "Quiet Withdrawal" },
        { date: "DAY 02", label: "Rumors Leak" },
        { date: "DAY 03", label: "Withdrawals Halt" },
        { date: "DAY 04", label: "Filing Drops" },
      ],
    },
    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "timeline-card" });
      card.appendChild(U.el("div", { className: "timeline-title" }, item.title || "TIMELINE"));
      const rail = U.el("div", { className: "timeline-rail" });
      const base = U.el("div", { className: "timeline-line-base" });
      const active = U.el("div", { className: "timeline-line-active" });
      const head = U.el("div", { className: "timeline-head" });
      rail.append(base, active, head);

      const list = Array.isArray(item.milestones) && item.milestones.length
        ? item.milestones
        : [
            { date: "2022", label: "Launch" },
            { date: "2024", label: "Peak" },
            { date: "2026", label: "Collapse" },
          ];
      const nodes = list.map((m, idx) => {
        const pct = list.length === 1 ? 50 : (idx / (list.length - 1)) * 100;
        const pin = U.el("div", { className: "timeline-pin" });
        pin.style.left = `${pct.toFixed(2)}%`;
        pin.appendChild(U.el("div", { className: "timeline-dot" }));
        pin.appendChild(U.el("div", { className: "timeline-date" }, m.date || `T+${idx}`));
        pin.appendChild(U.el("div", { className: "timeline-label" }, m.label || ""));
        rail.appendChild(pin);
        return { pin, threshold: list.length === 1 ? 0 : idx / (list.length - 1) };
      });
      card.appendChild(rail);
      U.addGrain(card);
      return { node: card, active, head, nodes };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const p = U.outCubic(U.phase(t, U.num(item.enter_at, 0) + 0.35, Math.max(0.8, U.num(item.scrub_duration, 3.6))));
      state.active.style.transform = `scaleX(${p.toFixed(4)})`;
      state.head.style.left = `${(p * 100).toFixed(2)}%`;
      for (const n of state.nodes) {
        n.pin.classList.toggle("active", p >= n.threshold - 0.02);
      }
    },
  });
})();
