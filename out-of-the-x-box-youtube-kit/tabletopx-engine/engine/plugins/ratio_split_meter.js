/* Plugin: ratio_split_meter (Data & Finance) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "ratio_split_meter",
    name: "Ratio Split Meter",
    category: "data_finance",
    tags: ["ratio", "split", "percent", "meter", "share", "vs", "contrast"],
    moodAffinity: ["analytical", "reveal"],
    defaultDuration: 4.5,
    defaultEntry: "slide_in",
    defaultSfx: "card_thud",
    defaultSize: [680, 210],
    description: "Dual-segment tug-of-war proportion bar splitting cleanly to contrast two competing numbers or shares.",
    propsSchema: {
      title: { type: "string", default: "CLAIMED VS. ACTUAL" },
      left_label: { type: "string", default: "RECOVERED" },
      right_label: { type: "string", default: "MISSING" },
      left_pct: { type: "number", default: 18 },
    },
    sampleProps: {
      title: "FUND BREAKDOWN",
      left_label: "LIQUID RESERVES",
      right_label: "UNACCOUNTED",
      left_pct: 22,
    },
    mount(ctx) {
      const { item } = ctx;
      const card = U.el("div", { className: "ratio-card" });
      card.appendChild(U.el("div", { className: "data-card-title" }, item.title || "SPLIT RATIO"));
      const nums = U.el("div", { className: "ratio-nums" });
      const leftTxt = U.el("span", { className: "ratio-left-txt" }, "0%");
      const rightTxt = U.el("span", { className: "ratio-right-txt" }, "100%");
      nums.append(leftTxt, rightTxt);
      const track = U.el("div", { className: "ratio-track" });
      const leftBar = U.el("div", { className: "ratio-fill-left" });
      const rightBar = U.el("div", { className: "ratio-fill-right" });
      track.append(leftBar, rightBar);
      const labels = U.el("div", { className: "ratio-labels" });
      labels.append(U.el("span", {}, item.left_label || "SIDE A"), U.el("span", {}, item.right_label || "SIDE B"));
      card.append(nums, track, labels);
      U.addGrain(card);
      return { node: card, leftBar, rightBar, leftTxt, rightTxt };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const target = U.clamp(U.num(item.left_pct, 25), 0, 100);
      const p = U.outCubic(U.phase(t, U.num(item.enter_at, 0) + 0.25, 1.1));
      const curL = U.lerp(50, target, p);
      const curR = 100 - curL;
      state.leftBar.style.width = `${curL.toFixed(1)}%`;
      state.rightBar.style.width = `${curR.toFixed(1)}%`;
      state.leftTxt.textContent = `${Math.round(curL)}%`;
      state.rightTxt.textContent = `${Math.round(curR)}%`;
    },
  });
})();
