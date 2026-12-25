/* Plugin: conveyor_loop (Systems & Metaphors) */
(function () {
  const U = window.TabletopUtils;
  const M = () => window.TabletopMotion;
  const C = () => window.TabletopComponents;
  window.TabletopPlugins.register({
    id: "conveyor_loop",
    name: "Conveyor Belt Loop",
    category: "systems_metaphors",
    aliases: ["conveyor_belt"],
    tags: ["conveyor", "loop", "carousel", "cycle", "system", "luggage", "flow"],
    moodAffinity: ["analytical", "mystery", "reveal"],
    defaultDuration: 7.0,
    defaultEntry: "z_drop",
    defaultSfx: "card_thud",
    defaultSize: [1160, 560],
    hasOwnShadow: true,
    description: "Stadium-shaped moving rubber carousel with dashed caution rail, riding luggage/coin/tag props, and optional center headline slam strip.",
    propsSchema: {
      straight: { type: "number", default: 560 },
      radius: { type: "number", default: 175 },
      belt_width: { type: "number", default: 96 },
      speed: { type: "number", default: 185 },
      riders: { type: "json", default: [] },
      center_strip: { type: "json", default: null },
    },
    sampleProps: {
      straight: 520,
      radius: 155,
      belt_width: 90,
      speed: 190,
      center_strip: {
        label: "WHO CLAIMED IT?",
        headline: "NOBODY YET.",
        variant: "crimson",
        enter_at: 1.4,
        rotate: -1.8,
      },
      riders: [
        { preset: "suitcase", label: "OCT 29", accent: "#E11D2E", size: 120 },
        { type: "tag", label: "THE BOTS", variant: "light" },
        { preset: "eth_coin", size: 78 },
        { preset: "usdt_coin", size: 78 },
      ],
    },
    mount(ctx) {
      const { item, width, height } = ctx;
      const wrap = U.el("div", { className: "conveyor-wrap" });
      const canvas = document.createElement("canvas");
      const dprInfo = U.drawDprCanvas(canvas, width, height);
      wrap.appendChild(canvas);

      const cx = width / 2;
      const cy = height / 2;
      const straight = Math.max(120, U.num(item.straight, width * 0.44));
      const radius = Math.max(80, U.num(item.radius, height * 0.31));
      const beltWidth = U.num(item.belt_width, 94);
      const speed = U.num(item.speed, 170);
      const beltSpec = { x: cx, y: cy, straight, radius, speed };

      let centerStrip = null;
      if (item.center_strip) {
        const cs = item.center_strip;
        centerStrip = U.el("div", { className: `conveyor-center-strip paper-${cs.variant === "crimson" ? "crimson" : cs.variant === "amber" ? "amber" : "light"} torn-paper` });
        centerStrip.style.setProperty("--torn-points", U.makeTornPolygon(`${item.id}_strip`, 460, 140));
        if (cs.label) centerStrip.appendChild(U.el("div", { className: "paper-kicker" }, cs.label));
        centerStrip.appendChild(U.el("div", { className: "conveyor-strip-headline" }, cs.headline || "HEADLINE"));
        U.addGrain(centerStrip);
        wrap.appendChild(centerStrip);
      }

      const riderList = Array.isArray(item.riders) && item.riders.length ? item.riders : [{ preset: "suitcase", label: "LOT 01", size: 120 }, { preset: "eth_coin", size: 78 }];
      const total = 2 * straight + 2 * Math.PI * radius;
      const riders = riderList.map((r, i) => {
        const el = U.el("div", { className: "conveyor-rider" });
        const size = U.num(r.size, r.preset === "suitcase" ? 132 : 84);
        if (r.type === "tag") {
          el.classList.add("rider-tag", `price-tag-${r.variant || "light"}`);
          el.textContent = r.label || "TAG";
        } else {
          el.style.width = `${size}px`;
          el.style.height = `${r.preset === "suitcase" ? Math.round(size * 0.72) : size}px`;
          el.appendChild(C().createPresetStickerSvg(r.preset || "suitcase", r));
        }
        wrap.appendChild(el);
        return { el, data: r, offset: r.offset !== undefined ? U.num(r.offset) : (i / Math.max(1, riderList.length)) * total };
      });

      return { node: wrap, dprInfo, cx, cy, straight, radius, beltWidth, beltSpec, riders, centerStrip };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const { ctx: c, dpr, w, h } = state.dprInfo;
      const { cx, cy, straight, radius, beltWidth, beltSpec, riders, centerStrip } = state;

      function stadium(L, R) {
        c.beginPath();
        c.moveTo(cx - L / 2, cy - R);
        c.lineTo(cx + L / 2, cy - R);
        c.arc(cx + L / 2, cy, R, -Math.PI / 2, Math.PI / 2, false);
        c.lineTo(cx - L / 2, cy + R);
        c.arc(cx - L / 2, cy, R, Math.PI / 2, (3 * Math.PI) / 2, false);
        c.closePath();
      }

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);

      c.save();
      c.shadowColor = "rgba(0,0,0,0.55)";
      c.shadowBlur = 32;
      c.shadowOffsetY = 16;
      stadium(straight, radius + beltWidth * 0.56);
      c.fillStyle = "#101014";
      c.fill();
      c.restore();

      stadium(straight, radius + beltWidth * 0.56);
      c.strokeStyle = "#E11D2E";
      c.lineWidth = 8;
      c.stroke();

      stadium(straight, radius + beltWidth * 0.44);
      c.fillStyle = "#18181f";
      c.fill();

      stadium(straight, radius);
      c.strokeStyle = "#0e0e13";
      c.lineWidth = beltWidth;
      c.stroke();

      const slatPhase = M().conveyorSlatOffset(beltSpec, t, 42);
      stadium(straight, radius);
      c.strokeStyle = "#2b2c35";
      c.lineWidth = beltWidth - 10;
      c.setLineDash([12, 30]);
      c.lineDashOffset = -slatPhase;
      c.stroke();
      c.setLineDash([]);

      stadium(straight, radius);
      c.strokeStyle = "rgba(208,212,220,0.22)";
      c.lineWidth = 3;
      c.setLineDash([18, 56]);
      c.lineDashOffset = -slatPhase;
      c.stroke();
      c.setLineDash([]);

      stadium(straight, Math.max(24, radius - beltWidth * 0.52));
      c.fillStyle = "#111115";
      c.fill();
      c.strokeStyle = "rgba(208,212,220,0.22)";
      c.lineWidth = 3;
      c.stroke();

      for (const r of riders) {
        const pos = M().ride(beltSpec, t, r.offset);
        const vis = t >= U.num(r.data.enter_at, U.num(item.enter_at, 0));
        r.el.style.opacity = vis ? "1" : "0";
        r.el.style.left = `${pos.x.toFixed(1)}px`;
        r.el.style.top = `${pos.y.toFixed(1)}px`;
        r.el.style.transform = `translate(-50%, -50%) rotate(${(pos.rz * 0.25).toFixed(1)}deg)`;
      }

      if (centerStrip && item.center_strip) {
        const cs = item.center_strip;
        const enterAt = cs.enter_at !== undefined ? U.num(cs.enter_at) : U.num(item.enter_at, 0) + 0.8;
        const p = U.phase(t, enterAt, 0.26);
        const e = U.outBack(p, 1.25);
        const vis = t >= enterAt && (cs.exit_at === undefined || t < U.num(cs.exit_at) + 0.35);
        const exitFade = cs.exit_at !== undefined && t >= U.num(cs.exit_at) ? 1 - U.phase(t, cs.exit_at, 0.35) : 1;
        centerStrip.style.opacity = vis ? String(exitFade) : "0";
        centerStrip.style.transform = `translate(-50%, -50%) scale(${U.lerp(1.42, 1, e).toFixed(3)}) rotate(${U.num(cs.rotate, -1.6)}deg)`;
      }
    },
  });
})();
