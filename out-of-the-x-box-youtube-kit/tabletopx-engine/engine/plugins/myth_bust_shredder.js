/* Plugin: myth_bust_shredder (Editorial & Paper) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "myth_bust_shredder",
    name: "Myth Bust Shredder",
    category: "editorial_paper",
    aliases: ["myth_bust"],
    tags: ["myth", "fact", "debunk", "stamp", "false"],
    moodAffinity: ["tension", "reveal"],
    defaultDuration: 5.0,
    defaultEntry: "slam",
    defaultSfx: "paper_slap",
    defaultSize: [680, 300],
    description: "Viral claim card stamped FALSE that peels away to reveal the verified fact underneath.",
    propsSchema: {
      claim: { type: "string", default: "MYTH: AI only writes text." },
      fact: { type: "string", default: "FACT: Agents execute actions autonomously." },
    },
    sampleProps: {
      claim: "MYTH: It's just a chatbot.",
      fact: "FACT: It runs code & transfers funds.",
    },
    mount(ctx) {
      const { item } = ctx;
      const wrap = U.el("div", { className: "paper-card paper-dark" });
      wrap.style.cssText = "position:relative;width:100%;height:100%;overflow:hidden;border-radius:8px;";
      const factCard = U.el("div", {});
      factCard.style.cssText = "position:absolute;inset:0;padding:28px;background:#064E3B;color:#ECFDF5;display:flex;flex-direction:column;justify-content:center;gap:8px;box-sizing:border-box;";
      factCard.appendChild(U.el("div", { className: "paper-kicker" }, "VERIFIED FACT"));
      const ft = U.el("div", {}, item.fact || "FACT: Verified truth.");
      ft.style.cssText = "font-size:28px;font-weight:900;";
      factCard.appendChild(ft);

      const mythCard = U.el("div", {});
      mythCard.style.cssText = "position:absolute;inset:0;padding:28px;background:#F3F4F6;color:#111827;display:flex;flex-direction:column;justify-content:center;gap:8px;box-sizing:border-box;";
      mythCard.appendChild(U.el("div", { className: "paper-kicker" }, "VIRAL CLAIM"));
      const mt = U.el("div", {}, item.claim || "MYTH: Claim text.");
      mt.style.cssText = "font-size:26px;font-weight:800;";
      const stamp = U.el("div", {}, "FALSE");
      stamp.style.cssText = "position:absolute;right:28px;top:24px;padding:6px 14px;border:4px solid #E11D2E;color:#E11D2E;font-weight:900;font-size:22px;transform:rotate(-12deg) scale(1.6);opacity:0;";
      mythCard.append(mt, stamp);

      wrap.append(factCard, mythCard);
      return { node: wrap, mythCard, stamp };
    },
    update(ctx, t, state) {
      const dt = t - Number(ctx.item.enter_at || 0);
      const sp = Math.max(0, Math.min(1, (dt - 0.8) / 0.25));
      const peel = Math.max(0, Math.min(1, (dt - 1.8) / 0.85));
      state.stamp.style.opacity = sp.toFixed(2);
      state.stamp.style.transform = `rotate(-12deg) scale(${(1.6 - 0.6 * sp).toFixed(2)})`;
      state.mythCard.style.transform = `translate3d(0,${(peel * 115).toFixed(1)}%,0) rotate(${(peel * 8).toFixed(1)}deg)`;
      state.mythCard.style.opacity = (1 - peel * 0.9).toFixed(2);
    },
  });
})();
