/* TabletopX pure-time plugin-driven scene renderer.
 * Every item mounts/updates through window.TabletopPlugins (zero hardcoded switch).
 * window.__renderFrame() returns a Promise that resolves only after fonts,
 * images, and active <video> elements finish seeking for frame-accurate capture.
 */
(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const M = window.TabletopMotion;
  const K = window.TabletopKinetics || null;
  const C = window.TabletopComponents;
  const P = window.TabletopPlugins;
  const T = window.TabletopThemes;

  const getEls = () => ({
    viewport: document.querySelector("#viewport"),
    world: document.querySelector("#world"),
    tableLayer: document.querySelector("#layer-table"),
    underlayLayer: document.querySelector("#layer-underlays"),
    itemLayer: document.querySelector("#layer-items"),
    transferLayer: document.querySelector("#layer-transfers"),
    cutawayLayer: document.querySelector("#layer-cutaways"),
    horizonStripe: document.querySelector(".desk-horizon-stripe"),
    watermark: document.querySelector("#watermark"),
    brandIcon: document.querySelector("#brand-pill-icon"),
    chapterTag: document.querySelector("#chapter-tag"),
    scrubber: document.querySelector("#time-scrubber"),
  });

  const manualMode = Boolean(window.__TABLETOPX_MANUAL__);
  const params = new URLSearchParams(location.search);
  const storyParam = params.get("storyboard") || "/episodes/ep02_reference_showcase/episode.json";
  const storyUrl = new URL(storyParam, location.href);
  const live = !manualMode && params.get("live") === "1";
  const embedded = !manualMode && params.get("embedded") === "1";
  const viewScale = parseFloat(params.get("scale") || "1");
  if (live) document.body.classList.add("live");
  if (embedded) document.body.classList.add("embedded");
  if (Number.isFinite(viewScale) && viewScale > 0 && Math.abs(viewScale - 1) > 0.001) {
    document.body.classList.add("draft-scale");
    document.documentElement.style.setProperty("--viewport-scale", String(viewScale));
  }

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
      strip.style.width = `${i === count - 1 ? width - left : stripW + 1.2}px`;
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

  function waitForPaint(video) {
    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const timer = setTimeout(done, 140);
      if (video && typeof video.requestVideoFrameCallback === "function") {
        try {
          video.requestVideoFrameCallback(() => {
            clearTimeout(timer);
            requestAnimationFrame(done);
          });
          return;
        } catch {}
      }
      requestAnimationFrame(() => {
        clearTimeout(timer);
        done();
      });
    });
  }

  function waitForVideoSeek(video, targetTime, timeoutMs = 4000, loop = false) {
    if (!video || video.readyState === 0) {
      return new Promise((resolve) => {
        if (!video) return resolve();
        const done = () => {
          video.removeEventListener("loadedmetadata", onMeta);
          clearTimeout(timer);
          resolve();
        };
        const onMeta = () => {
          video.removeEventListener("loadedmetadata", onMeta);
          clearTimeout(timer);
          waitForVideoSeek(video, targetTime, timeoutMs, loop).then(resolve);
        };
        const timer = setTimeout(done, timeoutMs);
        video.addEventListener("loadedmetadata", onMeta, { once: true });
      });
    }
    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : Math.max(targetTime + 1, 1);
    const raw = Math.max(0, targetTime);
    const clamped = loop && dur > 0.05 ? (raw % dur) : Math.max(0, Math.min(dur - 0.001, raw));
    if (!video.seeking && Math.abs(video.currentTime - clamped) <= 0.012 && video.readyState >= 2) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        video.removeEventListener("seeked", onSeeked);
        waitForPaint(video).then(resolve);
      };
      const timer = setTimeout(finish, timeoutMs);
      const onSeeked = () => finish();
      video.addEventListener("seeked", onSeeked, { once: true });
      if (!video.seeking || Math.abs(video.currentTime - clamped) > 0.02) {
        try {
          video.currentTime = clamped;
        } catch {
          finish();
        }
      }
    });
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
      this.applyTheme(this.storyboard.theme);
      this.buildUnderlays();
      this.prepareItemEntries();
      this.buildTransfers();
      this.buildCutaways();
      this.buildHud();
      this.renderAt(0);
    }

    clearLayers() {
      this.els.underlayLayer?.replaceChildren();
      this.els.itemLayer?.replaceChildren();
      this.els.transferLayer?.replaceChildren();
      this.els.cutawayLayer?.replaceChildren();
      this.itemStates.clear();
      this.underlayNodes.clear();
      this.transferNodes = [];
      this.cutawayNodes = [];
    }

    applyTheme(themeOverride) {
      const meta = this.storyboard.meta || {};
      const width = num(meta.width, 1920);
      const height = num(meta.height, 1080);
      const ww = num(meta.world_width, 8000);
      const wh = num(meta.world_height, 4000);
      if (this.els.viewport) {
        this.els.viewport.style.width = `${width}px`;
        this.els.viewport.style.height = `${height}px`;
      }
      if (this.els.world) {
        this.els.world.style.width = `${ww}px`;
        this.els.world.style.height = `${wh}px`;
      }
      for (const layer of [this.els.tableLayer, this.els.underlayLayer, this.els.itemLayer, this.els.transferLayer]) {
        if (!layer) continue;
        if (layer === this.els.tableLayer) {
          layer.style.left = "-600px";
          layer.style.top = "-600px";
          layer.style.width = `${ww + 1200}px`;
          layer.style.height = `${wh + 1200}px`;
        } else {
          layer.style.width = `${ww}px`;
          layer.style.height = `${wh}px`;
        }
      }
      this.els.underlayLayer?.setAttribute("viewBox", `0 0 ${ww} ${wh}`);
      const root = manualMode ? this.els.viewport : document.documentElement;
      if (T && typeof T.applyTheme === "function") {
        this.activeTheme = T.applyTheme(root, themeOverride || this.storyboard.theme);
      }
      if (this.els.watermark) {
        const wmText = String(meta.watermark || "");
        this.els.watermark.replaceChildren();
        // Safely style italic curved serif x inside classic transparent watermark
        const parts = wmText.split(/([𝑥𝑥x])/g);
        const raw = wmText;
        if (raw.includes("𝑥")) {
          const chunks = raw.split("𝑥");
          chunks.forEach((ch, idx) => {
            if (ch) this.els.watermark.appendChild(document.createTextNode(ch));
            if (idx < chunks.length - 1) {
              const sp = document.createElement("span");
              sp.className = "wm-x";
              sp.textContent = "x";
              this.els.watermark.appendChild(sp);
            }
          });
        } else {
          this.els.watermark.textContent = wmText;
        }
        void parts;
      }
    }

    buildUnderlays() {
      const underlayLayer = this.els.underlayLayer;
      if (!underlayLayer) return;
      const defs = svgEl("defs");
      const marker = svgEl("marker", { id: "arrowHead", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 11, markerHeight: 11, orient: "auto-start-reverse" });
      marker.appendChild(svgEl("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: this.activeTheme?.accent_crimson || "#E11D2E" }));
      defs.appendChild(marker);
      underlayLayer.appendChild(defs);

      for (const u of this.storyboard.underlays || []) {
        if (u.type === "arrow" || u.type === "path") {
          const path = svgEl("path", {
            d: u.d || "",
            fill: "none",
            stroke: u.color || this.activeTheme?.accent_crimson || "#E11D2E",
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
            const c = svgEl("circle", { cx: num(u.x), cy: num(u.y), r: 0, fill: "none", stroke: u.color || this.activeTheme?.accent_amber || "#D0D4DC", "stroke-width": 6 });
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
      sorted.sort((a, b) => {
        const ao = a.item.type === "sketch_annotation" || num(a.item.z_index, 10) >= 60 ? 1 : 0;
        const bo = b.item.type === "sketch_annotation" || num(b.item.z_index, 10) >= 60 ? 1 : 0;
        if (ao !== bo) return ao - bo;
        if (ao) return num(a.item.z_index, 10) - num(b.item.z_index, 10) || a.landAt - b.landAt || a.sourceIndex - b.sourceIndex;
        return a.landAt - b.landAt || num(a.item.z_index, 10) - num(b.item.z_index, 10) || a.sourceIndex - b.sourceIndex;
      });
      sorted.forEach((entry, stackIndex) => {
        const pDef = P && typeof P.resolvePreset === "function" ? P.resolvePreset(entry.item.type) : null;
        const itemData = pDef
          ? { ...(pDef.sampleProps || {}), ...entry.item, type: pDef.engine, variant: entry.item.variant || pDef.variant }
          : entry.item;
        const plugin = P ? P.get(itemData.type) : null;
        const [dw, dh] = (pDef && Array.isArray(pDef.defaultSize))
          ? pDef.defaultSize
          : (plugin && Array.isArray(plugin.defaultSize) ? plugin.defaultSize : [580, 250]);
        const width = num(itemData.width, dw);
        const height = num(itemData.height, dh);
        this.itemStates.set(itemData.id, {
          data: itemData,
          plugin,
          preset: pDef,
          width,
          height,
          stackIndex,
          mounted: false,
          pair: null,
          node: null,
          body: null,
          shadow: null,
          pluginState: null,
          bendLayer: null,
          bendStrips: [],
          bendable: itemData.bendable !== undefined
            ? Boolean(itemData.bendable)
            : Boolean(plugin
              ? (plugin.bendable || (itemData.enter && (itemData.enter.style === "feather_drop" || itemData.enter.style === "feather_camera_drop")))
              : (itemData.type === "torn_paper" || itemData.type === "clipping" || (itemData.enter && (itemData.enter.style === "feather_drop" || itemData.enter.style === "feather_camera_drop")))),
        });
      });
    }

    mountItem(state) {
      if (state.mounted) return;
      const item = state.data;
      const { width, height, plugin } = state;

      const pair = document.createElement("div");
      pair.className = "item-pair";
      pair.dataset.itemId = item.id;
      pair.style.width = `${width}px`;
      pair.style.height = `${height}px`;
      pair.style.left = `${num(item.x) - width / 2}px`;
      pair.style.top = `${num(item.y) - height / 2}px`;

      const wrapper = document.createElement("div");
      const pluginCls = plugin ? `item-${plugin.id}` : `item-${item.type}`;
      wrapper.className = `item ${pluginCls}${state.bendable ? " item-has-bend" : ""}`;
      wrapper.dataset.itemId = item.id;
      if (item.chrome) wrapper.dataset.txChrome = String(item.chrome);
      if (item.accent_color || item.accent) {
        wrapper.style.setProperty("--tx-accent", String(item.accent_color || item.accent));
      }
      wrapper.style.width = `${width}px`;
      wrapper.style.height = `${height}px`;
      wrapper.style.left = "0px";
      wrapper.style.top = "0px";

      const ctx = {
        item,
        width,
        height,
        baseUrl: this.baseUrl,
        theme: this.activeTheme,
      };

      let pluginState = null;
      let body = null;
      if (plugin && typeof plugin.mount === "function") {
        pluginState = plugin.mount(ctx);
        body = pluginState && pluginState.node ? pluginState.node : pluginState;
      } else {
        // Fallback safety card if an unknown plugin type slips in
        body = C.createPaperItem({ ...item, headline: item.headline || item.type }, width, height);
      }
      wrapper.appendChild(body);

      const hlRects = Array.isArray(state.data.highlight_rects) ? state.data.highlight_rects : [];
      const yellowSweeps = [];
      if (hlRects.length) {
        const yLayer = document.createElement("div");
        yLayer.className = "tx-yellow-layer";
        for (const hr of hlRects) {
          const bar = document.createElement("div");
          bar.className = "tx-yellow-sweep";
          bar.style.left = `${num(hr.x, 0)}%`;
          bar.style.top = `${num(hr.y, 0)}%`;
          bar.style.width = `${num(hr.w, 20)}%`;
          bar.style.height = `${num(hr.h, 5)}%`;
          bar.style.background = hr.color || "rgba(250, 204, 21, 0.52)";
          bar.style.clipPath = "inset(0 100% 0 0)";
          yLayer.appendChild(bar);
          yellowSweeps.push({
            el: bar,
            start: num(hr.start, num(state.data.enter_at, 0) + 0.8),
            duration: Math.max(0.1, num(hr.duration, 0.9)),
          });
        }
        const yHost = (pluginState && pluginState.highlightHost) || wrapper;
        yHost.appendChild(yLayer);
      }

      const enterStyle = item.enter && item.enter.style;
      const isFeatherDrop = enterStyle === "feather_camera_drop" || enterStyle === "feather_drop";
      const forceDynShadow = Boolean(item.dynamicShadow || isFeatherDrop);
      const noShadow = !forceDynShadow && Boolean((plugin && plugin.hasOwnShadow) || item.noShadow);
      const shadow = document.createElement("div");
      shadow.className = "item-shadow";
      shadow.setAttribute("aria-hidden", "true");
      if (!noShadow && body) {
        const pluginId = plugin ? plugin.id : "";
        const needsDomClone = pluginId === "die_cut_sticker_frame" || pluginId === "sticker" || pluginId === "wallet_slot" || pluginId === "conveyor_loop" || pluginId === "stopwatch_precision" || pluginId === "price_tag_drop" || (forceDynShadow && plugin && plugin.hasOwnShadow);
        const itemShadowColor = typeof item.shadowColor === "string" && item.shadowColor.trim() ? item.shadowColor.trim() : "";
        if (needsDomClone) {
          const clone = body.cloneNode(true);
          clone.classList.add("shadow-shape");
          if (itemShadowColor) {
            clone.style.filter = `url(#${this.ensureShadowFilter(itemShadowColor)})`;
          }
          clone.querySelectorAll(".terminal-cursor, .tag-twine, .chart-badge, .tape-strip, .sticky-pin, .tx-yellow-layer").forEach((n) => n.remove());
          clone.querySelectorAll("[data-hl]").forEach((n) => n.removeAttribute("data-hl"));
          shadow.appendChild(clone);
        } else {
          // Fast solid silhouette matching torn clip-path / border-radius without cloning 1080p images.
          const box = document.createElement("div");
          box.className = "shadow-box";
          if (itemShadowColor) {
            box.style.setProperty("--item-shadow-color", itemShadowColor);
          }
          if (body.classList.contains("torn-paper")) {
            box.classList.add("torn-paper");
            const tp = body.style.getPropertyValue("--torn-points");
            if (tp) box.style.setProperty("--torn-points", tp);
          }
          if (body.style.borderRadius) box.style.borderRadius = body.style.borderRadius;
          shadow.appendChild(box);
        }
      }
      pair.append(shadow, wrapper);
      this.els.itemLayer.appendChild(pair);

      state.pair = pair;
      state.node = wrapper;
      state.body = body;
      state.shadow = shadow;
      state.pluginState = pluginState;
      state.yellowSweeps = yellowSweeps;
      state.mounted = true;
    }

    ensureShadowFilter(color) {
      const safe = color.replace(/[^a-zA-Z0-9_-]/g, "_");
      const id = `shadowTint_${safe}`;
      if (document.getElementById(id)) return id;
      const defs = document.querySelector("svg.filter-defs");
      if (!defs) return "shadowTint";
      const f = svgEl("filter", { id, x: "-30%", y: "-30%", width: "160%", height: "160%", "color-interpolation-filters": "sRGB" });
      f.appendChild(svgEl("feFlood", { "flood-color": color, result: "tint" }));
      f.appendChild(svgEl("feComposite", { in: "tint", in2: "SourceAlpha", operator: "in" }));
      defs.appendChild(f);
      return id;
    }

    unmountItem(state) {
      if (!state.mounted) return;
      state.pair.remove();
      state.pair = null;
      state.node = null;
      state.body = null;
      state.shadow = null;
      state.pluginState = null;
      state.yellowSweeps = [];
      state.bendLayer = null;
      state.bendStrips = [];
      state.mounted = false;
    }

    ensureBendPool(state) {
      if (state.bendLayer) return;
      const built = createBendStrips(state.body, state.width, state.height, 24);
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
        frame.appendChild(Object.assign(document.createElement("div"), { className: "cutaway-scrim" }));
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
      const brandIconSrc = this.storyboard.meta?.brandIcon;
      if (this.els.brandIcon && brandIconSrc) {
        this.els.brandIcon.src = new URL(brandIconSrc, this.baseUrl).href;
        this.els.brandIcon.classList.add("is-loaded");
      }
      this._beatTags = Array.isArray(this.storyboard.meta?.beatTags) ? this.storyboard.meta.beatTags : [];
    }

    updateHud(t) {
      if (!this.els.chapterTag) return;
      if (!this._beatTags || !this._beatTags.length) {
        this.els.chapterTag.classList.remove("is-visible");
        return;
      }
      let active = "";
      for (const bt of this._beatTags) {
        if (t >= num(bt.t, 0)) active = String(bt.label || "");
      }
      if (active) {
        if (this.els.chapterTag.textContent !== active) this.els.chapterTag.textContent = active;
        this.els.chapterTag.classList.add("is-visible");
      } else {
        this.els.chapterTag.classList.remove("is-visible");
      }
    }

    isInCameraFrustum(state, cam, vw, vh) {
      const st = state.data && state.data.enter && state.data.enter.style;
      if (st === "feather_camera_drop" || st === "feather_drop") return true;
      const margin = 520;
      const halfW = (vw / Math.max(0.2, cam.zoom)) * 0.5 + margin + state.width * 0.65;
      const halfH = (vh / Math.max(0.2, cam.zoom)) * 0.5 + margin + state.height * 0.65;
      const dx = Math.abs(num(state.data.x) - cam.x);
      const dy = Math.abs(num(state.data.y) - cam.y);
      return dx <= halfW && dy <= halfH;
    }

    updateItemMotion(state, t, cam) {
      const data = state.data;
      const st = data.enter && data.enter.style;
      const isFd = st === "feather_drop" || st === "feather_camera_drop";
      const entryCam = isFd ? M.cameraAt(this.storyboard.camera, num(data.enter_at, 0), false) : cam;
      const p = M.pose(data, t, entryCam);
      const ex = M.exitState(data, t);
      let ip = { ...p.item };
      let sp = { ...p.shadow };

      if (p.landed) {
        const moved = M.applyMoves(data, t);
        ip = { ...ip, x: moved.x, y: moved.y, rx: 0, ry: 0, rz: moved.rz };
        sp = { ...sp, x: moved.x + 4, y: moved.y + 6, rx: 0, ry: 0, rz: moved.rz, blur: 4.2 };
      }
      const cl = p.cornerLift || (p.landed && typeof M.breezeState === "function" ? M.breezeState(data, t, M.landTime(data)) : null);
      if (cl) {
        sp = { ...sp, blur: cl.shBlur, opacity: p.visible ? cl.shOp : 0 };
      }
      if (state.body) {
        if (cl) {
          state.body.style.transformOrigin = cl.origin;
          state.body.style.transform = `perspective(1200px) rotateX(${cl.rx.toFixed(2)}deg) rotateY(${cl.ry.toFixed(2)}deg)`;
        } else {
          state.body.style.transform = "";
        }
      }
      const shadowChild = state.shadow && state.shadow.firstElementChild;
      if (shadowChild) {
        if (cl) {
          shadowChild.style.transformOrigin = cl.origin;
          shadowChild.style.transform = `scale(${cl.shScale.toFixed(4)})`;
        } else {
          shadowChild.style.transform = "";
        }
      }
      if (data.ride) {
        const rp = M.ride(data.ride, t, num(data.ride.offset));
        ip = { ...ip, x: rp.x, y: rp.y, rz: rp.rz };
        sp = { ...sp, x: rp.x + 4, y: rp.y + 8, rz: rp.rz };
      }

      const baseX = num(data.x);
      const baseY = num(data.y);
      // Optional composable kinetics delta (parallax, orbit, reveal, impact, bounce, pulse, rotate, magnet, counter)
      const kd = K && Array.isArray(data.kinetics) && data.kinetics.length
        ? K.evaluateItemKinetics(data, t, cam, { x: baseX, y: baseY })
        : null;
      const kdx = kd ? num(kd.dx) : 0;
      const kdy = kd ? num(kd.dy) : 0;
      const krx = kd ? num(kd.rx) : 0;
      const kry = kd ? num(kd.ry) : 0;
      const krz = kd ? num(kd.rz) : 0;
      const ksx = kd ? num(kd.scaleX, 1) : 1;
      const ksy = kd ? num(kd.scaleY, 1) : 1;
      const kop = kd ? num(kd.opacityMul, 1) : 1;

      const alpha = p.visible ? ex.alpha * num(p.itemAlpha, 1) * kop : 0;
      let hlZoom = 1.0;
      if (data.highlight_at !== undefined && data.highlight_zoom !== false) {
        const hlStart = num(data.enter_at, 0) + num(data.highlight_at, 0.65);
        const hlDur = Math.max(0.2, num(data.highlight_duration, 1.05));
        const winStart = hlStart - 0.30;
        const winEnd = hlStart + hlDur + 0.60;
        // Guard: suppress item-level focus zoom if the camera is already panning/zooming on this beat.
        const camA = M.cameraAt(this.storyboard.camera, winStart, false);
        const camB = M.cameraAt(this.storyboard.camera, winEnd, false);
        const camBusy = Math.hypot(num(camB.baseX, camB.x) - num(camA.baseX, camA.x), num(camB.baseY, camB.y) - num(camA.baseY, camA.y)) > 25
          || Math.abs(num(camB.zoom, 1) - num(camA.zoom, 1)) > 0.015;
        if (!camBusy) {
          const rampIn = M.inOutSine(clamp((t - winStart) / 0.35));
          const rampOut = 1 - M.inOutSine(clamp((t - (hlStart + hlDur + 0.15)) / 0.45));
          hlZoom = 1 + num(data.highlight_zoom_amt, 0.045) * (rampIn * rampOut);
        }
      }
      const scX = num(ip.scale, 1) * ex.scale * hlZoom * ksx;
      const scY = num(ip.scale, 1) * ex.scale * hlZoom * ksy;

      state.node.style.opacity = alpha.toFixed(3);
      state.node.style.filter = num(p.itemBlur) > 0.05 ? `blur(${num(p.itemBlur).toFixed(2)}px)` : "";
      state.node.style.clipPath = ex.clipPath ? ex.clipPath : (kd && kd.clipPath ? kd.clipPath : "");
      state.node.style.transformOrigin = ex.origin ? ex.origin : (kd && kd.origin ? kd.origin : "");
      state.node.style.transform = `translate3d(${(ip.x - baseX + ex.dx + kdx).toFixed(2)}px,${(ip.y - baseY + ex.dy + kdy).toFixed(2)}px,0) perspective(1400px) rotateX(${(num(ip.rx) + krx + num(ex.rx)).toFixed(2)}deg) rotateY(${(num(ip.ry) + kry + num(ex.ry)).toFixed(2)}deg) rotateZ(${(num(ip.rz) + krz + num(ex.rz)).toFixed(2)}deg) scale(${scX.toFixed(4)},${scY.toFixed(4)})`;

      const shRx = num(sp.rx, num(ip.rx)) + krx + num(ex.rx);
      const shRy = num(sp.ry, num(ip.ry)) + kry + num(ex.ry);
      state.shadow.style.opacity = (sp.opacity * ex.alpha * kop).toFixed(3);
      state.shadow.style.filter = `blur(${Math.max(4.0, num(sp.blur, 7)).toFixed(1)}px)`;
      state.shadow.style.transform = `translate3d(${(sp.x - baseX + ex.dx + kdx).toFixed(2)}px,${(sp.y - baseY + ex.dy + kdy).toFixed(2)}px,0) perspective(1400px) rotateX(${shRx.toFixed(2)}deg) rotateY(${shRy.toFixed(2)}deg) rotateZ(${(num(sp.rz) + krz + num(ex.rz)).toFixed(2)}deg) scale(${(num(sp.scale, 1) * ex.scale * hlZoom * ksx).toFixed(4)},${(num(sp.scale, 1) * ex.scale * hlZoom * ksy).toFixed(4)})`;

      if (kd && kd.textOverride !== undefined && kd.textOverride !== null) {
        const counterTarget = state.node.querySelector("[data-counter]");
        if (counterTarget) counterTarget.textContent = kd.textOverride;
      }

      const isOverlay = data.type === "sketch_annotation" || num(data.z_index, 10) >= 60;
      state.pair.style.zIndex = String(isOverlay ? 200000 + state.stackIndex : (p.landed ? state.stackIndex + 10 : 100000 + state.stackIndex + 1));

      if (state.bendable) {
        const bending = p.visible && !p.landed && Math.abs(num(ip.bend)) > 0.25;
        if (bending) {
          this.ensureBendPool(state);
          state.body.style.visibility = "hidden";
          state.bendLayer.style.opacity = "1";
          const nStrips = state.bendStrips.length;
          const bowAmp = num(ip.bend) * 0.58;
          M.strips(ip.bend, state.width, nStrips).forEach((s, idx) => {
            const u = (2 * (idx + 0.5)) / nStrips - 1;
            const yBow = bowAmp * (1 - u * u);
            // Exact derivative of parabola yBow(x) = bowAmp*(1 - u^2) where u = 2x/w -> dy/dx = -4*bowAmp*u/w
            const skewDeg = (Math.atan((-4 * bowAmp * u) / Math.max(1, state.width)) * 180) / Math.PI;
            state.bendStrips[idx].style.transform = `perspective(1400px) translateY(${yBow.toFixed(2)}px) skewY(${skewDeg.toFixed(2)}deg) translateZ(${s.z.toFixed(2)}px) rotateY(${s.rotateY.toFixed(2)}deg)`;
          });
        } else {
          state.body.style.visibility = "visible";
          if (state.bendLayer) this.releaseBendPool(state);
        }
      }

      if (state.plugin && typeof state.plugin.update === "function" && state.pluginState) {
        state.plugin.update(
          { item: data, width: state.width, height: state.height, baseUrl: this.baseUrl, theme: this.activeTheme, asyncRender: Boolean(this._asyncRender) },
          t,
          state.pluginState
        );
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
            node.style.opacity = String(Math.pow(1 - ph, 1.4) * 0.52 * ex);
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
          el.style.setProperty("--highlight-color", act.color || "rgba(225,29,46,0.34)");
        });
      }
    }

    updateYellowSweeps(t) {
      for (const state of this.itemStates.values()) {
        if (!state.mounted || !state.yellowSweeps || !state.yellowSweeps.length) continue;
        for (const sw of state.yellowSweeps) {
          const p = M.outCubic(clamp((t - sw.start) / sw.duration));
          sw.el.style.clipPath = `inset(0 ${((1 - p) * 100).toFixed(2)}% 0 0)`;
          sw.el.style.opacity = p > 0.001 ? "1" : "0";
        }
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
            if (Math.abs(cw.media.currentTime - target) > 0.08) {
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

      if (this.els.world) {
        const tableTilt = cam.tiltX !== undefined ? num(cam.tiltX) : num(this.storyboard.meta?.tableTilt, 10);
        const tiltBoost = tableTilt !== 0 ? 1 + Math.abs(tableTilt) * 0.004 : 1;
        const zScale = cam.zoom * tiltBoost;
        this.els.world.style.transform = `translate3d(${vw / 2}px,${vh / 2}px,0) rotateX(${tableTilt.toFixed(2)}deg) scale(${zScale.toFixed(4)}) rotateZ(${cam.rotateZ.toFixed(3)}deg) translate3d(${(-cam.x).toFixed(2)}px,${(-cam.y).toFixed(2)}px,0)`;
      }
      if (this.els.horizonStripe) {
        // Move ribbon strictly on genuine camera pans (baseX), never on idle breathing drift.
        const bx = Number.isFinite(cam.baseX) ? cam.baseX : cam.x;
        this.els.horizonStripe.style.backgroundPositionX = `${(-bx).toFixed(1)}px`;
      }

      let mounted = 0;
      let culled = 0;
      let bends = 0;
      for (const state of this.itemStates.values()) {
        const temporal = M.isTemporallyActive(state.data, t, 0.2, 0.5);
        const inView = temporal && this.isInCameraFrustum(state, cam, vw, vh);
        if (inView) {
          try {
            if (!state.mounted) this.mountItem(state);
            this.updateItemMotion(state, t, cam);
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
      this.updateYellowSweeps(t);
      this.updateTransfers(t);
      this.updateCutaways(t);
      this.updateHud(t);
    }

    // Async frame barrier for Playwright deterministic capture (fast path when no media pending)
    renderAtAsync(t) {
      this._asyncRender = true;
      try {
        this.renderAt(t);
      } finally {
        this._asyncRender = false;
      }
      const waits = [];
      for (const state of this.itemStates.values()) {
        if (!state.mounted || !state.node) continue;
        const imgs = state.node.getElementsByTagName("img");
        for (let i = 0; i < imgs.length; i++) {
          if (!imgs[i].complete) waits.push(imgs[i].decode().catch(() => undefined));
        }
        const vids = state.node.getElementsByTagName("video");
        for (let i = 0; i < vids.length; i++) {
          const mediaStart = num(state.data.media_start, 0);
          const offset = mediaStart + Math.max(0, t - num(state.data.enter_at, 0));
          const isLoop = Boolean(state.data.loop);
          waits.push(waitForVideoSeek(vids[i], offset, 4000, isLoop));
        }
      }
      for (const cw of this.cutawayNodes) {
        const s = num(cw.data.start_at);
        const e = num(cw.data.end_at, s + 3);
        const fade = Math.max(0.15, num(cw.data.transition, 0.35));
        if (t >= s - fade && t <= e + fade && cw.media && cw.media.tagName === "VIDEO") {
          const mediaStart = num(cw.data.media_start, 0);
          waits.push(waitForVideoSeek(cw.media, mediaStart + Math.max(0, t - s), 4000, Boolean(cw.data.loop)));
        }
      }
      return waits.length ? Promise.all(waits) : undefined;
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
    window.__renderFrame = async (frameIndex, fps) => {
      const rate = num(fps, currentFps);
      await currentRenderer.renderAtAsync(Math.max(0, Math.floor(num(frameIndex))) / rate);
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
    return compiled;
  }

  window.addEventListener("message", async (ev) => {
    const msg = ev.data || {};
    if (!msg || typeof msg.type !== "string") return;
    if (msg.type === "tabletopx:seek" && currentRenderer) {
      currentRenderer.renderAt(clamp(num(msg.time), 0, currentDuration));
    } else if (msg.type === "tabletopx:setDrift" && currentRenderer) {
      currentRenderer.enableDrift = Boolean(msg.enabled);
      currentRenderer.renderAt(currentRenderer.lastTime);
    } else if (msg.type === "tabletopx:setTheme" && currentRenderer) {
      currentRenderer.applyTheme(msg.theme);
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

  if (embedded) {
    function fitEmbeddedStage() {
      const vp = document.querySelector("#viewport");
      if (!vp) return;
      const sw = num(currentRenderer?.storyboard?.meta?.width, 1920);
      const sh = num(currentRenderer?.storyboard?.meta?.height, 1080);
      const scale = Math.min(window.innerWidth / sw, window.innerHeight / sh);
      document.documentElement.style.cssText = "width:100%;height:100%;overflow:hidden;background:#050507;";
      document.body.style.cssText = "margin:0;width:100%;height:100%;overflow:hidden;background:#050507;position:relative;";
      vp.style.position = "absolute";
      vp.style.left = "50%";
      vp.style.top = "50%";
      vp.style.width = `${sw}px`;
      vp.style.height = `${sh}px`;
      vp.style.transformOrigin = "center center";
      vp.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(5)})`;
    }
    fitEmbeddedStage();
    start.then(fitEmbeddedStage).catch(() => {});
    window.addEventListener("resize", fitEmbeddedStage);
  }

  window.__tabletopxLoadPromise = start;
})();
