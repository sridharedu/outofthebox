/* Plugin: before_after_wipe (User Media) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "before_after_wipe",
    name: "Before / After Wipe",
    category: "user_media",
    aliases: ["compare_wipe"],
    tags: ["comparison", "before", "after", "slider", "satellite"],
    moodAffinity: ["reveal", "analytical"],
    defaultDuration: 5.0,
    defaultEntry: "place",
    defaultSfx: "paper_slap",
    defaultSize: [720, 400],
    description: "Vertical slider wipe across two aligned layers (satellite views, highways, urban change, or Claim vs. Reality).",
    propsSchema: {
      beforeLabel: { type: "string", default: "BEFORE" },
      afterLabel: { type: "string", default: "AFTER" },
    },
    sampleProps: { beforeLabel: "2018", afterLabel: "2026" },
    mount(ctx) {
      const { item } = ctx;
      const wrap = U.el("div", { className: "paper-card paper-dark" });
      wrap.style.cssText = "position:relative;width:100%;height:100%;overflow:hidden;border:2px solid rgba(255,255,255,0.18);border-radius:10px;";
      const before = U.el("div", {});
      before.style.cssText = "position:absolute;inset:0;background:linear-gradient(135deg,#1E293B,#0F172A);display:grid;place-items:center;font-size:38px;font-weight:900;color:#94A3B8;";
      before.textContent = item.beforeLabel || "BEFORE";
      const after = U.el("div", {});
      after.style.cssText = "position:absolute;inset:0;background:linear-gradient(135deg,#7F1D1D,#111827);display:grid;place-items:center;font-size:38px;font-weight:900;color:#FFFFFF;";
      after.textContent = item.afterLabel || "AFTER";
      const divider = U.el("div", {});
      divider.style.cssText = "position:absolute;top:0;bottom:0;width:4px;background:#FACC15;box-shadow:0 0 12px rgba(250,204,21,0.7);";
      wrap.append(before, after, divider);
      return { node: wrap, after, divider };
    },
    update(ctx, t, state) {
      const p = Math.max(0, Math.min(1, (t - Number(ctx.item.enter_at || 0) - 0.5) / 2.0));
      const pct = 10 + 80 * (0.5 - 0.5 * Math.cos(p * Math.PI));
      state.after.style.clipPath = `inset(0 ${(100 - pct).toFixed(2)}% 0 0)`;
      state.divider.style.left = `${pct.toFixed(2)}%`;
    },
  });
})();
