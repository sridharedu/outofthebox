/* Plugin: tweet_social_card (Digital & Social UI) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "tweet_social_card",
    name: "Tweet / Social Card",
    category: "digital_social",
    tags: ["tweet", "social", "x", "post", "quote", "viral", "screenshot"],
    moodAffinity: ["mystery", "reveal", "tension", "calm"],
    defaultDuration: 5.0,
    defaultEntry: "z_drop",
    defaultSfx: "card_thud",
    defaultSize: [640, 290],
    description: "Crisp dark social post card with monogram avatar, verified badge, timestamp, and engagement metrics.",
    propsSchema: {
      author: { type: "string", default: "Public Filing Desk" },
      handle: { type: "string", default: "@publicdesk" },
      timestamp: { type: "string", default: "2:14 AM · NOV 17" },
      body: { type: "string", default: "Withdrawals are temporarily paused for scheduled system upgrades." },
      metrics: { type: "string", default: "14.2K Retweets · 48.9K Likes" },
    },
    sampleProps: {
      author: "Executive Account",
      handle: "@founder_hq",
      timestamp: "11:42 PM · NOV 14",
      body: "Funds are completely safe. Everything is operating normally as planned.",
      metrics: "18.4K Reposts · 61.2K Likes",
    },
    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "social-card" });
      const head = U.el("div", { className: "social-head" });
      const initials = String(item.author || "X").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
      head.appendChild(U.el("div", { className: "social-avatar" }, initials || "X"));
      const who = U.el("div", { className: "social-who" });
      const nameRow = U.el("div", { className: "social-name-row" });
      nameRow.appendChild(U.el("span", { className: "social-author" }, item.author || "Account"));
      nameRow.appendChild(U.el("span", { className: "social-verified" }, "✓"));
      who.append(nameRow, U.el("div", { className: "social-handle" }, item.handle || "@source"));
      head.appendChild(who);
      const body = U.el("div", { className: "social-body" }, item.body || item.text || "");
      const foot = U.el("div", { className: "social-foot" });
      foot.append(U.el("span", {}, item.timestamp || "RECORDED POST"), U.el("span", {}, item.metrics || ""));
      card.append(head, body, foot);
      U.addGrain(card);
      return { node: card };
    },
  });
})();
