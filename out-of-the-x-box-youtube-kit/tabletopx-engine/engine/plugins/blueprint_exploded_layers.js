/* Plugin: blueprint_exploded_layers (Systems & Metaphors) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "blueprint_exploded_layers",
    name: "Blueprint Exploded Layers",
    category: "systems_metaphors",
    aliases: ["exploded_layers"],
    tags: ["blueprint", "3d", "layers", "stack", "hardware"],
    moodAffinity: ["analytical", "reveal"],
    defaultDuration: 5.5,
    defaultEntry: "place",
    defaultSfx: "paper_slap",
    defaultSize: [680, 400],
    description: "3D Z-axis stack separating a chip, rocket, or system into labeled technical layers.",
    propsSchema: {
      title: { type: "string", default: "SYSTEM STACK" },
      layers: { type: "string", default: "UI LAYER,AGENT CORE,TOOLS API,SANDBOX" },
    },
    sampleProps: {
      title: "ARCHITECTURE STACK",
      layers: "INTERFACE,PLANNER,EXECUTION,KERNEL",
    },
    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "paper-card paper-dark" });
      card.style.cssText = "position:relative;width:100%;height:100%;padding:22px;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;border:1px solid rgba(56,189,248,0.35);background:#0B1220;";
      card.appendChild(U.el("div", { className: "paper-kicker" }, item.title || "SYSTEM STACK"));
      const stage = U.el("div", {});
      stage.style.cssText = "position:relative;flex:1;width:100%;display:grid;place-items:center;";
      const names = String(item.layers || "UI,CORE,API,KERNEL").split(",").map((s) => s.trim()).slice(0, 4);
      const colors = ["#38BDF8", "#FACC15", "#E11D2E", "#10B981"];
      const plates = names.map((name, i) => {
        const p = U.el("div", {}, name);
        p.style.cssText = `position:absolute;width:360px;height:66px;display:grid;place-items:center;font-weight:800;letter-spacing:0.12em;color:#F8FAFC;background:rgba(15,23,42,0.88);border:2px solid ${colors[i % colors.length]};border-radius:8px;transform:rotateX(52deg) rotateZ(-14deg);`;
        stage.appendChild(p);
        return p;
      });
      card.appendChild(stage);
      return { node: card, plates };
    },
    update(ctx, t, state) {
      const p = Math.max(0, Math.min(1, (t - Number(ctx.item.enter_at || 0) - 0.3) / 1.4));
      const e = 1 - Math.pow(1 - p, 3);
      const n = state.plates.length;
      state.plates.forEach((el, i) => {
        const off = (i - (n - 1) / 2) * 58 * e;
        el.style.transform = `translate3d(0,${off.toFixed(1)}px,0) rotateX(48deg) rotateZ(-12deg)`;
      });
    },
  });
})();
