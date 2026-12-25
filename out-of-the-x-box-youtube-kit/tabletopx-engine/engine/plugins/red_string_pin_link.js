/* Plugin: red_string_pin_link (Connectors & Callouts) */
(function () {
  const U = window.TabletopUtils;
  window.TabletopPlugins.register({
    id: "red_string_pin_link",
    name: "Red String Pin Link",
    category: "connectors_callouts",
    tags: ["string", "evidence", "detective", "link", "connection", "pins"],
    moodAffinity: ["mystery", "reveal"],
    defaultDuration: 4.5,
    defaultEntry: "z_drop",
    defaultSfx: "tape_rip",
    defaultSize: [520, 220],
    hasOwnShadow: true,
    description: "Two glossy pushpins linked by taut sagging crimson evidence string drawing smoothly from pin A to pin B.",
    propsSchema: {
      from_label: { type: "string", default: "ENTITY A" },
      to_label: { type: "string", default: "SHELL B" },
      sag: { type: "number", default: 46 },
    },
    sampleProps: {
      from_label: "HOLDING CO.",
      to_label: "OFFSHORE TRUST",
      sag: 52,
    },
    mount(ctx) {
      const { item, width, height } = ctx;
      const wrap = U.el("div", { className: "red-string-wrap" });
      const svg = U.svgEl("svg", { viewBox: `0 0 ${width} ${height}`, class: "connector-svg" });
      const ax = 68, ay = height * 0.42;
      const bx = width - 68, by = height * 0.42;
      const sag = U.num(item.sag, 46);
      const d = `M ${ax} ${ay} Q ${width / 2} ${ay + sag} ${bx} ${by}`;
      const shadowPath = U.svgEl("path", { d, fill: "none", stroke: "rgba(0,0,0,0.45)", "stroke-width": 8, "stroke-linecap": "round", transform: "translate(0, 12)" });
      const path = U.svgEl("path", { d, fill: "none", stroke: item.color || "#E11D2E", "stroke-width": 5, "stroke-linecap": "round" });
      svg.append(shadowPath, path);
      wrap.appendChild(svg);
      const pinA = U.el("div", { className: "pin-node", style: { left: `${ax}px`, top: `${ay}px` } });
      pinA.append(U.el("span", { className: "pin-head" }), U.el("span", { className: "pin-tag" }, item.from_label || "NODE A"));
      const pinB = U.el("div", { className: "pin-node", style: { left: `${bx}px`, top: `${by}px` } });
      pinB.append(U.el("span", { className: "pin-head" }), U.el("span", { className: "pin-tag" }, item.to_label || "NODE B"));
      wrap.append(pinA, pinB);
      const approxLen = Math.hypot(bx - ax, by - ay) * 1.25;
      path.style.strokeDasharray = `${approxLen}`;
      shadowPath.style.strokeDasharray = `${approxLen}`;
      return { node: wrap, path, shadowPath, len: approxLen };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const p = U.outCubic(U.phase(t, U.num(item.enter_at, 0) + 0.15, 0.72));
      const offset = (state.len * (1 - p)).toFixed(1);
      state.path.style.strokeDashoffset = offset;
      state.shadowPath.style.strokeDashoffset = offset;
    },
  });
})();
