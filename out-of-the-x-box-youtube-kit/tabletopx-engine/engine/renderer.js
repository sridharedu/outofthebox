/* TabletopX pure-time scene renderer with active-window culling, lazy bend strips,
 * wallet-to-wallet token jumps, B-roll cutaways, and Studio live integration.
 */
(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const M = window.TabletopMotion;
  const C = window.TabletopComponents;

  const getEls = () => ({
    viewport: document.querySelector("#viewport"),
    world: document.querySelector("#world"),
    tableLayer: document.querySelector("#layer-table"),
    underlayLayer: document.querySelector("#layer-underlays"),
    itemLayer: document.querySelector("#layer-items"),
    transferLayer: document.querySelector("#layer-transfers"),
    cutawayLayer: document.querySelector("#layer-cutaways"),
    watermark: document.querySelector("#watermark"),
    scrubber: document.querySelector("#time-scrubber"),
  });

  const manualMode = Boolean(window.__TABLETOPX_MANUAL__);
  const params = new URLSearchParams(location.search);
  const storyParam = params.get("storyboard") || "/episodes/ep02_reference_showcase/episode.json";
  const storyUrl = new URL(storyParam, location.href);
  const live = !manualMode && params.get("live") === "1";
  const embedded = !manualMode && params.get("embedded") === "1";
  if (live) document.body.classList.add("live");
  if (embedded) document.body.classList.add("embedded");

  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
  const lerp = (a, b, u) => a + (b - a) * u;
  const num = (v, fb = 0) => (Number.isFinite(Number(v)) ? Number(v) : fb);
  const safeId = (v) => String(v || "").replace(/[^a-zA-Z0-9_-]/g, "_");

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function expandCoinPiles(ep) {
    const items = [...(ep.items || [])];
    for (const pile of ep.coin_piles || []) {
      const template = pile.item || {};
      for (const coin of M.coinPile(pile)) {
        items.push({
          type: "sticker",
          preset: template.preset || "coin",
          width: 112,
          height: 112,
          ...template,
          ...coin,
          id: coin.id,
          enter_at: coin.enter_at,
          enter: { ...coin.enter, ...(template.enter || {}) },
          sfx: template.sfx || pile.sfx || "coin_clink",
        });
      }
    }
    return items;
  }

  function createBendStrips(body, width, height, count = 10) {
    const layer = document.createElement("div");
    layer.className = "bend-strips";
    layer.setAttribute("aria-hidden", "true");
    const stripW = width / count;
    const strips = [];
    for (let i = 0; i < count; i++) {
      const left = i * stripW;
      const strip = document.createElement("div");
      strip.className = "bend-strip";
      strip.style.left = `${left}px`;
      strip.style.width = `${i === count - 1 ? width - left : stripW}px`;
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

  function defaultDimensions(item) {
    switch (item.type) {
      case "terminal_card": return [620, 470];
      case "sticker": return [340, 280];
      case "clipping": return [680, 280];
      case "price_tag": return [340, 175];
      case "counter": return [520, 240];
      case "calendar": return [260, 300];
      case "stopwatch": return [280, 310];
      case "switch": return [240, 300];
      case "wallet_slot": return [280, 200];
      case "candlestick_chart": return [840, 490];
      case "conveyor_belt": return [1160, 560];
      default: return [580, 250];
    }
  }

  class TabletopRenderer {
    constructor(rawEpisode, baseUrl) {
      this.els = getEls();
      this.raw = rawEpisode;
      this.baseUrl = baseUrl;
      this.storyboard = M.normalizeEpisode(rawEpisode);
      this.items = expandCoinPiles(this.storyboard);
      this.itemStates = new Map();
      this.underlayNodes = new Map();
      this.transferNodes = [];
      this.cutawayNodes = [];
      this.enableDrift = true;
      this.lastTime = 0;
      this.stats = { totalItems: this.items.length, mountedItems: 0, culledItems: 0, activeBendPools: 0 };

      this.clearLayers();
      this.applyTheme();
      this.buildUnderlays();
      this.prepareItemEntries();
      this.buildTransfers();
      this.buildCutaways();
      this.buildHud();
      this.renderAt(0);
    }

    clearLayers() {
      this.els.underlayLayer.replaceChildren();
      this.els.itemLayer.replaceChildren();
      this.els.transferLayer.replaceChildren();
      this.els.cutawayLayer.replaceChildren();
      this.itemStates.clear();
      this.underlayNodes.clear();
      this.transferNodes = [];
      this.cutawayNodes = [];
    }

    applyTheme() {
      const meta = this.storyboard.meta || {};
      const theme = this.storyboard.theme || {};
      const width = num(meta.width, 1920);
      const height = num(meta.height, 1080);
      const ww = num(meta.world_width, 8000);
      const wh = num(meta.world_height, 4000);
      this.els.viewport.style.width = `${width}px`;
      this.els.viewport.style.height = `${height}px`;
      this.els.world.style.width = `${ww}px`;
      this.els.world.style.height = `${wh}px`;
      for (const layer of [this.els.tableLayer, this.els.underlayLayer, this.els.itemLayer, this.els.transferLayer]) {
        if (!layer) continue;
        layer.style.width = `${ww}px`;
        layer.style.height = `${wh}px`;
      }
      this.els.underlayLayer.setAttribute("viewBox", `0 0 ${ww} ${wh}`);
      const root = manualMode ? this.els.viewport : document.documentElement;
      const map = [
        ["table_base", "--table-base"],
        ["table_spotlight", "--table-spotlight"],
        ["grid_line", "--grid-line"],
        ["paper_light", "--paper-light"],
        ["paper_dark", "--paper-dark"],
        ["accent_crimson", "--crimson"],
        ["accent_glow", "--crimson-glow"],
        ["accent_amber", "--amber"],
        ["ink_dark", "--ink-dark"],
        ["ink_light", "--ink-light"],
        ["silver_ghost", "--silver-ghost"],
      ];
      for (const [k, tok] of map) {
        if (theme[k]) root.style.setProperty(tok, theme[k]);
      }
      if (this.els.watermark) this.els.watermark.textContent = meta.watermark || "";
    }

    buildUnderlays() {
      const underlayLayer = this.els.underlayLayer;
      const defs = svgEl("defs");
      const marker = svgEl("marker", { id: "arrowHead", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 11, markerHeight: 11, orient: "auto-start-reverse" });
      marker.appendChild(svgEl("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "#D82937" }));
      defs.appendChild(marker);
      underlayLayer.appendChild(defs);

      for (const u of this.storyboard.underlays || []) {
        if (u.type === "arrow" || u.type === "path") {
          const path = svgEl("path", {
            d: u.d || "",
            fill: "none",
            stroke: u.color || "#D82937",
            "stroke-width": num(u.stroke_width, 7),
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            "marker-end": u.type === "arrow" ? "url(#arrowHead)" : "none",
          });
          if (u.transformOffset) {
            path.setAttribute("transform", `translate(${u.transformOffset[0]}, ${u.transformOffset[1]})`);
          }
          underlayLayer.appendChild(path);
          let length = 600;
          try {
            const measured = path.getTotalLength();
            if (Number.isFinite(measured) && measured > 0) length = measured;
          } catch {
            length = 600;
          }
          path.style.strokeDasharray = `${length} ${length}`;
          path.style.strokeDashoffset = String(length);
          this.underlayNodes.set(u.id, { type: "path", data: u, node: path, length });
        } else if (u.type === "rings") {
          const g = svgEl("g", { "data-underlay": u.id });
          const nodes = [];
          const count = Math.max(1, Math.floor(num(u.count, 3)));
          for (let i = 0; i < count; i++) {
            const c = svgEl("circle", { cx: num(u.x), cy: num(u.y), r: 0, fill: "none", stroke: u.color || "#D9A936", "stroke-width": 6 });
            g.appendChild(c);
            nodes.push(c);
          }
          underlayLayer.appendChild(g);
          this.underlayNodes.set(u.id, { type: "rings", data: u, nodes });
        }
      }
    }

    prepareItemEntries() {
      const sorted = this.items.map((item, sourceIndex) => ({
        item,
        sourceIndex,
        landAt: M.landTime(item),
      }));
      sorted.sort((a, b) => a.landAt - b.landAt || num(a.item.z_index, 10) - num(b.item.z_index, 10) || a.sourceIndex - b.sourceIndex);
      sorted.forEach((entry, stackIndex) => {
        const [dw, dh] = defaultDimensions(entry.item);
        const width = num(entry.item.width, dw);
        const height = num(entry.item.height, dh);
        this.itemStates.set(entry.item.id, {
          data: entry.item,
          width,
          height,
          stackIndex,
          mounted: false,
          pair: null,
          node: null,
          body: null,
          shadow: null,
          controller: null,
          bendLayer: null,
          bendStrips: [],
          bendable: entry.item.type === "torn_paper" || entry.item.type === "clipping",
        });
      });
    }

    mountItem(state) {
      if (state.mounted) return;
      const item = state.data;
      const { width, height } = state;

      const pair = document.createElement("div");
      pair.className = "item-pair";
      pair.dataset.itemId = item.id;
      pair.style.width = `${width}px`;
      pair.style.height = `${height}px`;
      pair.style.left = `${num(item.x) - width / 2}px`;
      pair.style.top = `${num(item.y) - height / 2}px`;

      const wrapper = document.createElement("div");
      wrapper.className = `item item-${item.type}${state.bendable ? " item-has-bend" : ""}`;
      wrapper.dataset.itemId = item.id;
      wrapper.style.width = `${width}px`;
      wrapper.style.height = `${height}px`;
      wrapper.style.left = "0px";
      wrapper.style.top = "0px";

      let body;
      let controller = null;
      if (item.type === "torn_paper") body = C.createPaperItem(item, width, height);
      else if (item.type === "sticker") body = C.createSticker(item, width, height, this.baseUrl);
      else if (item.type === "clipping") body = C.createClipping(item, width, height);
      else if (item.type === "terminal_card") {
        controller = C.createTerminal(item, width, height);
        body = controller.node;
      } else if (item.type === "price_tag") {
        controller = C.createPriceTag(item);
        body = controller.node;
      } else if (item.type === "counter") {
        controller = C.createCounter(item, width, height);
        body = controller.node;
      } else if (item.type === "calendar") {
        controller = C.createCalendar(item);
        body = controller.node;
      } else if (item.type === "stopwatch") {
        controller = C.createStopwatch(item);
        body = controller.node;
      } else if (item.type === "switch") {
        controller = C.createSwitch(item);
        body = controller.node;
      } else if (item.type === "wallet_slot") {
        controller = C.createWalletSlot(item);
        body = controller.node;
      } else if (item.type === "candlestick_chart") {
        controller = C.createCandlestickChart(item, width, height);
        body = controller.node;
      } else if (item.type === "conveyor_belt") {
        controller = C.createConveyorBelt(item, width, height);
        body = controller.node;
      } else {
        body = C.createPaperItem({ ...item, headline: item.headline || item.type }, width, height);
      }

      wrapper.appendChild(body);

      // Separate contact shadow matching the object footprint (skip for wallet slots & conveyor which render their own).
      const noShadow = item.type === "wallet_slot" || item.type === "conveyor_belt";
      const shadow = document.createElement("div");
      shadow.className = "item-shadow";
      shadow.setAttribute("aria-hidden", "true");
      if (!noShadow) {
        const clone = body.cloneNode(true);
        clone.classList.add("shadow-shape");
        clone.querySelectorAll(".terminal-cursor, .tag-twine, .chart-badge").forEach((n) => n.remove());
        clone.querySelectorAll("[data-hl]").forEach((n) => n.removeAttribute("data-hl"));
        shadow.appendChild(clone);
      }
      pair.append(shadow, wrapper);
      this.els.itemLayer.appendChild(pair);

      state.pair = pair;
      state.node = wrapper;
      state.body = body;
      state.shadow = shadow;
      state.controller = controller;
      state.mounted = true;
    }

    unmountItem(state) {
      if (!state.mounted) return;
      state.pair.remove();
      state.pair = null;
      state.node = null;
      state.body = null;
      state.shadow = null;
      state.controller = null;
      state.bendLayer = null;
      state.bendStrips = [];
      state.mounted = false;
    }

    ensureBendPool(state) {
      if (state.bendLayer) return;
      const built = createBendStrips(state.body, state.width, state.height, 10);
      state.bendLayer = built.layer;
      state.bendStrips = built.strips;
      state.node.appendChild(state.bendLayer);
    }

    releaseBendPool(state) {
      if (!state.bendLayer) return;
      state.bendLayer.remove();
      state.bendLayer = null;
      state.bendStrips = [];
    }

    buildTransfers() {
      for (const tr of this.storyboard.transfers || []) {
        const el = document.createElement("div");
        el.className = "wallet-transfer-token";
        const sz = num(tr.size, 84);
        el.style.width = `${sz}px`;
        el.style.height = `${sz}px`;
        el.appendChild(C.createPresetStickerSvg(tr.preset || "eth_coin", tr));
        this.els.transferLayer.appendChild(el);
        this.transferNodes.push({ data: tr, el });
      }
    }

    buildCutaways() {
      for (const cw of this.storyboard.cutaways || []) {
        const frame = document.createElement("div");
        frame.className = "cutaway-frame";
        const srcUrl = cw.src ? new URL(cw.src, this.baseUrl).href : "";
        if (cw.media_type === "video" && srcUrl) {
          const vid = document.createElement("video");
          vid.src = srcUrl;
          vid.muted = true;
          vid.playsInline = true;
          vid.preload = "auto";
          vid.className = "cutaway-media";
          frame.appendChild(vid);
        } else if (srcUrl) {
          const img = document.createElement("img");
          img.src = srcUrl;
          img.alt = cw.caption || "Cutaway B-roll";
          img.referrerPolicy = "no-referrer";
          img.className = "cutaway-media";
          img.onerror = () => frame.classList.add("cutaway-fallback");
          frame.appendChild(img);
        } else {
          frame.classList.add("cutaway-fallback");
        }
        const scrim = document.createElement("div");
        scrim.className = "cutaway-scrim";
        frame.appendChild(scrim);
        if (cw.caption || cw.kicker) {
          const cap = document.createElement("div");
          cap.className = "cutaway-caption";
          if (cw.kicker) {
            const k = document.createElement("div");
            k.className = "cutaway-kicker";
            k.textContent = cw.kicker;
            cap.appendChild(k);
          }
          if (cw.caption) {
            const h = document.createElement("div");
            h.className = "cutaway-headline";
            h.textContent = cw.caption;
            cap.appendChild(h);
          }
          frame.appendChild(cap);
        }
        this.els.cutawayLayer.appendChild(frame);
        this.cutawayNodes.push({ data: cw, el: frame, media: frame.querySelector(".cutaway-media") });
      }
    }

    buildHud() {
      if (!manualMode) document.title = this.storyboard.meta?.title || "TabletopX";
      const dur = num(this.storyboard.meta?.duration, 10);
      if (this.els.scrubber) this.els.scrubber.max = String(dur);
    }

    isInCameraFrustum(state, cam, vw, vh) {
      const margin = 520;
      const halfW = (vw / Math.max(0.2, cam.zoom)) * 0.5 + margin + state.width * 0.65;
      const halfH = (vh / Math.max(0.2, cam.zoom)) * 0.5 + margin + state.height * 0.65;
      const dx = Math.abs(num(state.data.x) - cam.x);
      const dy = Math.abs(num(state.data.y) - cam.y);
      return dx <= halfW && dy <= halfH;
    }

    updateItemMotion(state, t) {
      const data = state.data;
      const p = M.pose(data, t);
      const ex = M.exitState(data, t);
      let ip = { ...p.item };
      let sp = { ...p.shadow };

      if (p.landed) {
        const moved = M.applyMoves(data, t);
        ip = { ...ip, x: moved.x, y: moved.y, rz: moved.rz };
        sp = { ...sp, x: moved.x + 4, y: moved.y + 6, rz: moved.rz };
      }
      if (data.ride) {
        const rp = M.ride(data.ride, t, num(data.ride.offset));
        ip = { ...ip, x: rp.x, y: rp.y, rz: rp.rz };
        sp = { ...sp, x: rp.x + 4, y: rp.y + 6, rz: rp.rz };
      }

      const baseX = num(data.x);
      const baseY = num(data.y);
      const alpha = p.visible ? ex.alpha : 0;
      const sc = num(ip.scale, 1) * ex.scale;

      state.node.style.opacity = alpha.toFixed(3);
      state.node.style.transform = `translate3d(${(ip.x - baseX + ex.dx).toFixed(2)}px,${(ip.y - baseY + ex.dy).toFixed(2)}px,0) perspective(1400px) rotateX(${num(ip.rx).toFixed(2)}deg) rotateY(${num(ip.ry).toFixed(2)}deg) rotateZ(${num(ip.rz).toFixed(2)}deg) scale(${sc.toFixed(4)})`;

      state.shadow.style.opacity = (sp.opacity * ex.alpha).toFixed(3);
      // Avoid expensive CSS blur repaint when landed & flat
      state.shadow.style.filter = p.landed ? "blur(5px)" : `blur(${num(sp.blur, 6).toFixed(1)}px)`;
      state.shadow.style.transform = `translate3d(${(sp.x - baseX + ex.dx).toFixed(2)}px,${(sp.y - baseY + ex.dy).toFixed(2)}px,0) rotateZ(${num(sp.rz).toFixed(2)}deg) scale(${(num(sp.scale, 1) * ex.scale).toFixed(4)})`;

      state.pair.style.zIndex = String(p.landed ? state.stackIndex + 10 : 100000 + state.stackIndex + 1);

      // Lazy bend-strip pool: allocate ONLY while actually bending in mid-air
      if (state.bendable) {
        const bending = p.visible && !p.landed && Math.abs(num(ip.bend)) > 0.25;
        if (bending) {
          this.ensureBendPool(state);
          state.body.style.visibility = "hidden";
          state.bendLayer.style.opacity = "1";
          M.strips(ip.bend, state.width, state.bendStrips.length).forEach((s, idx) => {
            state.bendStrips[idx].style.transform = `perspective(1400px) translateZ(${s.z.toFixed(2)}px) rotateY(${s.rotateY.toFixed(2)}deg)`;
          });
        } else {
          state.body.style.visibility = "visible";
          if (state.bendLayer) this.releaseBendPool(state);
        }
      }

      if (data.type === "terminal_card" && state.controller) {
        this.updateTerminal(state.controller, data, t);
      } else if (state.controller && typeof state.controller.update === "function") {
        state.controller.update(t);
      }
    }

    updateTerminal(ctrl, data, t) {
      const path = data.cursor_path || [];
      if (!path.length || t < num(path[0].t)) {
        ctrl.cursor.style.opacity = "0";
      } else {
        let a = path[0];
        let b = a;
        for (let i = 0; i < path.length - 1; i++) {
          if (t >= num(path[i].t) && t <= num(path[i + 1].t)) {
            a = path[i];
            b = path[i + 1];
            break;
          }
          if (t > num(path[i + 1].t)) a = b = path[i + 1];
        }
        const span = Math.max(1e-9, num(b.t) - num(a.t));
        const u = a === b ? 0 : M.outCubic((t - num(a.t)) / span);
        let pulse = 1;
        for (const pt of path) {
          if (pt.click) pulse = Math.min(pulse, 1 - 0.18 * clamp(1 - Math.abs(t - num(pt.t)) / 0.12));
        }
        ctrl.cursor.style.opacity = "1";
        ctrl.cursor.style.left = `${lerp(num(a.x), num(b.x), u).toFixed(1)}px`;
        ctrl.cursor.style.top = `${lerp(num(a.y), num(b.y), u).toFixed(1)}px`;
        ctrl.cursor.style.transform = `scale(${pulse.toFixed(3)})`;
      }
      for (const pill of ctrl.pills) {
        pill.classList.toggle("active", t >= num(pill.dataset.activateAt));
      }
    }

    updateUnderlays(t) {
      for (const entry of this.underlayNodes.values()) {
        const d = entry.data;
        const p = clamp((t - num(d.enter_at)) / Math.max(0.001, num(d.duration, 0.5)));
        const ex = d.exit_at !== undefined ? 1 - clamp((t - num(d.exit_at)) / 0.35) : 1;
        if (entry.type === "path") {
          entry.node.style.strokeDashoffset = String(entry.length * (1 - M.outCubic(p)));
          entry.node.style.opacity = String(clamp(p * 5) * ex);
        } else {
          const maxR = num(d.max_radius, 420);
          entry.nodes.forEach((node, idx) => {
            const ph = clamp(p * 1.35 - idx * 0.18);
            node.setAttribute("r", String(maxR * ph));
            node.style.opacity = String((1 - ph) * 0.72 * ex);
          });
        }
      }
    }

    updateHighlights(t) {
      for (const act of this.storyboard.actions || []) {
        if (act.type !== "highlight") continue;
        const prog = M.outCubic(clamp((t - num(act.enter_at)) / Math.max(0.001, num(act.duration, 0.35))));
        document.querySelectorAll(`[data-hl="${safeId(act.target_id)}"]`).forEach((el) => {
          el.style.setProperty("--highlight-progress", String(prog));
          el.style.setProperty("--highlight-color", act.color || "rgba(217,169,54,0.5)");
        });
      }
    }

    updateTransfers(t) {
      for (const tr of this.transferNodes) {
        const j = M.walletJump(tr.data, t);
        if (!j.visible) {
          tr.el.style.opacity = "0";
          continue;
        }
        tr.el.style.opacity = "1";
        tr.el.style.left = `${j.x.toFixed(1)}px`;
        tr.el.style.top = `${j.y.toFixed(1)}px`;
        tr.el.style.transform = `translate(-50%, -50%) perspective(700px) rotateY(${j.flip.toFixed(1)}deg) scale(${j.scale.toFixed(3)})`;
      }
    }

    updateCutaways(t) {
      for (const cw of this.cutawayNodes) {
        const d = cw.data;
        const s = num(d.start_at);
        const e = num(d.end_at, s + 3);
        const fade = Math.max(0.15, num(d.transition, 0.35));
        if (t < s - fade || t > e + fade) {
          cw.el.style.opacity = "0";
          cw.el.style.pointerEvents = "none";
          continue;
        }
        let alpha = 1;
        if (t < s) alpha = clamp((t - (s - fade)) / fade);
        else if (t > e) alpha = 1 - clamp((t - e) / fade);
        const p = clamp((t - s) / Math.max(0.1, e - s));
        cw.el.style.opacity = alpha.toFixed(3);
        if (cw.media) {
          const zoom = lerp(1.02, 1.09, p);
          cw.media.style.transform = `scale(${zoom.toFixed(4)})`;
          if (cw.media.tagName === "VIDEO") {
            const target = Math.max(0, t - s);
            if (Math.abs(cw.media.currentTime - target) > 0.12) {
              try { cw.media.currentTime = target; } catch {}
            }
          }
        }
      }
    }

    renderAt(t) {
      this.lastTime = t;
      const vw = num(this.storyboard.meta?.width, 1920);
      const vh = num(this.storyboard.meta?.height, 1080);
      const cam = M.cameraAt(this.storyboard.camera, t, this.enableDrift);

      this.els.world.style.transform = `translate3d(${vw / 2}px,${vh / 2}px,0) scale(${cam.zoom.toFixed(4)}) rotateZ(${cam.rotateZ.toFixed(3)}deg) translate3d(${(-cam.x).toFixed(2)}px,${(-cam.y).toFixed(2)}px,0)`;

      let mounted = 0;
      let culled = 0;
      let bends = 0;
      for (const state of this.itemStates.values()) {
        const temporal = M.isTemporallyActive(state.data, t, 0.2, 0.5);
        const inView = temporal && this.isInCameraFrustum(state, cam, vw, vh);
        if (inView) {
          try {
            if (!state.mounted) this.mountItem(state);
            this.updateItemMotion(state, t);
            mounted++;
            if (state.bendLayer) bends++;
          } catch (itemErr) {
            console.error(`TabletopX item error (${state.data.id}):`, itemErr);
            if (state.mounted) this.unmountItem(state);
            culled++;
          }
        } else {
          if (state.mounted) this.unmountItem(state);
          culled++;
        }
      }
      this.stats = { totalItems: this.itemStates.size, mountedItems: mounted, culledItems: culled, activeBendPools: bends };

      this.updateUnderlays(t);
      this.updateHighlights(t);
      this.updateTransfers(t);
      this.updateCutaways(t);
    }
  }

  window.TabletopEngine = { TabletopRenderer };
  if (manualMode) return;

  let currentRenderer = null;
  let currentFps = 60;
  let currentDuration = 10;

  async function applyEpisodeData(data, baseUrl = storyUrl) {
    currentRenderer = new TabletopRenderer(data, baseUrl);
    currentFps = num(currentRenderer.storyboard.meta?.fps, 60);
    currentDuration = num(currentRenderer.storyboard.meta?.duration, 10);
    window.__tabletopxReady = true;
    window.__assetsReady = true;
    window.__tabletopxRenderer = currentRenderer;
    window.__tabletopxStats = () => currentRenderer.stats;
    window.__renderFrame = (frameIndex, fps) => {
      const rate = num(fps, currentFps);
      currentRenderer.renderAt(Math.max(0, Math.floor(num(frameIndex))) / rate);
    };
    window.__renderTime = (t) => {
      currentRenderer.renderAt(clamp(num(t), 0, currentDuration));
    };
    window.__setDrift = (enabled) => {
      currentRenderer.enableDrift = Boolean(enabled);
      currentRenderer.renderAt(currentRenderer.lastTime);
    };
    return currentRenderer.storyboard;
  }

  async function loadStoryboard() {
    const res = await fetch(storyUrl.href, { cache: "no-store" });
    if (!res.ok) throw new Error(`Episode fetch failed: ${res.status} ${res.statusText}`);
    const data = await res.json();
    const compiled = await applyEpisodeData(data, storyUrl);
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "tabletopx:ready", duration: compiled.meta.duration, fps: compiled.meta.fps, stats: currentRenderer.stats }, "*");
    }
    // Decode any image assets asynchronously without blocking initial stage paint
    Promise.all(
      Array.from(document.querySelectorAll("img"), (img) => img.decode().catch(() => undefined))
    ).catch(() => undefined);
    return compiled;
  }

  // Listen for live commands from TabletopX Studio parent shell
  window.addEventListener("message", async (ev) => {
    const msg = ev.data || {};
    if (!msg || typeof msg.type !== "string") return;
    if (msg.type === "tabletopx:seek" && currentRenderer) {
      currentRenderer.renderAt(clamp(num(msg.time), 0, currentDuration));
    } else if (msg.type === "tabletopx:setDrift" && currentRenderer) {
      currentRenderer.enableDrift = Boolean(msg.enabled);
      currentRenderer.renderAt(currentRenderer.lastTime);
    } else if (msg.type === "tabletopx:updateEpisode" && msg.episode) {
      const prevTime = currentRenderer ? currentRenderer.lastTime : 0;
      const base = msg.baseUrl ? new URL(msg.baseUrl, location.href) : storyUrl;
      await applyEpisodeData(msg.episode, base);
      currentRenderer.renderAt(clamp(prevTime, 0, currentDuration));
      window.parent.postMessage({ type: "tabletopx:stats", stats: currentRenderer.stats }, "*");
    } else if (msg.type === "tabletopx:getStats" && currentRenderer) {
      window.parent.postMessage({ type: "tabletopx:stats", stats: currentRenderer.stats }, "*");
    }
  });

  const start = loadStoryboard().catch((err) => {
    const message = document.createElement("pre");
    message.className = "renderer-error";
    message.textContent = `TabletopX could not load the episode.\n${err.stack || err}`;
    document.body.appendChild(message);
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "tabletopx:error", message: String(err.message || err) }, "*");
    }
    throw err;
  });

  if (live) {
    const scrubber = document.querySelector("#time-scrubber");
    const label = document.querySelector("#time-label");
    const playBtn = document.querySelector("#play-toggle");
    let playing = false;
    let playTime = 0;
    let lastTs = null;

    function showTime(t) {
      if (!currentRenderer) return;
      const ct = clamp(t, 0, currentDuration);
      currentRenderer.renderAt(ct);
      if (scrubber) scrubber.value = String(ct);
      if (label) label.textContent = `${ct.toFixed(2)} s`;
    }

    function animate(ts) {
      if (!playing) return;
      if (lastTs === null) lastTs = ts;
      playTime += (ts - lastTs) / 1000;
      lastTs = ts;
      if (playTime >= currentDuration) playTime = 0;
      showTime(playTime);
      requestAnimationFrame(animate);
    }

    playBtn?.addEventListener("click", () => {
      playing = !playing;
      playBtn.textContent = playing ? "Pause" : "Play";
      if (playing) {
        playTime = num(scrubber?.value);
        lastTs = null;
        requestAnimationFrame(animate);
      }
    });
    scrubber?.addEventListener("input", () => {
      playing = false;
      if (playBtn) playBtn.textContent = "Play";
      showTime(num(scrubber.value));
    });
    document.querySelector("#reload-storyboard")?.addEventListener("click", async () => {
      playing = false;
      if (playBtn) playBtn.textContent = "Play";
      await loadStoryboard();
      showTime(0);
    });
    function fitLiveStage() {
      const sw = num(currentRenderer?.storyboard?.meta?.width, 1920);
      const sh = num(currentRenderer?.storyboard?.meta?.height, 1080);
      const ctrl = document.querySelector("#live-controls");
      const ch = ctrl ? Math.max(ctrl.offsetHeight, 56) : 56;
      const scale = Math.min(1, window.innerWidth / sw, window.innerHeight / (sh + ch));
      document.body.style.zoom = String(scale);
      document.body.style.width = `${sw}px`;
      document.body.style.margin = "0 auto";
    }
    start.then(fitLiveStage).catch(() => {});
    window.addEventListener("resize", fitLiveStage);
  }

  window.__tabletopxLoadPromise = start;
})();
