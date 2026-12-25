/* Plugin: countdown_clock (Time & Progression) */
(function () {
  const U = window.TabletopUtils;
  function fmt(sec) {
    const s = Math.max(0, Math.round(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    return [h, m, rem].map((v) => String(v).padStart(2, "0")).join(":");
  }
  window.TabletopPlugins.register({
    id: "countdown_clock",
    name: "Countdown Clock",
    category: "time_progression",
    tags: ["countdown", "clock", "deadline", "urgency", "hours", "timer"],
    moodAffinity: ["tension", "mystery"],
    defaultDuration: 5.0,
    defaultEntry: "stamp",
    defaultSfx: "switch_click",
    defaultSize: [480, 210],
    description: "Split-panel digital countdown board with pulsing crimson progress rail for deadline and crash beats.",
    propsSchema: {
      label: { type: "string", default: "TIME REMAINING" },
      from_seconds: { type: "number", default: 3600 },
      to_seconds: { type: "number", default: 0 },
      caption: { type: "string", default: "BEFORE FREEZE" },
    },
    sampleProps: {
      label: "RUNWAY REMAINING",
      from_seconds: 86400,
      to_seconds: 420,
      caption: "LIQUIDITY DEADLINE",
    },
    mount(ctx) {
      const { item } = ctx;
      const box = U.el("div", { className: "countdown-card" });
      const top = U.el("div", { className: "countdown-top" });
      top.appendChild(U.el("span", { className: "countdown-dot" }));
      top.appendChild(U.el("span", { className: "countdown-label" }, item.label || "COUNTDOWN"));
      const digits = U.el("div", { className: "countdown-digits" }, fmt(U.num(item.from_seconds, 3600)));
      const track = U.el("div", { className: "countdown-track" });
      const fill = U.el("div", { className: "countdown-fill" });
      track.appendChild(fill);
      const cap = U.el("div", { className: "countdown-cap" }, item.caption || "LIVE CLOCK");
      box.append(top, digits, track, cap);
      U.addGrain(box);
      return { node: box, digits, fill };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const p = U.phase(t, U.num(item.enter_at, 0) + 0.25, Math.max(0.5, U.num(item.count_duration, 3.8)));
      const from = U.num(item.from_seconds, 3600);
      const to = U.num(item.to_seconds, 0);
      const cur = U.lerp(from, to, U.outCubic(p));
      state.digits.textContent = fmt(cur);
      state.fill.style.transform = `scaleX(${(1 - p).toFixed(4)})`;
      state.digits.classList.toggle("is-urgent", p > 0.72);
    },
  });
})();
