/* TabletopX's browser-only scene evaluator.
 *
 * All animated properties are recomputed from absolute virtual time. There is
 * no frame-to-frame physics, clock, random state, or DOM transition in capture.
 */
(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const viewport = document.querySelector("#viewport");
  const world = document.querySelector("#world");
  const underlayLayer = document.querySelector("#layer-underlays");
  const itemLayer = document.querySelector("#layer-items");
  const storyParam = new URLSearchParams(location.search).get("storyboard") || "/episodes/ep01_opening_preview/storyboard.json";
  const storyUrl = new URL(storyParam, location.href);
  const live = new URLSearchParams(location.search).get("live") === "1";
  if (live) document.body.classList.add("live");

  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
  const lerp = (a, b, p) => a + (b - a) * p;
  const easeOutQuint = (p) => 1 - Math.pow(1 - clamp(p), 5);
  const easeOutCubic = (p) => 1 - Math.pow(1 - clamp(p), 3);
  const safeId = (value) => String(value).replace(/[^a-zA-Z0-9_-]/g, "_");
  const number = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;

  function seededRandom(seedText) {
    // Mulberry32, seeded from item.id: torn edges are identical on every seek.
    let state = 0x811c9dc5;
    for (const char of String(seedText)) state = Math.imul(state ^ char.charCodeAt(0), 0x01000193) >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeTornPolygon(id, width, height) {
    const random = seededRandom(id);
    const points = [];
    const step = () => 6 + random() * 6;
    const wobble = (amount) => (random() - 0.5) * amount;
    for (let x = 0; x < width; x += step()) points.push([x, wobble(9)]);
    for (let y = 0; y < height; y += step()) points.push([width + wobble(9), y]);
    for (let x = width; x > 0; x -= step()) points.push([x, height + wobble(9)]);
    for (let y = height; y > 0; y -= step()) points.push([wobble(9), y]);
    return points.map(([x, y]) => `${(100 * x / width).toFixed(2)}% ${(100 * y / height).toFixed(2)}%`).join(",");
  }

  function svgElement(name, attrs = {}) {
    const node = document.createElementNS(SVG_NS, name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
    return node;
  }

  function addSafeRichText(parent, html) {
    // Only plain text and <span data-hl="id"> are kept from episode HTML.
    const parsed = new DOMParser().parseFromString(String(html || ""), "text/html");
    const copy = (source, target) => {
      for (const child of source.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
          target.appendChild(document.createTextNode(child.textContent || ""));
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          const isHighlight = child.tagName === "SPAN" && child.hasAttribute("data-hl");
          const next = isHighlight ? document.createElement("span") : target;
          if (isHighlight) next.setAttribute("data-hl", safeId(child.getAttribute("data-hl")));
          copy(child, next);
          if (isHighlight) target.appendChild(next);
        }
      }
    };
    copy(parsed.body, parent);
  }

  function addGrain(parent, className = "item-grain") {
    const grain = document.createElement("div");
    grain.className = className;
    grain.setAttribute("aria-hidden", "true");
    parent.appendChild(grain);
  }

  function createPaperItem(item, width, height) {
    const card = document.createElement("div");
    const variant = item.variant === "crimson" ? "paper-crimson" : item.variant === "dark" ? "paper-dark" : "paper-light";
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
    addGrain(card);
    return card;
  }

  function createChatStickerSvg() {
    const svg = svgElement("svg", { viewBox: "0 0 460 320", role: "img", "aria-label": "Chat bubble" });
    const bubble = svgElement("path", {
      d: "M55 48 Q55 28 78 28 H382 Q405 28 405 52 V222 Q405 246 381 246 H170 L96 292 L112 246 H78 Q55 246 55 222 Z",
      fill: "#E11D2E", stroke: "#111114", "stroke-width": "17", "stroke-linejoin": "round"
    });
    svg.appendChild(bubble);
    for (const cx of [156, 230, 304]) {
      svg.appendChild(svgElement("circle", { cx, cy: 140, r: 19, fill: "#F4F1EA" }));
    }
    return svg;
  }

  function createCoffeeMugSvg() {
    const svg = svgElement("svg", { viewBox: "0 0 460 320", role: "img", "aria-label": "Coffee mug" });
    svg.appendChild(svgElement("ellipse", { cx: 224, cy: 278, rx: 146, ry: 18, fill: "#101a20", opacity: ".28" }));
    svg.appendChild(svgElement("path", { d: "M318 91 C409 78 423 119 416 170 C408 220 375 231 311 214", fill: "none", stroke: "#d7d1c4", "stroke-width": "45", "stroke-linecap": "round" }));
    svg.appendChild(svgElement("path", { d: "M318 91 C409 78 423 119 416 170 C408 220 375 231 311 214", fill: "none", stroke: "#293b45", "stroke-width": "9", "stroke-linecap": "round" }));
    svg.appendChild(svgElement("path", { d: "M91 80 Q210 65 331 82 L312 252 Q209 285 108 252 Z", fill: "#eee9dc", stroke: "#73818a", "stroke-width": "8", "stroke-linejoin": "round" }));
    svg.appendChild(svgElement("ellipse", { cx: 211, cy: 83, rx: 120, ry: 28, fill: "#ccc5b7", stroke: "#73818a", "stroke-width": "7" }));
    svg.appendChild(svgElement("ellipse", { cx: 211, cy: 85, rx: 99, ry: 19, fill: "#39271e" }));
    svg.appendChild(svgElement("path", { d: "M143 48 C125 26 155 15 139 -7 M218 46 C202 23 232 12 217 -10 M285 49 C271 30 299 18 286 0", fill: "none", stroke: "#e1e6e5", "stroke-width": "7", "stroke-linecap": "round", opacity: ".75" }));
    return svg;
  }

  function createCashNoteSvg() {
    const svg = svgElement("svg", { viewBox: "0 0 500 300", role: "img", "aria-label": "Printed note" });
    svg.appendChild(svgElement("path", { d: "M23 30 L474 22 L485 269 L30 281 L17 202 Z", fill: "#a8b9a1", stroke: "#526b5d", "stroke-width": "10", "stroke-linejoin": "round" }));
    svg.appendChild(svgElement("path", { d: "M43 49 L452 42 L462 244 L48 258 Z", fill: "none", stroke: "#dbe4d0", "stroke-width": "5", "stroke-dasharray": "6 5" }));
    svg.appendChild(svgElement("circle", { cx: 249, cy: 148, r: 69, fill: "#c5d0b8", stroke: "#667e6d", "stroke-width": "7" }));
    const seal = svgElement("text", { x: 249, y: 169, "text-anchor": "middle", fill: "#496150", "font-size": "62", "font-weight": "900", "font-family": "Arial, sans-serif" });
    seal.textContent = "X";
    svg.appendChild(seal);
    const note = svgElement("text", { x: 70, y: 102, fill: "#4e6453", "font-size": "22", "font-weight": "800", "letter-spacing": "4", "font-family": "Arial, sans-serif" });
    note.textContent = "FIELD NOTE";
    svg.appendChild(note);
    return svg;
  }

  function createBrandTokenSvg() {
    const svg = svgElement("svg", { viewBox: "0 0 360 360", role: "img", "aria-label": "Out of the X Box brand token" });
    svg.appendChild(svgElement("circle", { cx: 180, cy: 180, r: 143, fill: "#d9a936", stroke: "#f5edcf", "stroke-width": "17" }));
    svg.appendChild(svgElement("circle", { cx: 180, cy: 180, r: 112, fill: "#193449", stroke: "#826c34", "stroke-width": "5" }));
    const mark = svgElement("text", { x: 180, y: 222, "text-anchor": "middle", fill: "#f1eee5", "font-size": "124", "font-weight": "900", "font-family": "Arial, sans-serif" });
    mark.textContent = "X";
    svg.appendChild(mark);
    return svg;
  }

  function createPresetStickerSvg(preset) {
    if (preset === "coffee_mug") return createCoffeeMugSvg();
    if (preset === "cash_note") return createCashNoteSvg();
    if (preset === "brand_token" || preset === "coin") return createBrandTokenSvg();
    return createChatStickerSvg();
  }

  function createSticker(item, width, height, assetBaseUrl) {
    const wrap = document.createElement("div");
    wrap.className = "sticker-wrap";
    const art = document.createElement("div");
    art.className = "sticker-art";
    if (item.src) {
      const img = document.createElement("img");
      img.alt = item.alt || "Sticker";
      img.src = new URL(item.src, assetBaseUrl).href;
      img.style.width = "100%";
      img.style.height = "100%";
      img.style.objectFit = "contain";
      art.appendChild(img);
    } else {
      art.appendChild(createPresetStickerSvg(item.preset));
    }
    wrap.appendChild(art);
    return wrap;
  }

  function createTerminal(item, width, height) {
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
    for (const pillData of item.pills || []) {
      const pill = document.createElement("div");
      pill.className = "terminal-pill";
      pill.dataset.activateAt = String(number(pillData.activate_at));
      const check = document.createElement("span");
      check.className = "pill-check";
      check.textContent = "✓";
      pill.appendChild(check);
      const text = document.createElement("span");
      text.textContent = pillData.text || "STEP";
      pill.appendChild(text);
      card.appendChild(pill);
      pills.push(pill);
    }

    const cursor = document.createElement("div");
    cursor.className = "terminal-cursor";
    cursor.setAttribute("aria-hidden", "true");
    cursor.innerHTML = '<svg viewBox="0 0 38 48"><path d="M3 2 L3 37 L12 28 L19 45 L26 42 L19 25 L33 24 Z" fill="#E11D2E" stroke="#F4F1EA" stroke-width="2" stroke-linejoin="round"/></svg>';
    card.appendChild(cursor);
    addGrain(card);
    return { node: card, cursor, pills };
  }

  function createClipping(item, width, height) {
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

  function expandCoinPiles(storyboard) {
    const items = [...(storyboard.items || [])];
    for (const pile of storyboard.coin_piles || []) {
      const template = pile.item || {};
      for (const coin of TabletopMotion.coinPile(pile)) {
        items.push({
          type: "sticker", preset: "coin", width: 120, height: 120,
          ...template,
          ...coin,
          id: coin.id,
          enter_at: coin.enter_at,
          enter: { ...coin.enter, ...(template.enter || {}) },
          sfx: template.sfx || pile.sfx,
        });
      }
    }
    return items;
  }

  function createBendStrips(body, width, height, count = 10) {
    const layer = document.createElement("div");
    layer.className = "bend-strips";
    layer.setAttribute("aria-hidden", "true");
    const stripWidth = width / count;
    const strips = [];
    for (let index = 0; index < count; index++) {
      const left = index * stripWidth;
      const strip = document.createElement("div");
      strip.className = "bend-strip";
      strip.style.left = `${left}px`;
      strip.style.width = `${index === count - 1 ? width - left : stripWidth}px`;
      const content = body.cloneNode(true);
      content.classList.add("bend-strip-content");
      content.style.left = `${-left}px`;
      content.style.width = `${width}px`;
      content.style.height = `${height}px`;
      strip.appendChild(content);
      layer.appendChild(strip);
      strips.push(strip);
    }
    return { layer, strips };
  }

  class TabletopRenderer {
    constructor(storyboard, baseUrl) {
      this.storyboard = storyboard;
      this.baseUrl = baseUrl;
      this.items = expandCoinPiles(storyboard);
      this.itemNodes = new Map();
      this.underlayNodes = new Map();
      this.clearLayers();
      this.applyTheme();
      this.buildUnderlays();
      this.buildItems();
      this.buildHud();
      this.renderAt(0);
    }

    clearLayers() {
      underlayLayer.replaceChildren();
      itemLayer.replaceChildren();
      this.itemNodes.clear();
      this.underlayNodes.clear();
    }

    applyTheme() {
      const meta = this.storyboard.meta || {};
      const theme = this.storyboard.theme || {};
      const width = number(meta.width, 1920);
      const height = number(meta.height, 1080);
      const worldWidth = number(meta.world_width, 8000);
      const worldHeight = number(meta.world_height, 4000);
      viewport.style.width = `${width}px`;
      viewport.style.height = `${height}px`;
      world.style.width = `${worldWidth}px`;
      world.style.height = `${worldHeight}px`;
      for (const layer of [document.querySelector("#layer-table"), underlayLayer, itemLayer]) {
        layer.style.width = `${worldWidth}px`;
        layer.style.height = `${worldHeight}px`;
      }
      underlayLayer.setAttribute("viewBox", `0 0 ${worldWidth} ${worldHeight}`);
      const root = document.documentElement;
      for (const [key, token] of [["table_base", "--table-base"], ["table_spotlight", "--table-spotlight"], ["grid_line", "--grid-line"], ["paper_light", "--paper-light"], ["paper_dark", "--paper-dark"], ["accent_crimson", "--crimson"], ["accent_glow", "--crimson-glow"], ["accent_amber", "--amber"], ["ink_dark", "--ink-dark"], ["ink_light", "--ink-light"], ["silver_ghost", "--silver-ghost"]]) {
        if (theme[key]) root.style.setProperty(token, theme[key]);
      }
      world.dataset.width = String(worldWidth);
      world.dataset.height = String(worldHeight);
      document.querySelector("#watermark").textContent = meta.watermark || "";
    }

    buildUnderlays() {
      for (const underlay of this.storyboard.underlays || []) {
        if (underlay.type === "arrow" || underlay.type === "path") {
          const path = svgElement("path", {
            d: underlay.d || "",
            fill: "none",
            stroke: underlay.color || "#E11D2E",
            "stroke-width": number(underlay.stroke_width, 6),
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            "marker-end": underlay.type === "arrow" ? "url(#arrowHead)" : "none"
          });
          if (underlay.dashed) path.setAttribute("stroke-dasharray", "18 14");
          underlayLayer.appendChild(path);
          const length = path.getTotalLength();
          path.style.strokeDasharray = `${length} ${length}`;
          path.style.strokeDashoffset = String(length);
          this.underlayNodes.set(underlay.id, { type: "path", data: underlay, node: path, length });
        } else if (underlay.type === "rings") {
          const group = svgElement("g", { "data-underlay": underlay.id });
          const nodes = [];
          const count = Math.max(1, Math.floor(number(underlay.count, 3)));
          for (let i = 0; i < count; i++) {
            const circle = svgElement("circle", { cx: number(underlay.x), cy: number(underlay.y), r: 0, fill: "none", stroke: underlay.color || "#E11D2E", "stroke-width": 6 });
            group.appendChild(circle);
            nodes.push(circle);
          }
          underlayLayer.appendChild(group);
          this.underlayNodes.set(underlay.id, { type: "rings", data: underlay, nodes });
        }
      }
      // Define a shared arrowhead in the same SVG coordinate system.
      const defs = svgElement("defs");
      const marker = svgElement("marker", { id: "arrowHead", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 13, markerHeight: 13, orient: "auto-start-reverse" });
      marker.appendChild(svgElement("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "#E11D2E" }));
      defs.appendChild(marker);
      underlayLayer.insertBefore(defs, underlayLayer.firstChild);
    }

    buildItems() {
      const items = this.items.map((item, sourceIndex) => ({ item, sourceIndex, landAt: TabletopMotion.landTime(item) }));
      items.sort((a, b) => a.landAt - b.landAt || number(a.item.z_index, 10) - number(b.item.z_index, 10) || a.sourceIndex - b.sourceIndex);
      for (const [stackIndex, entry] of items.entries()) {
        const item = entry.item;
        const width = number(item.width, 500);
        const height = number(item.height, item.type === "terminal_card" ? 470 : item.type === "sticker" ? 380 : item.type === "clipping" ? 245 : 250);
        const pair = document.createElement("div");
        pair.className = "item-pair";
        pair.dataset.itemId = item.id;
        pair.style.width = `${width}px`;
        pair.style.height = `${height}px`;
        pair.style.left = `${number(item.x) - width / 2}px`;
        pair.style.top = `${number(item.y) - height / 2}px`;

        const wrapper = document.createElement("div");
        const bendable = item.type === "torn_paper" || item.type === "clipping";
        wrapper.className = `item item-${item.type}${bendable ? " item-has-bend" : ""}`;
        wrapper.dataset.itemId = item.id;
        wrapper.style.width = `${width}px`;
        wrapper.style.height = `${height}px`;
        wrapper.style.left = "0px";
        wrapper.style.top = "0px";

        let body;
        let cursor = null;
        let pills = [];
        if (item.type === "torn_paper") body = createPaperItem(item, width, height);
        else if (item.type === "sticker") body = createSticker(item, width, height, this.baseUrl);
        else if (item.type === "terminal_card") {
          const result = createTerminal(item, width, height);
          body = result.node;
          cursor = result.cursor;
          pills = result.pills;
        } else if (item.type === "clipping") body = createClipping(item, width, height);
        else throw new Error(`Unsupported item type "${item.type}" (${item.id})`);
        wrapper.appendChild(body);

        let bendLayer = null;
        let bendStrips = [];
        if (bendable) {
          const bends = createBendStrips(body, width, height);
          bendLayer = bends.layer;
          bendStrips = bends.strips;
          wrapper.appendChild(bendLayer);
        }

        const shadow = document.createElement("div");
        shadow.className = "item-shadow";
        shadow.setAttribute("aria-hidden", "true");
        const shadowShape = body.cloneNode(true);
        shadowShape.classList.add("shadow-shape");
        shadowShape.querySelectorAll(".terminal-cursor").forEach((cursorNode) => cursorNode.remove());
        shadowShape.querySelectorAll("[data-hl]").forEach((target) => target.removeAttribute("data-hl"));
        shadow.appendChild(shadowShape);
        pair.append(shadow, wrapper);
        itemLayer.appendChild(pair);
        this.itemNodes.set(item.id, {
          pair, node: wrapper, shadow, data: item, width, height, cursor, pills,
          bendLayer, bendStrips, stackIndex,
        });
      }
    }

    buildHud() {
      document.title = this.storyboard.meta?.title || "TabletopX";
      const duration = number(this.storyboard.meta?.duration, 10);
      const scrubber = document.querySelector("#time-scrubber");
      scrubber.max = String(duration);
      if (document.querySelector("#time-label")) document.querySelector("#time-label").textContent = "0.00 s";
    }

    cameraAt(t) {
      const keys = this.storyboard.camera || [];
      if (!keys.length) return { x: 0, y: 0, zoom: 1, rotateZ: 0 };
      if (t <= number(keys[0].t)) return keys[0];
      if (t >= number(keys[keys.length - 1].t)) return keys[keys.length - 1];
      let index = 0;
      while (index < keys.length - 1 && t > number(keys[index + 1].t)) index++;
      const a = keys[index];
      const b = keys[index + 1];
      const u = easeOutQuint((t - number(a.t)) / Math.max(1e-9, number(b.t) - number(a.t)));
      return {
        x: lerp(number(a.x), number(b.x), u),
        y: lerp(number(a.y), number(b.y), u),
        zoom: lerp(number(a.zoom, 1), number(b.zoom, 1), u),
        rotateZ: lerp(number(a.rotateZ), number(b.rotateZ), u)
      };
    }

    updateMotion(itemState, t) {
      const data = itemState.data;
      const pose = TabletopMotion.pose(data, t);
      let itemPose = { ...pose.item };
      let shadowPose = { ...pose.shadow };
      if (pose.landed) {
        const moved = TabletopMotion.applyMoves(data, t);
        itemPose = { ...itemPose, x: moved.x, y: moved.y, rz: moved.rz };
        shadowPose = { ...shadowPose, x: moved.x + 3, y: moved.y + 5, rz: moved.rz };
      }
      if (data.ride) {
        const ridePose = TabletopMotion.ride(data.ride, t, number(data.ride.offset));
        itemPose = { ...itemPose, x: ridePose.x, y: ridePose.y, rz: ridePose.rz };
        shadowPose = { ...shadowPose, x: ridePose.x + 3, y: ridePose.y + 5, rz: ridePose.rz };
      }
      const baseX = number(data.x);
      const baseY = number(data.y);
      itemState.node.style.opacity = pose.visible ? "1" : "0";
      itemState.node.style.transform = `translate3d(${(itemPose.x - baseX).toFixed(2)}px,${(itemPose.y - baseY).toFixed(2)}px,0) perspective(1400px) rotateX(${number(itemPose.rx).toFixed(4)}deg) rotateY(${number(itemPose.ry).toFixed(4)}deg) rotateZ(${number(itemPose.rz).toFixed(4)}deg) scale(${number(itemPose.scale, 1).toFixed(5)})`;
      itemState.shadow.style.opacity = pose.visible ? String(shadowPose.opacity) : "0";
      itemState.shadow.style.filter = `blur(${number(shadowPose.blur, 6).toFixed(2)}px)`;
      itemState.shadow.style.transform = `translate3d(${(shadowPose.x - baseX).toFixed(2)}px,${(shadowPose.y - baseY).toFixed(2)}px,0) rotateZ(${number(shadowPose.rz).toFixed(4)}deg) scale(${number(shadowPose.scale, 1).toFixed(5)})`;
      itemState.pair.style.zIndex = String(pose.landed ? itemState.stackIndex + 1 : 100000 + itemState.stackIndex + 1);

      if (itemState.bendLayer) {
        const bending = pose.visible && Math.abs(number(itemPose.bend)) > 0.001;
        itemState.node.firstElementChild.style.visibility = bending ? "hidden" : "visible";
        itemState.bendLayer.style.opacity = bending ? "1" : "0";
        if (bending) {
          TabletopMotion.strips(itemPose.bend, itemState.width, itemState.bendStrips.length).forEach((stripPose, index) => {
            itemState.bendStrips[index].style.transform = `perspective(1400px) translateZ(${stripPose.z.toFixed(3)}px) rotateY(${stripPose.rotateY.toFixed(4)}deg)`;
          });
        }
      }
    }

    updateCursor(itemState, t) {
      if (!itemState.cursor) return;
      const path = itemState.data.cursor_path || [];
      if (!path.length || t < number(path[0].t)) {
        itemState.cursor.style.opacity = "0";
        return;
      }
      let a = path[0];
      let b = a;
      for (let i = 0; i < path.length - 1; i++) {
        if (t >= number(path[i].t) && t <= number(path[i + 1].t)) {
          a = path[i]; b = path[i + 1]; break;
        }
        if (t > number(path[i + 1].t)) a = b = path[i + 1];
      }
      const span = Math.max(1e-9, number(b.t) - number(a.t));
      const u = a === b ? 0 : easeOutCubic((t - number(a.t)) / span);
      const x = lerp(number(a.x), number(b.x), u);
      const y = lerp(number(a.y), number(b.y), u);
      let pulse = 1;
      for (const point of path) {
        if (point.click) pulse = Math.min(pulse, 1 - 0.18 * clamp(1 - Math.abs(t - number(point.t)) / 0.12));
      }
      itemState.cursor.style.opacity = "1";
      itemState.cursor.style.left = `${x}px`;
      itemState.cursor.style.top = `${y}px`;
      itemState.cursor.style.transform = `scale(${pulse.toFixed(4)})`;
      itemState.cursor.style.zIndex = "20";
      for (const pill of itemState.pills) {
        pill.classList.toggle("active", t >= number(pill.dataset.activateAt));
      }
    }

    updateUnderlays(t) {
      for (const entry of this.underlayNodes.values()) {
        const data = entry.data;
        const p = clamp((t - number(data.enter_at)) / Math.max(0.001, number(data.duration, 0.5)));
        if (entry.type === "path") {
          entry.node.style.strokeDashoffset = String(entry.length * (1 - easeOutCubic(p)));
          entry.node.style.opacity = String(clamp(p * 5));
        } else {
          const maxRadius = number(data.max_radius, 500);
          entry.nodes.forEach((node, index) => {
            const phase = clamp(p * 1.35 - index * 0.18);
            node.setAttribute("r", String(maxRadius * phase));
            node.style.opacity = String((1 - phase) * 0.72);
          });
        }
      }
    }

    updateHighlights(t) {
      for (const action of this.storyboard.actions || []) {
        if (action.type !== "highlight") continue;
        const progress = easeOutCubic(clamp((t - number(action.enter_at)) / Math.max(0.001, number(action.duration, 0.35))));
        document.querySelectorAll(`[data-hl="${safeId(action.target_id)}"]`).forEach((target) => {
          target.style.setProperty("--highlight-progress", String(progress));
          target.style.setProperty("--highlight-color", action.color || "rgba(225,29,46,.38)");
        });
      }
    }

    renderAt(t) {
      const camera = this.cameraAt(t);
      const width = number(this.storyboard.meta?.width, 1920);
      const height = number(this.storyboard.meta?.height, 1080);
      world.style.transform = `translate3d(${width / 2}px,${height / 2}px,0) scale(${camera.zoom}) rotateZ(${camera.rotateZ}deg) translate3d(${-camera.x}px,${-camera.y}px,0)`;
      for (const itemState of this.itemNodes.values()) {
        this.updateMotion(itemState, t);
        this.updateCursor(itemState, t);
      }
      this.updateUnderlays(t);
      this.updateHighlights(t);
    }
  }

  let currentRenderer = null;
  let currentStoryboard = null;
  let currentFps = 60;
  let currentDuration = 10;

  async function loadStoryboard() {
    const response = await fetch(storyUrl.href, { cache: "no-store" });
    if (!response.ok) throw new Error(`Storyboard fetch failed: ${response.status} ${response.statusText}`);
    const data = await response.json();
    currentStoryboard = data;
    currentFps = number(data.meta?.fps, 60);
    currentDuration = number(data.meta?.duration, 10);
    currentRenderer = new TabletopRenderer(data, storyUrl);
    await Promise.all(Array.from(itemLayer.querySelectorAll("img"), (image) => image.decode().catch(() => undefined)));
    const scrubber = document.querySelector("#time-scrubber");
    scrubber.max = String(currentDuration);
    window.__tabletopxReady = true;
    window.__assetsReady = true;
    window.__renderFrame = (frameIndex, fps) => {
      const rate = number(fps, currentFps);
      const index = Math.max(0, Math.floor(number(frameIndex)));
      currentRenderer.renderAt(index / rate);
    };
    window.__tabletopxRenderer = currentRenderer;
    return data;
  }

  const start = loadStoryboard().catch((error) => {
    const message = document.createElement("pre");
    message.className = "renderer-error";
    message.textContent = `TabletopX could not load the storyboard.\n${error.stack || error}`;
    document.body.appendChild(message);
    throw error;
  });

  if (live) {
    const scrubber = document.querySelector("#time-scrubber");
    const label = document.querySelector("#time-label");
    const playButton = document.querySelector("#play-toggle");
    let playing = false;
    let playFrame = 0;
    let lastTimestamp = null;
    let storyboardRevision = null;
    let reloadInProgress = false;

    // The local HTTP server exposes Last-Modified for the JSON storyboard.
    // Polling that header keeps the interactive authoring preview fresh while
    // leaving deterministic frame capture completely independent of wall time.
    async function readStoryboardRevision() {
      const response = await fetch(storyUrl.href, { method: "HEAD", cache: "no-store" });
      return response.ok ? response.headers.get("last-modified") : null;
    }

    async function reloadIfChanged() {
      if (reloadInProgress || !currentRenderer) return;
      try {
        const revision = await readStoryboardRevision();
        if (!revision) return;
        if (storyboardRevision === null) {
          storyboardRevision = revision;
          return;
        }
        if (revision !== storyboardRevision) {
          reloadInProgress = true;
          const playhead = number(scrubber.value);
          await loadStoryboard();
          showTime(playhead);
          storyboardRevision = revision;
        }
      } catch (error) {
        console.warn("TabletopX could not check for storyboard changes.", error);
      } finally {
        reloadInProgress = false;
      }
    }

    function showTime(t) {
      if (!currentRenderer) return;
      const clampedTime = clamp(t, 0, currentDuration);
      currentRenderer.renderAt(clampedTime);
      scrubber.value = String(clampedTime);
      label.textContent = `${clampedTime.toFixed(2)} s`;
    }

    function animate(timestamp) {
      if (!playing) return;
      if (lastTimestamp === null) lastTimestamp = timestamp;
      const dt = timestamp - lastTimestamp;
      lastTimestamp = timestamp;
      playFrame += dt / 1000;
      if (playFrame >= currentDuration) playFrame = 0;
      showTime(playFrame);
      requestAnimationFrame(animate);
    }

    playButton.addEventListener("click", () => {
      playing = !playing;
      playButton.textContent = playing ? "Pause" : "Play";
      if (playing) {
        playFrame = number(scrubber.value);
        lastTimestamp = null;
        requestAnimationFrame(animate);
      }
    });
    scrubber.addEventListener("input", () => {
      playing = false;
      playButton.textContent = "Play";
      showTime(number(scrubber.value));
    });
    document.querySelector("#reload-storyboard").addEventListener("click", async () => {
      playing = false;
      playButton.textContent = "Play";
      await loadStoryboard();
      showTime(0);
      storyboardRevision = await readStoryboardRevision();
    });
    window.setInterval(reloadIfChanged, 750);
  }

  window.__tabletopxLoadPromise = start;
})();
