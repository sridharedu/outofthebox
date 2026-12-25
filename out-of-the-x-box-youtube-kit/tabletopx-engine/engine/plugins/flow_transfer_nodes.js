/* Plugin: flow_transfer_nodes (Systems & Metaphors) */
(function () {
  const U = window.TabletopUtils;
  const C = () => window.TabletopComponents;
  window.TabletopPlugins.register({
    id: "flow_transfer_nodes",
    name: "Flow Transfer Nodes",
    category: "systems_metaphors",
    tags: ["flow", "transfer", "money", "nodes", "wallets", "arc", "crypto"],
    moodAffinity: ["analytical", "mystery", "reveal"],
    defaultDuration: 5.5,
    defaultEntry: "z_drop",
    defaultSfx: "coin_clink",
    defaultSize: [740, 290],
    hasOwnShadow: true,
    description: "Two dashed vault nodes launching spinning token discs across a parabolic transfer arc while live balances update.",
    propsSchema: {
      from_label: { type: "string", default: "HOT WALLET" },
      to_label: { type: "string", default: "COLD VAULT" },
      amount: { type: "number", default: 42000 },
      preset: { type: "select", options: ["eth_coin", "btc_coin", "usdt_coin", "brand_token"], default: "eth_coin" },
    },
    sampleProps: {
      from_label: "CLIENT POOL",
      to_label: "OFFSHORE VAULT",
      amount: 30000,
      preset: "usdt_coin",
    },
    mount(ctx) {
      const { item } = ctx;
      const wrap = U.el("div", { className: "flow-nodes-wrap" });
      const left = U.el("div", { className: "wallet-slot flow-node" });
      left.appendChild(U.el("div", { className: "wallet-label" }, item.from_label || "SOURCE"));
      const lBal = U.el("div", { className: "wallet-balance" }, "$0");
      left.appendChild(lBal);

      const right = U.el("div", { className: "wallet-slot flow-node" });
      right.appendChild(U.el("div", { className: "wallet-label" }, item.to_label || "TARGET"));
      const rBal = U.el("div", { className: "wallet-balance" }, "$0");
      right.appendChild(rBal);

      const arc = U.svgEl("svg", { viewBox: "0 0 280 140", class: "flow-arc-svg" });
      arc.appendChild(U.svgEl("path", { d: "M 16 105 Q 140 10 264 105", fill: "none", stroke: "rgba(225,29,46,0.55)", "stroke-width": 4, "stroke-dasharray": "10 8" }));
      const token = U.el("div", { className: "flow-token" });
      token.appendChild(C().createPresetStickerSvg(item.preset || "eth_coin", item));
      wrap.append(left, arc, right, token);
      return { node: wrap, lBal, rBal, token };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const total = U.num(item.amount, 42000);
      const p = U.phase(t, U.num(item.enter_at, 0) + 0.4, 2.4);
      const transferred = U.outCubic(p) * total;
      state.lBal.textContent = U.formatNumber(Math.max(0, total - transferred), { prefix: "$", decimals: 0 });
      state.rBal.textContent = U.formatNumber(transferred, { prefix: "$", decimals: 0 });
      const loopP = (p * 2.0) % 1;
      const vis = p > 0 && p < 0.99;
      state.token.style.opacity = vis ? "1" : "0";
      const x = U.lerp(24, 76, loopP);
      const y = 50 - Math.sin(Math.PI * loopP) * 34;
      state.token.style.left = `${x.toFixed(1)}%`;
      state.token.style.top = `${y.toFixed(1)}%`;
      state.token.style.transform = `translate(-50%, -50%) perspective(600px) rotateY(${(loopP * 360).toFixed(1)}deg)`;
    },
  });
})();
