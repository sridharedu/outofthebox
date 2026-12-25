/* Plugin: candlestick_ticker (Data & Finance) */
(function () {
  const U = window.TabletopUtils;
  function generateDefaultCandles(seedText, count = 28) {
    const r = U.seededRandom(seedText);
    const out = [];
    let price = 2620;
    for (let i = 0; i < count; i++) {
      const drift = i < 9 ? 18 : i < 18 ? -68 : i < 23 ? -28 : 42;
      const move = (r() - 0.5) * 140 + drift;
      const open = price;
      const close = Math.max(1220, open + move);
      const high = Math.max(open, close) + 25 + r() * 85;
      const low = Math.min(open, close) - 25 - r() * 85;
      out.push({ o: open, h: high, l: low, c: close });
      price = close;
    }
    return out;
  }

  window.TabletopPlugins.register({
    id: "candlestick_ticker",
    name: "Candlestick Ticker",
    category: "data_finance",
    aliases: ["candlestick_chart"],
    tags: ["crypto", "stock", "candles", "chart", "crash", "market", "trading"],
    moodAffinity: ["analytical", "tension", "reveal"],
    defaultDuration: 6.5,
    defaultEntry: "z_drop",
    defaultSfx: "card_thud",
    defaultSize: [900, 520],
    description: "High-DPI progressive OHLC candlestick chart with animated marker ellipses and pop-in highlighter callout badges.",
    propsSchema: {
      title: { type: "string", default: "ASSET // DAILY" },
      subtitle: { type: "string", default: "USD SPOT · 28 SESSIONS" },
      reveal_start: { type: "number", default: 0.35 },
      reveal_end: { type: "number", default: 3.9 },
      badges: { type: "json", default: [] },
      circles: { type: "json", default: [] },
    },
    sampleProps: {
      title: "ETHER // DAILY",
      subtitle: "SPOT PRICE · 28 SESSIONS",
      reveal_start: 0.25,
      reveal_end: 3.5,
      circles: [{ index: 16, rx: 42, ry: 58, enter_at: 2.3, duration: 0.5 }],
      badges: [
        { text: "ENTRY", variant: "amber", x_pct: 24, y_pct: 24, enter_at: 1.2, rotate: -4 },
        { text: "LIQUIDATED", variant: "crimson", x_pct: 66, y_pct: 68, enter_at: 3.0, rotate: 3 },
      ],
    },
    mount(ctx) {
      const { item, width, height } = ctx;
      const card = U.el("div", { className: "chart-card torn-paper" });
      card.style.setProperty("--torn-points", U.makeTornPolygon(item.id, width, height));
      const head = U.el("div", { className: "chart-header" });
      head.appendChild(U.el("span", { className: "chart-title" }, item.title || "ETHER // DAILY"));
      head.appendChild(U.el("span", { className: "chart-meta" }, item.subtitle || "USD SPOT"));
      card.appendChild(head);

      const canvasWrap = U.el("div", { className: "chart-canvas-wrap" });
      const canvas = document.createElement("canvas");
      const dprInfo = U.drawDprCanvas(canvas, Math.max(300, width - 84), Math.max(200, height - 122));
      canvasWrap.appendChild(canvas);
      const badges = (item.badges || []).map((b) => {
        const el = U.el("div", { className: `chart-badge chart-badge-${b.variant || "amber"}` }, b.text || "MARK");
        el.style.left = `${U.num(b.x_pct, 50)}%`;
        el.style.top = `${U.num(b.y_pct, 30)}%`;
        canvasWrap.appendChild(el);
        return { el, data: b };
      });
      card.appendChild(canvasWrap);
      U.addGrain(card);

      const candles = Array.isArray(item.candles) && item.candles.length ? item.candles : generateDefaultCandles(item.id, 28);
      let minP = Infinity, maxP = -Infinity;
      for (const c of candles) {
        if (c.l < minP) minP = c.l;
        if (c.h > maxP) maxP = c.h;
      }
      const padP = (maxP - minP) * 0.14 || 100;
      return { node: card, dprInfo, candles, minP: minP - padP, maxP: maxP + padP, badges };
    },
    update(ctx, t, state) {
      const { item } = ctx;
      const { ctx: c, dpr, w, h } = state.dprInfo;
      const { candles, minP, maxP, badges } = state;
      const rs = item.reveal_start !== undefined ? U.num(item.reveal_start) : U.num(item.enter_at, 0) + 0.35;
      const re = item.reveal_end !== undefined ? U.num(item.reveal_end) : rs + 3.6;
      const prog = U.phase(t, rs, Math.max(0.1, re - rs));
      const visibleCount = prog * candles.length;
      const yOf = (price) => h - 28 - ((price - minP) / Math.max(1, maxP - minP)) * (h - 52);

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      c.strokeStyle = "rgba(8,7,9,0.12)";
      c.lineWidth = 1;
      c.font = "600 13px 'JetBrains Mono', monospace";
      c.fillStyle = "rgba(8,7,9,0.58)";
      for (let g = 0; g <= 4; g++) {
        const val = U.lerp(minP, maxP, g / 4);
        const gy = yOf(val);
        c.beginPath();
        c.moveTo(68, gy);
        c.lineTo(w - 14, gy);
        c.stroke();
        c.fillText(`$${Math.round(val).toLocaleString()}`, 4, gy + 4);
      }

      const plotX = 76;
      const step = (w - 96) / candles.length;
      const bodyW = Math.max(6, step * 0.58);
      for (let i = 0; i < candles.length; i++) {
        if (i >= visibleCount) break;
        const alpha = U.clamp(visibleCount - i);
        const candle = candles[i];
        const cx = plotX + i * step + step / 2;
        const color = candle.c >= candle.o ? "#1A8A54" : "#E11D2E";
        c.globalAlpha = alpha;
        c.strokeStyle = color;
        c.fillStyle = color;
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(cx, yOf(candle.h));
        c.lineTo(cx, yOf(candle.l));
        c.stroke();
        const yTop = Math.min(yOf(candle.o), yOf(candle.c));
        c.fillRect(cx - bodyW / 2, yTop, bodyW, Math.max(4, Math.abs(yOf(candle.c) - yOf(candle.o))));
      }
      c.globalAlpha = 1;

      for (const circle of item.circles || []) {
        const cp = U.phase(t, U.num(circle.enter_at, rs + 1.5), Math.max(0.15, U.num(circle.duration, 0.45)));
        if (cp <= 0) continue;
        const idx = Math.max(0, Math.min(candles.length - 1, Math.round(U.num(circle.index, 12))));
        const cx = plotX + idx * step + step / 2;
        const cy = yOf((candles[idx].h + candles[idx].l) / 2);
        c.strokeStyle = circle.color || "#E11D2E";
        c.lineWidth = 5;
        c.lineCap = "round";
        c.beginPath();
        c.ellipse(cx, cy, U.num(circle.rx, 38), U.num(circle.ry, 36), -0.14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * U.outCubic(cp));
        c.stroke();
      }

      for (const b of badges) {
        const bp = U.phase(t, U.num(b.data.enter_at, rs + 1.2), 0.24);
        b.el.style.opacity = bp > 0 ? "1" : "0";
        b.el.style.transform = `translate(-50%, -50%) scale(${bp > 0 ? U.outBack(bp, 1.3).toFixed(3) : 0.6}) rotate(${U.num(b.data.rotate, -2)}deg)`;
      }
    },
  });
})();
