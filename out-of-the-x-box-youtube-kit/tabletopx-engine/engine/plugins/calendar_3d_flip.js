/* Plugin: calendar_3d_flip (Time & Progression) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "calendar_3d_flip",
    name: "Calendar 3D Flip",
    category: "time_progression",
    aliases: ["calendar"],
    tags: ["calendar", "date", "flip", "day", "month", "year", "deadline"],
    moodAffinity: ["mystery", "tension", "calm"],
    defaultDuration: 4.5,
    defaultEntry: "z_drop",
    defaultSfx: "page_flip",
    defaultSize: [260, 300],
    description: "Spiral-bound desk flip calendar featuring a true 3D hinged rotateX page peel between two dates.",
    propsSchema: {
      month: { type: "string", default: "NOVEMBER" },
      to_month: { type: "string", default: "DECEMBER" },
      day: { type: "string", default: "17" },
      to_day: { type: "string", default: "14" },
      year: { type: "string", default: "2026" },
      to_year: { type: "string", default: "" },
      flip_at: { type: "number", default: 1.1 },
      flip_duration: { type: "number", default: 0.5 },
    },
    sampleProps: {
      month: "NOVEMBER",
      to_month: "DECEMBER",
      day: "17",
      to_day: "14",
      year: "2026",
      flip_at: 1.1,
      flip_duration: 0.5,
    },
    mount(ctx) {
      const { item } = ctx;
      const cal = U.el("div", { className: "desk-calendar" });
      const rings = U.el("div", { className: "cal-rings" });
      for (let i = 0; i < 4; i++) rings.appendChild(U.el("span", { className: "cal-ring" }));
      cal.appendChild(rings);
      const header = U.el("div", { className: "cal-header" }, item.month || "NOVEMBER");
      cal.appendChild(header);
      const stage = U.el("div", { className: "cal-page-stage" });
      const under = U.el("div", { className: "cal-day cal-day-under" }, item.to_day ?? item.day ?? "14");
      const over = U.el("div", { className: "cal-day cal-day-over" }, item.day ?? "17");
      stage.append(under, over);
      cal.appendChild(stage);
      const footer = U.el("div", { className: "cal-footer" }, item.year ?? "2026");
      cal.appendChild(footer);
      U.addGrain(cal);
      return { node: cal, header, under, over, footer };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const flipAt = item.flip_at !== undefined ? U.num(item.flip_at) : U.num(item.enter_at, 0) + 1.1;
      const dur = Math.max(0.12, U.num(item.flip_duration, 0.5));
      const p = U.phase(t, flipAt, dur);
      const eased = U.outCubic(p);
      state.header.textContent = p > 0.5 && item.to_month ? item.to_month : (item.month || "NOVEMBER");
      if (state.footer && item.to_year) {
        state.footer.textContent = p > 0.5 ? String(item.to_year) : String(item.year ?? "2026");
      }
      state.under.textContent = String(item.to_day ?? item.day ?? "14");
      state.over.textContent = String(item.day ?? "17");
      if (p < 0.001) {
        state.over.style.transform = "rotateX(0deg)";
        state.over.style.opacity = "1";
      } else {
        const angle = -180 * eased;
        state.over.style.transform = `perspective(900px) rotateX(${angle.toFixed(2)}deg)`;
        state.over.style.opacity = p < 0.86 ? "1" : String(Math.max(0, 1 - (p - 0.86) / 0.14));
      }
    },
  });
})();
