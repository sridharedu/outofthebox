/* TabletopX Reference Component Kit
 * Pure-time DOM + SVG + high-DPI Canvas builders and updaters.
 * Zero CSS transitions or wall-clock state; every pixel is a function of virtual time t.
 */
(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const M = window.TabletopMotion;
  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
  const lerp = (a, b, u) => a + (b - a) * u;
  const num = (v, fb = 0) => (Number.isFinite(Number(v)) ? Number(v) : fb);
  const safeId = (v) => String(v || "").replace(/[^a-zA-Z0-9_-]/g, "_");

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function addGrain(parent, className = "item-grain") {
    const g = document.createElement("div");
    g.className = className;
    g.setAttribute("aria-hidden", "true");
    parent.appendChild(g);
  }

  function seededRandom(seedText) {
    let state = 0x811c9dc5;
    for (const c of String(seedText)) state = Math.imul(state ^ c.charCodeAt(0), 0x01000193) >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let v = state;
      v = Math.imul(v ^ (v >>> 15), v | 1);
      v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
      return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeTornPolygon(id, width, height) {
    if (root.TabletopUtils && typeof root.TabletopUtils.makeTornPolygon === "function") {
      return root.TabletopUtils.makeTornPolygon(id, width, height);
    }
    const random = seededRandom(id);
    const points = [];
    const step = () => 4 + random() * 4;
    const wobble = (amount) => (random() - 0.5) * amount;
    for (let x = 0; x < width; x += step()) points.push([x, wobble(13)]);
    for (let y = 0; y < height; y += step()) points.push([width + wobble(13), y]);
    for (let x = width; x > 0; x -= step()) points.push([x, height + wobble(13)]);
    for (let y = height; y > 0; y -= step()) points.push([wobble(13), y]);
    return points.map(([x, y]) => `${((100 * x) / width).toFixed(2)}% ${((100 * y) / height).toFixed(2)}%`).join(",");
  }

  function addSafeRichText(parent, html) {
    const parsed = new DOMParser().parseFromString(String(html || ""), "text/html");
    const copy = (source, target) => {
      for (const child of source.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
          target.appendChild(document.createTextNode(child.textContent || ""));
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          const isHl = child.tagName === "SPAN" && child.hasAttribute("data-hl");
          const next = isHl ? document.createElement("span") : target;
          if (isHl) next.setAttribute("data-hl", safeId(child.getAttribute("data-hl")));
          copy(child, next);
          if (isHl) target.appendChild(next);
        }
      }
    };
    copy(parsed.body, parent);
  }

  // ---- Original & Reference Sticker Presets ----
  function createChatStickerSvg() {
    const svg = svgEl("svg", { viewBox: "0 0 460 320", role: "img", "aria-label": "Chat bubble" });
    svg.appendChild(
      svgEl("path", {
        d: "M55 48 Q55 28 78 28 H382 Q405 28 405 52 V222 Q405 246 381 246 H170 L96 292 L112 246 H78 Q55 246 55 222 Z",
        fill: "#E11D2E",
        stroke: "#111114",
        "stroke-width": "17",
        "stroke-linejoin": "round",
      })
    );
    for (const cx of [156, 230, 304]) svg.appendChild(svgEl("circle", { cx, cy: 140, r: 19, fill: "#F4F1EA" }));
    return svg;
  }

  function createCoffeeMugSvg() {
    const svg = svgEl("svg", { viewBox: "0 0 460 320", role: "img", "aria-label": "Coffee mug" });
    svg.appendChild(svgEl("ellipse", { cx: 224, cy: 278, rx: 146, ry: 18, fill: "#101a20", opacity: ".28" }));
    svg.appendChild(svgEl("path", { d: "M318 91 C409 78 423 119 416 170 C408 220 375 231 311 214", fill: "none", stroke: "#d7d1c4", "stroke-width": "45", "stroke-linecap": "round" }));
    svg.appendChild(svgEl("path", { d: "M318 91 C409 78 423 119 416 170 C408 220 375 231 311 214", fill: "none", stroke: "#293b45", "stroke-width": "9", "stroke-linecap": "round" }));
    svg.appendChild(svgEl("path", { d: "M91 80 Q210 65 331 82 L312 252 Q209 285 108 252 Z", fill: "#eee9dc", stroke: "#73818a", "stroke-width": "8", "stroke-linejoin": "round" }));
    svg.appendChild(svgEl("ellipse", { cx: 211, cy: 83, rx: 120, ry: 28, fill: "#ccc5b7", stroke: "#73818a", "stroke-width": "7" }));
    svg.appendChild(svgEl("ellipse", { cx: 211, cy: 85, rx: 99, ry: 19, fill: "#39271e" }));
    svg.appendChild(svgEl("path", { d: "M143 48 C125 26 155 15 139 -7 M218 46 C202 23 232 12 217 -10 M285 49 C271 30 299 18 286 0", fill: "none", stroke: "#e1e6e5", "stroke-width": "7", "stroke-linecap": "round", opacity: ".75" }));
    return svg;
  }

  function createCashNoteSvg() {
    const svg = svgEl("svg", { viewBox: "0 0 500 300", role: "img", "aria-label": "Printed note" });
    svg.appendChild(svgEl("path", { d: "M23 30 L474 22 L485 269 L30 281 L17 202 Z", fill: "#a8b9a1", stroke: "#526b5d", "stroke-width": "10", "stroke-linejoin": "round" }));
    svg.appendChild(svgEl("path", { d: "M43 49 L452 42 L462 244 L48 258 Z", fill: "none", stroke: "#dbe4d0", "stroke-width": "5", "stroke-dasharray": "6 5" }));
    svg.appendChild(svgEl("circle", { cx: 249, cy: 148, r: 69, fill: "#c5d0b8", stroke: "#667e6d", "stroke-width": "7" }));
    const seal = svgEl("text", { x: 249, y: 169, "text-anchor": "middle", fill: "#496150", "font-size": "62", "font-weight": "900", "font-family": "Arial, sans-serif" });
    seal.textContent = "X";
    svg.appendChild(seal);
    const note = svgEl("text", { x: 70, y: 102, fill: "#4e6453", "font-size": "22", "font-weight": "800", "letter-spacing": "4", "font-family": "Arial, sans-serif" });
    note.textContent = "FIELD NOTE";
    svg.appendChild(note);
    return svg;
  }

  function createCoinSvg(rim, face, ring, glyph, label) {
    const svg = svgEl("svg", { viewBox: "0 0 360 360", role: "img", "aria-label": label });
    const gradId = `cg_${safeId(label)}_${Math.abs(rim.charCodeAt(1) || 7)}`;
    const defs = svgEl("defs");
    const lg = svgEl("linearGradient", { id: gradId, x1: "0%", y1: "0%", x2: "100%", y2: "100%" });
    lg.appendChild(svgEl("stop", { offset: "0%", "stop-color": "#ffffff", "stop-opacity": "0.35" }));
    lg.appendChild(svgEl("stop", { offset: "50%", "stop-color": "#000000", "stop-opacity": "0" }));
    lg.appendChild(svgEl("stop", { offset: "100%", "stop-color": "#000000", "stop-opacity": "0.28" }));
    defs.appendChild(lg);
    svg.appendChild(defs);
    // Metallic rim base
    svg.appendChild(svgEl("circle", { cx: 180, cy: 192, r: 146, fill: ring }));
    svg.appendChild(svgEl("circle", { cx: 180, cy: 180, r: 146, fill: rim, stroke: "#f5edcf", "stroke-width": "12" }));
    svg.appendChild(svgEl("circle", { cx: 180, cy: 180, r: 118, fill: face, stroke: ring, "stroke-width": "5" }));
    svg.appendChild(svgEl("circle", { cx: 180, cy: 180, r: 146, fill: `url(#${gradId})` }));
    if (glyph === "ETH") {
      svg.appendChild(svgEl("polygon", { points: "180,78 124,182 180,214 236,182", fill: "#F4F1EA" }));
      svg.appendChild(svgEl("polygon", { points: "180,228 124,196 180,282 236,196", fill: "#C8D3E8" }));
    } else {
      const txt = svgEl("text", {
        x: 180,
        y: glyph.length > 1 ? 206 : 224,
        "text-anchor": "middle",
        fill: "#F4F1EA",
        "font-size": glyph.length > 1 ? "88" : "132",
        "font-weight": "900",
        "font-family": "Montserrat, Arial, sans-serif",
      });
      txt.textContent = glyph;
      svg.appendChild(txt);
    }
    return svg;
  }

  function createSuitcaseSvg(accent = "#D9A936", label = "OCT 29") {
    const svg = svgEl("svg", { viewBox: "0 0 340 240", role: "img", "aria-label": `Suitcase ${label}` });
    svg.appendChild(svgEl("rect", { x: 118, y: 18, width: 104, height: 38, rx: 12, fill: "none", stroke: "#2b3640", "stroke-width": "18" }));
    svg.appendChild(svgEl("rect", { x: 30, y: 48, width: 280, height: 170, rx: 22, fill: "#2e4150", stroke: "#18242e", "stroke-width": "10" }));
    for (const rx of [78, 124, 170, 216, 262]) {
      svg.appendChild(svgEl("line", { x1: rx, y1: 68, x2: rx, y2: 198, stroke: "#40586a", "stroke-width": "8", "stroke-linecap": "round" }));
    }
    // Stamped luggage tag
    svg.appendChild(svgEl("rect", { x: 190, y: 92, width: 106, height: 48, rx: 6, fill: accent, stroke: "#151a1c", "stroke-width": "4", transform: "rotate(-7 240 116)" }));
    const t = svgEl("text", { x: 243, y: 124, "text-anchor": "middle", fill: "#151a1c", "font-size": "21", "font-weight": "900", "font-family": "JetBrains Mono, monospace", transform: "rotate(-7 240 116)" });
    t.textContent = label;
    svg.appendChild(t);
    return svg;
  }

  function createKeyFobSvg() {
    const svg = svgEl("svg", { viewBox: "0 0 340 220", role: "img", "aria-label": "Key fob" });
    svg.appendChild(svgEl("circle", { cx: 88, cy: 110, r: 44, fill: "none", stroke: "#b7c4cd", "stroke-width": "14" }));
    svg.appendChild(svgEl("rect", { x: 124, y: 54, width: 170, height: 112, rx: 30, fill: "#1f2b33", stroke: "#5a6c78", "stroke-width": "8" }));
    svg.appendChild(svgEl("circle", { cx: 175, cy: 110, r: 16, fill: "#D9A936" }));
    svg.appendChild(svgEl("rect", { x: 208, y: 86, width: 58, height: 16, rx: 6, fill: "#5a6c78" }));
    svg.appendChild(svgEl("rect", { x: 208, y: 118, width: 42, height: 16, rx: 6, fill: "#D82937" }));
    return svg;
  }

  function createPresetStickerSvg(preset, item = {}) {
    switch (preset) {
      case "coffee_mug": return createCoffeeMugSvg();
      case "cash_note": return createCashNoteSvg();
      case "brand_token":
      case "coin": return createCoinSvg("#D9A936", "#193449", "#7c6222", "X", "Brand Token");
      case "eth_coin": return createCoinSvg("#7A93C9", "#24334C", "#3D5073", "ETH", "ETH Token");
      case "usdt_coin": return createCoinSvg("#2DA87C", "#134536", "#1B6B51", "₮", "USDT Token");
      case "btc_coin": return createCoinSvg("#E29837", "#4D2C0F", "#9E6418", "₿", "BTC Token");
      case "suitcase": return createSuitcaseSvg(item.accent || "#D9A936", item.label || "OCT 29");
      case "key_fob": return createKeyFobSvg();
      default: return createChatStickerSvg();
    }
  }

  // ---- Existing Core Components ----
  function createPaperItem(item, width, height) {
    const card = document.createElement("div");
    const variant =
      item.variant === "crimson" ? "paper-crimson" :
      item.variant === "dark" ? "paper-dark" :
      item.variant === "amber" ? "paper-amber" : "paper-light";
    card.className = `paper-card ${variant} torn-paper`;
    card.style.setProperty("--torn-points", makeTornPolygon(item.id, width, height));
    if (item.label) {
      const label = document.createElement("div");
      label.className = "paper-kicker";
      label.textContent = item.label;
      if (item.label_color) label.style.setProperty("--paper-kicker-color", item.label_color);
      card.appendChild(label);
    }
    const headline = document.createElement("h2");
    headline.className = "paper-headline";
    headline.textContent = item.headline || "";
    card.appendChild(headline);
    if (item.subline) {
      const sub = document.createElement("p");
      sub.className = "paper-subline";
      sub.textContent = item.subline;
      card.appendChild(sub);
    }
    addGrain(card);
    return card;
  }

  function createSticker(item, _w, _h, assetBaseUrl) {
    const wrap = document.createElement("div");
    wrap.className = "sticker-wrap";
    const art = document.createElement("div");
    art.className = "sticker-art";
    if (item.src) {
      const img = document.createElement("img");
      img.alt = item.alt || "Sticker";
      img.src = new URL(item.src, assetBaseUrl).href;
      img.style.cssText = "width:100%;height:100%;object-fit:contain;";
      art.appendChild(img);
    } else {
      art.appendChild(createPresetStickerSvg(item.preset, item));
    }
    wrap.appendChild(art);
    return wrap;
  }

  function createTerminal(item) {
    const card = document.createElement("div");
    card.className = "terminal-card";
    const header = document.createElement("div");
    header.className = "terminal-header";
    for (let i = 0; i < 3; i++) {
      const dot = document.createElement("span");
      dot.className = "terminal-dot";
      header.appendChild(dot);
    }
    const title = document.createElement("span");
    title.className = "terminal-title";
    title.textContent = item.title || "PROCESS // LIVE";
    header.appendChild(title);
    card.appendChild(header);

    const pills = [];
    for (const p of item.pills || []) {
      const pill = document.createElement("div");
      pill.className = "terminal-pill";
      pill.dataset.activateAt = String(num(p.activate_at));
      const check = document.createElement("span");
      check.className = "pill-check";
      check.textContent = "✓";
      pill.appendChild(check);
      const text = document.createElement("span");
      text.textContent = p.text || "STEP";
      pill.appendChild(text);
      card.appendChild(pill);
      pills.push(pill);
    }
    const cursor = document.createElement("div");
    cursor.className = "terminal-cursor";
    cursor.setAttribute("aria-hidden", "true");
    cursor.innerHTML = '<svg viewBox="0 0 38 48"><path d="M3 2 L3 37 L12 28 L19 45 L26 42 L19 25 L33 24 Z" fill="#D82937" stroke="#F4F1EA" stroke-width="2" stroke-linejoin="round"/></svg>';
    card.appendChild(cursor);
    addGrain(card);
    return { node: card, cursor, pills };
  }

  function createClipping(item) {
    const card = document.createElement("div");
    card.className = "clipping-card";
    const source = document.createElement("div");
    source.className = "clip-source";
    source.textContent = item.source || "FIELD REPORT";
    card.appendChild(source);
    const copy = document.createElement("p");
    copy.className = "clip-copy";
    addSafeRichText(copy, item.html || "");
    card.appendChild(copy);
    addGrain(card);
    return card;
  }

  // ---- NEW Reference Components ----
  function createPriceTag(item) {
    const tag = document.createElement("div");
    const variant = item.variant || "crimson";
    tag.className = `price-tag price-tag-${variant}`;
    if (item.string !== false) {
      const twine = document.createElement("div");
      twine.className = "tag-twine";
      tag.appendChild(twine);
    }
    const hole = document.createElement("span");
    hole.className = "tag-eyelet";
    tag.appendChild(hole);
    const content = document.createElement("div");
    content.className = "tag-content";
    const label = document.createElement("div");
    label.className = "tag-label";
    label.textContent = item.label || "PRICE";
    const value = document.createElement("div");
    value.className = "tag-value";
    value.textContent = item.value || "$0";
    content.append(label, value);
    if (item.sublabel) {
      const sub = document.createElement("div");
      sub.className = "tag-sublabel";
      sub.textContent = item.sublabel;
      content.appendChild(sub);
    }
    tag.appendChild(content);
    addGrain(tag);
    return { node: tag };
  }

  function formatCounterText(value, item) {
    const decimals = Math.max(0, Math.min(4, Math.trunc(num(item.decimals, 0))));
    const prefix = item.prefix !== undefined ? String(item.prefix) : "";
    const suffix = item.suffix !== undefined ? String(item.suffix) : "";
    const formatted = Number(value).toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return `${prefix}${formatted}${suffix}`;
  }

  function createCounter(item, width, height) {
    const card = document.createElement("div");
    const variant = item.variant === "dark" ? "counter-dark" : item.variant === "crimson" ? "counter-crimson" : "counter-light";
    card.className = `counter-card ${variant} torn-paper`;
    card.style.setProperty("--torn-points", makeTornPolygon(item.id, width, height));
    if (item.label) {
      const label = document.createElement("div");
      label.className = "counter-label";
      label.textContent = item.label;
      card.appendChild(label);
    }
    const readout = document.createElement("div");
    readout.className = "counter-readout";
    const initial = formatCounterText(M.counterValue(item, 0), item);
    readout.textContent = initial;
    card.appendChild(readout);
    if (item.caption) {
      const cap = document.createElement("div");
      cap.className = "counter-caption";
      cap.textContent = item.caption;
      card.appendChild(cap);
    }
    addGrain(card);
    return {
      node: card,
      readout,
      update(t) {
        const val = M.counterValue(item, t);
        const text = formatCounterText(val, item);
        if (this.readout.textContent !== text) this.readout.textContent = text;
        // Subtle odometer tick pulse while changing
        const prev = M.counterValue(item, Math.max(0, t - 0.04));
        const moving = Math.abs(val - prev) > 0.05;
        this.readout.style.transform = moving ? `translateY(${((Math.sin(t * 50) * 1.4)).toFixed(2)}px)` : "translateY(0)";
      },
    };
  }

  function createCalendar(item) {
    const cal = document.createElement("div");
    cal.className = "desk-calendar";
    const rings = document.createElement("div");
    rings.className = "cal-rings";
    for (let i = 0; i < 4; i++) {
      const ring = document.createElement("span");
      ring.className = "cal-ring";
      rings.appendChild(ring);
    }
    cal.appendChild(rings);

    const header = document.createElement("div");
    header.className = "cal-header";
    header.textContent = item.month || "NOVEMBER";
    cal.appendChild(header);

    const stage = document.createElement("div");
    stage.className = "cal-page-stage";
    const baseDay = document.createElement("div");
    baseDay.className = "cal-day cal-day-under";
    baseDay.textContent = String(item.to_day ?? item.day ?? "14");
    const topDay = document.createElement("div");
    topDay.className = "cal-day cal-day-over";
    topDay.textContent = String(item.day ?? "17");
    stage.append(baseDay, topDay);
    cal.appendChild(stage);

    const footer = document.createElement("div");
    footer.className = "cal-footer";
    footer.textContent = String(item.year ?? "2026");
    cal.appendChild(footer);
    addGrain(cal);

    return {
      node: cal,
      header,
      baseDay,
      topDay,
      update(t) {
        const flipAt = num(item.flip_at, num(item.enter_at, 0) + 1.1);
        const dur = Math.max(0.12, num(item.flip_duration, 0.45));
        const p = clamp((t - flipAt) / dur);
        const eased = M.outCubic(p);
        if (p < 0.001) {
          this.header.textContent = item.month || "NOVEMBER";
          this.topDay.textContent = String(item.day ?? "17");
          this.topDay.style.transform = "rotateX(0deg)";
          this.topDay.style.opacity = "1";
          this.baseDay.textContent = String(item.to_day ?? item.day ?? "14");
        } else {
          this.header.textContent = p > 0.5 && item.to_month ? item.to_month : (item.month || "NOVEMBER");
          this.topDay.textContent = String(item.day ?? "17");
          this.baseDay.textContent = String(item.to_day ?? item.day ?? "14");
          const angle = -180 * eased;
          this.topDay.style.transform = `perspective(900px) rotateX(${angle.toFixed(2)}deg)`;
          this.topDay.style.opacity = p < 0.85 ? "1" : String(1 - (p - 0.85) / 0.15);
        }
      },
    };
  }

  function createStopwatch(item) {
    const wrap = document.createElement("div");
    wrap.className = "stopwatch-card";
    const svg = svgEl("svg", { viewBox: "0 0 320 350", class: "stopwatch-svg", role: "img", "aria-label": item.label || "Stopwatch" });
    // Crown & side pusher
    svg.appendChild(svgEl("rect", { x: 140, y: 8, width: 40, height: 28, rx: 6, fill: "#b7c4cd", stroke: "#151a1c", "stroke-width": "5" }));
    svg.appendChild(svgEl("rect", { x: 128, y: 30, width: 64, height: 18, rx: 4, fill: "#7a8994", stroke: "#151a1c", "stroke-width": "4" }));
    svg.appendChild(svgEl("rect", { x: 242, y: 52, width: 22, height: 34, rx: 6, fill: "#b7c4cd", stroke: "#151a1c", "stroke-width": "4", transform: "rotate(38 253 69)" }));
    // Case & face
    svg.appendChild(svgEl("circle", { cx: 160, cy: 190, r: 136, fill: "#c6d0d6", stroke: "#151a1c", "stroke-width": "8" }));
    svg.appendChild(svgEl("circle", { cx: 160, cy: 190, r: 118, fill: "#F1EEE5", stroke: "#5b6a75", "stroke-width": "4" }));
    // Sweeping wedge
    const wedge = svgEl("path", { d: "M 160 190", fill: item.wedge_color || "rgba(216, 41, 55, 0.34)" });
    svg.appendChild(wedge);
    // Dial ticks
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const major = i % 5 === 0;
      const r1 = major ? 94 : 104;
      const r2 = 112;
      svg.appendChild(
        svgEl("line", {
          x1: (160 + Math.cos(a) * r1).toFixed(1),
          y1: (190 + Math.sin(a) * r1).toFixed(1),
          x2: (160 + Math.cos(a) * r2).toFixed(1),
          y2: (190 + Math.sin(a) * r2).toFixed(1),
          stroke: major ? "#151a1c" : "#6c7680",
          "stroke-width": major ? 4.5 : 2,
          "stroke-linecap": "round",
        })
      );
    }
    const readout = svgEl("text", { x: 160, y: 248, "text-anchor": "middle", fill: "#151a1c", "font-size": "28", "font-weight": "800", "font-family": "JetBrains Mono, monospace" });
    readout.textContent = "00.0s";
    svg.appendChild(readout);

    const labelTxt = svgEl("text", { x: 160, y: 140, "text-anchor": "middle", fill: "#525b64", "font-size": "16", "font-weight": "700", "letter-spacing": "2", "font-family": "JetBrains Mono, monospace" });
    labelTxt.textContent = item.label || "ELAPSED";
    svg.appendChild(labelTxt);

    const hand = svgEl("line", { x1: 160, y1: 190, x2: 160, y2: 92, stroke: "#D82937", "stroke-width": "7", "stroke-linecap": "round" });
    svg.appendChild(hand);
    svg.appendChild(svgEl("circle", { cx: 160, cy: 190, r: 10, fill: "#151a1c" }));
    wrap.appendChild(svg);

    return {
      node: wrap,
      wedge,
      hand,
      readout,
      update(t) {
        const startAt = num(item.start_at, num(item.enter_at, 0));
        const endAt = num(item.end_at, startAt + 6);
        const span = Math.max(0.001, endAt - startAt);
        const p = clamp((t - startAt) / span);
        const displayMax = num(item.max_seconds, 12);
        const sweepDeg = clamp(p * num(item.max_angle, 270), 0, 359.5);
        const rad = ((sweepDeg - 90) * Math.PI) / 180;
        const r = 108;
        const x2 = 160 + Math.cos(rad) * r;
        const y2 = 190 + Math.sin(rad) * r;
        if (sweepDeg > 0.5) {
          const largeArc = sweepDeg > 180 ? 1 : 0;
          this.wedge.setAttribute("d", `M 160 190 L 160 ${190 - r} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`);
        } else {
          this.wedge.setAttribute("d", "M 160 190");
        }
        const hx = 160 + Math.cos(rad) * 98;
        const hy = 190 + Math.sin(rad) * 98;
        this.hand.setAttribute("x2", hx.toFixed(1));
        this.hand.setAttribute("y2", hy.toFixed(1));
        this.readout.textContent = `${(p * displayMax).toFixed(1)}s`;
      },
    };
  }

  function createSwitch(item) {
    const plate = document.createElement("div");
    plate.className = "rocker-plate";
    for (const pos of ["screw-tl", "screw-tr", "screw-bl", "screw-br"]) {
      const screw = document.createElement("span");
      screw.className = `plate-screw ${pos}`;
      plate.appendChild(screw);
    }
    const label = document.createElement("div");
    label.className = "switch-label";
    label.textContent = item.label || "CONTROL";
    plate.appendChild(label);

    const slot = document.createElement("div");
    slot.className = "rocker-slot";
    const toggle = document.createElement("div");
    toggle.className = "rocker-paddle";
    const stateText = document.createElement("span");
    stateText.className = "rocker-state";
    stateText.textContent = item.off_label || "OFF";
    const indicator = document.createElement("span");
    indicator.className = "rocker-led";
    toggle.append(indicator, stateText);
    slot.appendChild(toggle);
    plate.appendChild(slot);
    addGrain(plate);

    return {
      node: plate,
      toggle,
      stateText,
      indicator,
      update(t) {
        const toggleAt = num(item.toggle_at, num(item.enter_at, 0) + 1.0);
        const isOn = t >= toggleAt;
        const p = clamp((t - toggleAt) / 0.14);
        const tilt = isOn ? lerp(-14, 14, M.outCubic(p)) : -14;
        this.toggle.classList.toggle("on", isOn);
        this.toggle.style.transform = `perspective(500px) rotateX(${tilt.toFixed(1)}deg)`;
        this.stateText.textContent = isOn ? (item.on_label || "ON") : (item.off_label || "OFF");
      },
    };
  }

  function createWalletSlot(item) {
    const slot = document.createElement("div");
    slot.className = "wallet-slot";
    const label = document.createElement("div");
    label.className = "wallet-label";
    label.textContent = item.label || "WALLET";
    const balance = document.createElement("div");
    balance.className = "wallet-balance";
    balance.textContent = item.balance || "";
    slot.append(label, balance);
    return {
      node: slot,
      balance,
      update(t) {
        if (!Array.isArray(item.keys) || !item.keys.length) return;
        const val = M.counterValue(item, t);
        const txt = formatCounterText(val, item);
        if (this.balance.textContent !== txt) this.balance.textContent = txt;
      },
    };
  }

  // ---- Progressive High-DPI Candlestick Chart ----
  function generateDefaultCandles(seedText, count = 28) {
    const r = seededRandom(seedText);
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

  function createCandlestickChart(item, width, height) {
    const card = document.createElement("div");
    card.className = "chart-card torn-paper";
    card.style.setProperty("--torn-points", makeTornPolygon(item.id, width, height));

    const head = document.createElement("div");
    head.className = "chart-header";
    const title = document.createElement("span");
    title.className = "chart-title";
    title.textContent = item.title || "ETHER // DAILY";
    const meta = document.createElement("span");
    meta.className = "chart-meta";
    meta.textContent = item.subtitle || "USD SPOT";
    head.append(title, meta);
    card.appendChild(head);

    const canvasWrap = document.createElement("div");
    canvasWrap.className = "chart-canvas-wrap";
    const canvas = document.createElement("canvas");
    const cw = Math.max(300, width - 84);
    const ch = Math.max(200, height - 122);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;
    canvasWrap.appendChild(canvas);

    // Timed highlighter badges over the chart
    const badgeNodes = (item.badges || []).map((b) => {
      const el = document.createElement("div");
      el.className = `chart-badge chart-badge-${b.variant || "amber"}`;
      el.textContent = b.text || "MARK";
      el.style.left = `${num(b.x_pct, 50)}%`;
      el.style.top = `${num(b.y_pct, 30)}%`;
      canvasWrap.appendChild(el);
      return { el, data: b };
    });

    card.appendChild(canvasWrap);
    addGrain(card);

    const candles = Array.isArray(item.candles) && item.candles.length ? item.candles : generateDefaultCandles(item.id, 28);
    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of candles) {
      if (c.l < minP) minP = c.l;
      if (c.h > maxP) maxP = c.h;
    }
    const padP = (maxP - minP) * 0.14 || 100;
    minP -= padP;
    maxP += padP;

    const ctx = canvas.getContext("2d");
    const yOf = (price) => ch - 28 - ((price - minP) / Math.max(1, maxP - minP)) * (ch - 52);

    return {
      node: card,
      lastProgress: -1,
      update(t) {
        const rs = num(item.reveal_start, num(item.enter_at, 0) + 0.35);
        const re = num(item.reveal_end, rs + 3.6);
        const prog = clamp((t - rs) / Math.max(0.1, re - rs));
        const visibleCount = prog * candles.length;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cw, ch);

        // Soft paper gridlines
        ctx.strokeStyle = "rgba(21,26,28,0.11)";
        ctx.lineWidth = 1;
        ctx.font = "600 13px 'JetBrains Mono', monospace";
        ctx.fillStyle = "rgba(21,26,28,0.52)";
        const gridSteps = 4;
        for (let g = 0; g <= gridSteps; g++) {
          const val = lerp(minP, maxP, g / gridSteps);
          const gy = yOf(val);
          ctx.beginPath();
          ctx.moveTo(64, gy);
          ctx.lineTo(cw - 14, gy);
          ctx.stroke();
          ctx.fillText(`$${Math.round(val).toLocaleString()}`, 4, gy + 4);
        }

        const plotX = 72;
        const plotW = cw - 92;
        const step = plotW / candles.length;
        const bodyW = Math.max(6, step * 0.58);

        for (let i = 0; i < candles.length; i++) {
          if (i >= visibleCount) break;
          const localAlpha = clamp(visibleCount - i);
          const c = candles[i];
          const cx = plotX + i * step + step / 2;
          const up = c.c >= c.o;
          const color = up ? "#1A8A54" : "#D82937";
          ctx.globalAlpha = localAlpha;
          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = 2.5;
          // Wick
          ctx.beginPath();
          ctx.moveTo(cx, yOf(c.h));
          ctx.lineTo(cx, yOf(c.l));
          ctx.stroke();
          // Body
          const yTop = Math.min(yOf(c.o), yOf(c.c));
          const bHeight = Math.max(4, Math.abs(yOf(c.c) - yOf(c.o)));
          ctx.fillRect(cx - bodyW / 2, yTop, bodyW, bHeight);
        }
        ctx.globalAlpha = 1;

        // Animated red marker circles
        for (const circle of item.circles || []) {
          const cp = clamp((t - num(circle.enter_at, rs + 1.5)) / Math.max(0.15, num(circle.duration, 0.45)));
          if (cp <= 0) continue;
          const idx = Math.max(0, Math.min(candles.length - 1, Math.round(num(circle.index, 8))));
          const c = candles[idx];
          const cx = plotX + idx * step + step / 2;
          const cy = yOf((c.h + c.l) / 2);
          ctx.strokeStyle = circle.color || "#D82937";
          ctx.lineWidth = 5;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.ellipse(cx, cy, num(circle.rx, 36), num(circle.ry, 32), -0.14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * M.outCubic(cp));
          ctx.stroke();
        }

        // Timed highlighter badges
        for (const b of badgeNodes) {
          const bp = clamp((t - num(b.data.enter_at, rs + 1.2)) / 0.24);
          const e = M.outBack(bp, 1.3);
          b.el.style.opacity = bp > 0 ? "1" : "0";
          b.el.style.transform = `translate(-50%, -50%) scale(${bp > 0 ? e.toFixed(3) : 0.6}) rotate(${num(b.data.rotate, -2)}deg)`;
        }
      },
    };
  }

  // ---- High-DPI Stadium Conveyor Belt Loop ----
  function createConveyorBelt(item, width, height) {
    const wrap = document.createElement("div");
    wrap.className = "conveyor-wrap";
    const canvas = document.createElement("canvas");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    wrap.appendChild(canvas);

    const cx = width / 2;
    const cy = height / 2;
    const straight = Math.max(120, num(item.straight, width * 0.44));
    const radius = Math.max(90, num(item.radius, height * 0.31));
    const beltWidth = num(item.belt_width, 96);
    const speed = num(item.speed, 165);
    const beltSpec = { x: cx, y: cy, straight, radius, speed };

    // Optional center slamming headline strip inside the recessed well
    let centerStrip = null;
    if (item.center_strip) {
      centerStrip = document.createElement("div");
      centerStrip.className = `conveyor-center-strip ${item.center_strip.variant === "crimson" ? "paper-crimson" : item.center_strip.variant === "amber" ? "paper-amber" : "paper-light"} torn-paper`;
      centerStrip.style.setProperty("--torn-points", makeTornPolygon(`${item.id}_strip`, 460, 140));
      if (item.center_strip.label) {
        const l = document.createElement("div");
        l.className = "paper-kicker";
        l.textContent = item.center_strip.label;
        centerStrip.appendChild(l);
      }
      const h = document.createElement("div");
      h.className = "conveyor-strip-headline";
      h.textContent = item.center_strip.headline || "HEADLINE";
      centerStrip.appendChild(h);
      addGrain(centerStrip);
      wrap.appendChild(centerStrip);
    }

    // Riding props attached to the belt loop
    const riders = (item.riders || []).map((r, i) => {
      const el = document.createElement("div");
      el.className = "conveyor-rider";
      const size = num(r.size, r.preset === "suitcase" ? 132 : 84);
      el.style.width = `${size}px`;
      el.style.height = `${r.preset === "suitcase" ? Math.round(size * 0.72) : size}px`;
      if (r.type === "tag") {
        el.classList.add("rider-tag", `price-tag-${r.variant || "amber"}`);
        el.textContent = r.label || "TAG";
        el.style.width = "auto";
        el.style.height = "auto";
      } else {
        el.appendChild(createPresetStickerSvg(r.preset || "suitcase", r));
      }
      wrap.appendChild(el);
      const total = 2 * straight + 2 * Math.PI * radius;
      return { el, data: r, offset: r.offset !== undefined ? num(r.offset) : (i / Math.max(1, (item.riders || []).length)) * total };
    });

    const ctx = canvas.getContext("2d");
    function drawStadiumPath(c, L, R) {
      c.beginPath();
      c.moveTo(cx - L / 2, cy - R);
      c.lineTo(cx + L / 2, cy - R);
      c.arc(cx + L / 2, cy, R, -Math.PI / 2, Math.PI / 2, false);
      c.lineTo(cx - L / 2, cy + R);
      c.arc(cx - L / 2, cy, R, Math.PI / 2, (3 * Math.PI) / 2, false);
      c.closePath();
    }

    return {
      node: wrap,
      update(t) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        // Drop shadow under carousel
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.45)";
        ctx.shadowBlur = 30;
        ctx.shadowOffsetY = 14;
        drawStadiumPath(ctx, straight, radius + beltWidth * 0.56);
        ctx.fillStyle = "#111b23";
        ctx.fill();
        ctx.restore();

        // Outer yellow caution rail
        drawStadiumPath(ctx, straight, radius + beltWidth * 0.56);
        ctx.strokeStyle = "#D9A936";
        ctx.lineWidth = 10;
        ctx.stroke();

        // Dark steel track base
        drawStadiumPath(ctx, straight, radius + beltWidth * 0.44);
        ctx.fillStyle = "#202b33";
        ctx.fill();

        // Moving rubber slats drawn deterministically with setLineDash offset
        drawStadiumPath(ctx, straight, radius);
        ctx.strokeStyle = "#192229";
        ctx.lineWidth = beltWidth;
        ctx.stroke();

        const slatPhase = M.conveyorSlatOffset(beltSpec, t, 42);
        drawStadiumPath(ctx, straight, radius);
        ctx.strokeStyle = "#31414c";
        ctx.lineWidth = beltWidth - 10;
        ctx.setLineDash([12, 30]);
        ctx.lineDashOffset = -slatPhase;
        ctx.stroke();
        ctx.setLineDash([]);

        // Subtle center guide chevrons
        drawStadiumPath(ctx, straight, radius);
        ctx.strokeStyle = "rgba(217,169,54,0.22)";
        ctx.lineWidth = 3;
        ctx.setLineDash([18, 56]);
        ctx.lineDashOffset = -slatPhase;
        ctx.stroke();
        ctx.setLineDash([]);

        // Inner recessed well
        drawStadiumPath(ctx, straight, Math.max(24, radius - beltWidth * 0.52));
        ctx.fillStyle = "#12212c";
        ctx.fill();
        ctx.strokeStyle = "#3a5161";
        ctx.lineWidth = 4;
        ctx.stroke();

        // Update riding props around stadium loop
        for (const r of riders) {
          const pos = M.ride(beltSpec, t, r.offset);
          const vis = t >= num(r.data.enter_at, num(item.enter_at, 0));
          r.el.style.opacity = vis ? "1" : "0";
          r.el.style.left = `${pos.x.toFixed(1)}px`;
          r.el.style.top = `${pos.y.toFixed(1)}px`;
          r.el.style.transform = `translate(-50%, -50%) rotate(${(pos.rz * 0.25).toFixed(1)}deg)`;
        }

        // Update center headline strip slam
        if (centerStrip && item.center_strip) {
          const cs = item.center_strip;
          const enterAt = num(cs.enter_at, num(item.enter_at, 0) + 0.8);
          const p = clamp((t - enterAt) / 0.26);
          const e = M.outBack(p, 1.25);
          const visible = t >= enterAt && (cs.exit_at === undefined || t < num(cs.exit_at) + 0.35);
          const exitFade = cs.exit_at !== undefined && t >= num(cs.exit_at) ? 1 - clamp((t - num(cs.exit_at)) / 0.35) : 1;
          centerStrip.style.opacity = visible ? String(exitFade) : "0";
          centerStrip.style.transform = `translate(-50%, -50%) scale(${(lerp(1.45, 1, e)).toFixed(3)}) rotate(${num(cs.rotate, -1.6)}deg)`;
        }
      },
    };
  }

  window.TabletopComponents = {
    createPaperItem,
    createSticker,
    createTerminal,
    createClipping,
    createPriceTag,
    createCounter,
    createCalendar,
    createStopwatch,
    createSwitch,
    createWalletSlot,
    createCandlestickChart,
    createConveyorBelt,
    createPresetStickerSvg,
    makeTornPolygon,
  };
})();
