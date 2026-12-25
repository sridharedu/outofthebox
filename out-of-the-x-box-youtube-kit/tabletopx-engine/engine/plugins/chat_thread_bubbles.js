/* Plugin: chat_thread_bubbles (Digital & Social UI) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "chat_thread_bubbles",
    name: "Chat Thread Bubbles",
    category: "digital_social",
    tags: ["chat", "dm", "messages", "slack", "whatsapp", "leak", "conversation"],
    moodAffinity: ["mystery", "tension", "reveal"],
    defaultDuration: 5.5,
    defaultEntry: "slide_in",
    defaultSfx: "mouse_click",
    defaultSize: [520, 420],
    description: "Leaked messaging conversation revealing incoming and outgoing bubbles on staggered deterministic beats.",
    propsSchema: {
      channel: { type: "string", default: "PRIVATE // DM" },
      messages: { type: "json", default: [] },
    },
    sampleProps: {
      channel: "EXEC-CHANNEL // LEAK",
      messages: [
        { side: "in", sender: "OPS", text: "Should we pause redemptions now?" },
        { side: "out", sender: "CEO", text: "Wait until after the morning call." },
        { side: "in", sender: "OPS", text: "The ledger is already short $19M." },
      ],
    },
    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "chat-card" });
      card.appendChild(U.el("div", { className: "chat-header" }, item.channel || "DIRECT MESSAGES"));
      const list = U.el("div", { className: "chat-list" });
      const msgs = Array.isArray(item.messages) && item.messages.length
        ? item.messages
        : [
            { side: "in", sender: "A", text: "Is the reserve report ready?" },
            { side: "out", sender: "B", text: "Hold it until Monday." },
          ];
      const nodes = msgs.map((m, idx) => {
        const bubble = U.el("div", { className: `chat-bubble chat-${m.side === "out" ? "out" : "in"}` });
        if (m.sender) bubble.appendChild(U.el("div", { className: "chat-sender" }, m.sender));
        bubble.appendChild(U.el("div", { className: "chat-text" }, m.text || ""));
        list.appendChild(bubble);
        return { bubble, idx };
      });
      card.appendChild(list);
      U.addGrain(card);
      return { node: card, nodes };
    },
    update(ctx, t, state) {
      const base = U.num(ctx.item.enter_at, 0) + 0.25;
      const stagger = U.num(ctx.item.stagger, 0.72);
      state.nodes.forEach(({ bubble, idx }) => {
        const p = U.outBack(U.phase(t, base + idx * stagger, 0.28), 1.15);
        bubble.style.opacity = U.clamp(p * 1.6).toFixed(3);
        bubble.style.transform = `translateY(${((1 - U.clamp(p)) * 18).toFixed(1)}px) scale(${U.lerp(0.92, 1, p).toFixed(3)})`;
      });
    },
  });
})();
