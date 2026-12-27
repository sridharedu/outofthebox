/* Plugin: notification_stack (Digital & Social UI) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "notification_stack",
    name: "Notification Stack",
    category: "digital_social",
    tags: ["alerts", "notifications", "push", "breaking", "panic", "phone"],
    moodAffinity: ["tension", "reveal"],
    defaultDuration: 5.0,
    defaultEntry: "z_drop",
    defaultSfx: "mouse_click",
    defaultSize: [520, 340],
    hasOwnShadow: true,
    description: "Cascading stack of dark lock-screen push alerts sliding down to visualize breaking news or rapid panic.",
    propsSchema: {
      alerts: { type: "json", default: [] },
    },
    sampleProps: {
      alerts: [
        { app: "MARKET WIRE", time: "NOW", text: "Trading halted across 4 exchanges" },
        { app: "BANK ALERT", time: "2m ago", text: "Wire transfer pending manual review" },
        { app: "REGULATOR", time: "6m ago", text: "Emergency inquiry formally opened" },
      ],
    },
    mount(ctx) {
      const { item } = ctx;
      const wrap = U.el("div", { className: "notif-stack" });
      const alerts = Array.isArray(item.alerts) && item.alerts.length
        ? item.alerts
        : [
            { app: "NEWS", time: "NOW", text: "Withdrawals frozen globally" },
            { app: "ALERT", time: "3m", text: "Token drops 42% in 20 minutes" },
          ];
      const nodes = alerts.map((a, idx) => {
        const card = U.el("div", { className: `notif-card${idx === 0 ? " is-urgent" : ""}` });
        const meta = U.el("div", { className: "notif-meta" });
        meta.append(U.el("span", { className: "notif-app" }, a.app || "ALERT"), U.el("span", { className: "notif-time" }, a.time || "NOW"));
        card.append(meta, U.el("div", { className: "notif-text" }, a.text || ""));
        wrap.appendChild(card);
        return { card, idx };
      });
      return { node: wrap, nodes };
    },
    update(ctx, t, state) {
      const base = U.num(ctx.item.enter_at, 0) + 0.25;
      const stagger = U.num(ctx.item.stagger, 0.58);
      const ease = (window.TabletopMotion && window.TabletopMotion.coolApproach) || U.outCubic;
      state.nodes.forEach(({ card, idx }) => {
        const raw = U.phase(t, base + idx * stagger, 0.85);
        const p = ease(raw);
        card.style.opacity = U.outCubic(U.clamp(raw * 2.4)).toFixed(3);
        card.style.transform = `translate3d(0, ${((1 - p) * -26).toFixed(1)}px, 0) scale(${U.lerp(0.97, 1, p).toFixed(3)})`;
      });
    },
  });
})();
