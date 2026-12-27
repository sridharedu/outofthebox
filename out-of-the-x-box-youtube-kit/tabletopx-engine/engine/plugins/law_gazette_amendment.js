/* Plugin: law_gazette_amendment (Editorial & Paper) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "law_gazette_amendment",
    name: "Law Gazette Amendment",
    category: "editorial_paper",
    aliases: ["law_amendment"],
    tags: ["law", "gazette", "amendment", "legal", "strikethrough"],
    moodAffinity: ["analytical", "reveal"],
    defaultDuration: 5.5,
    defaultEntry: "unroll",
    defaultSfx: "paper_slap",
    defaultSize: [700, 320],
    description: "Official legal clause card with animated red strikethrough of old text and insertion of amended text.",
    propsSchema: {
      section: { type: "string", default: "SECTION 42 // AMENDMENT" },
      oldText: { type: "string", default: "Manual approval required within 30 days." },
      newText: { type: "string", default: "Autonomous execution permitted with audit log." },
    },
    sampleProps: {
      section: "ACT 2026 // CLAUSE 14B",
      oldText: "Human sign-off required before deployment.",
      newText: "Automated sign-off allowed inside sandbox.",
    },
    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "paper-card paper-light" });
      card.style.cssText = "padding:24px 28px;display:flex;flex-direction:column;gap:14px;width:100%;height:100%;box-sizing:border-box;border:2px solid #1F2937;";
      card.appendChild(U.el("div", { className: "paper-kicker" }, item.section || "AMENDMENT"));
      const oldWrap = U.el("div", {});
      oldWrap.style.cssText = "position:relative;font-size:21px;color:#374151;line-height:1.4;";
      oldWrap.textContent = item.oldText || "Old clause text.";
      const strike = U.el("div", {});
      strike.style.cssText = "position:absolute;left:0;top:52%;height:4px;width:0%;background:#E11D2E;transform:translateY(-50%);";
      oldWrap.appendChild(strike);
      const newBox = U.el("div", {}, item.newText || "Amended clause text.");
      newBox.style.cssText = "padding:14px 16px;background:rgba(250,204,21,0.22);border-left:4px solid #10B981;font-size:21px;font-weight:700;color:#111827;opacity:0;";
      card.append(oldWrap, newBox);
      U.addGrain(card);
      return { node: card, strike, newBox };
    },
    update(ctx, t, state) {
      const dt = t - Number(ctx.item.enter_at || 0);
      const sp = Math.max(0, Math.min(1, (dt - 0.8) / 0.9));
      const np = Math.max(0, Math.min(1, (dt - 1.5) / 0.8));
      state.strike.style.width = `${(sp * 100).toFixed(1)}%`;
      state.newBox.style.opacity = np.toFixed(2);
    },
  });
})();
