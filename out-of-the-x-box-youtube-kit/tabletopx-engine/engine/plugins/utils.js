/* Shared deterministic DOM/SVG/formatting helpers for TabletopX plugins. */
(function (root) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
  const lerp = (a, b, u) => a + (b - a) * u;
  const num = (v, fb = 0) => (Number.isFinite(Number(v)) ? Number(v) : fb);
  const safeId = (v) => String(v || "").replace(/[^a-zA-Z0-9_-]/g, "_");

  function seededRandom(seedText) {
    let state = 0x811c9dc5;
    for (const c of String(seedText)) {
      state = Math.imul(state ^ c.charCodeAt(0), 0x01000193) >>> 0;
    }
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let v = state;
      v = Math.imul(v ^ (v >>> 15), v | 1);
      v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
      return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeValueNoise1D(random, period) {
    const table = [];
    const len = 64;
    for (let i = 0; i < len; i++) table.push(random() - 0.5);
    return (pos) => {
      const x = pos / Math.max(2, period);
      const i0 = Math.floor(x);
      const f = x - i0;
      const u = f * f * (3 - 2 * f);
      const a = table[((i0 % len) + len) % len];
      const b = table[(((i0 + 1) % len) + len) % len];
      return a + (b - a) * u;
    };
  }

  function makeTornPair(id, width, height, opts = {}) {
    const random = seededRandom(id || "card");
    const w = Math.max(60, num(width, 400));
    const h = Math.max(60, num(height, 220));
    const sides = opts.tornSides || "all";
    const tearT = sides === "all" || sides === "tb";
    const tearB = sides === "all" || sides === "tb" || sides === "lrb";
    const tearL = sides === "all" || sides === "lr" || sides === "lrb";
    const tearR = sides === "all" || sides === "lr" || sides === "lrb";
    const jag = num(opts.jag, 14);
    const lipBase = num(opts.lip, 3.2);

    const outerN = [
      makeValueNoise1D(random, 118),
      makeValueNoise1D(random, 30),
      makeValueNoise1D(random, 9),
    ];
    const lipN = [
      makeValueNoise1D(random, 56),
      makeValueNoise1D(random, 14),
    ];

    const sampleOut = (s, seedOff, active, edgeScale = 1) => {
      if (!active) return 0;
      const p = s + seedOff;
      const macro = outerN[0](p) * jag * 1.1 * edgeScale;
      const med = outerN[1](p) * jag * 0.58 * edgeScale;
      const micro = outerN[2](p) * jag * 0.25 * edgeScale;
      return clamp(jag * 0.52 + macro + med + micro, 0.5, jag * 1.25);
    };

    const sampleLip = (s, seedOff, active) => {
      if (!active) return 0;
      const p = s + seedOff;
      // Non-uniform raw-pulp fiber tear: ~30-40% of edge has 0px white (bare rip),
      // remaining stretches vary irregularly between thin wisps and occasional patches.
      const mask = lipN[0](p + 41) * 1.65 + lipN[1](p + 97) * 1.05;
      if (mask < -0.05) return 0;
      const burst = Math.pow(clamp((mask + 0.05) / 1.15), 1.35);
      const micro = Math.max(0, (lipN[1](p + 173) + 0.5) * 1.5);
      const raw = lipBase * (0.18 + burst * 1.85) + micro * (lipBase * 0.32);
      return clamp(raw, 0, Math.max(2.5, lipBase * 2.2));
    };

    const jitter = () => (random() - 0.5) * 2.2;
    const step = (active) => (active ? 3.5 + random() * 3.0 : Math.max(24, w * 0.25));

    // Pre-sample deterministic continuous edge curves so adjacent corners intersect cleanly.
    const oT = (x) => sampleOut(x, 0, tearT, 0.85);
    const oR = (y) => w - sampleOut(y, 311, tearR, 1.0);
    const oB = (x) => h - sampleOut(x, 647, tearB, 0.88);
    const oL = (y) => sampleOut(y, 991, tearL, 1.0);

    const iT = (x) => oT(x) + sampleLip(x, 0, tearT);
    const iR = (y) => oR(y) - sampleLip(y, 311, tearR);
    const iB = (x) => oB(x) - sampleLip(x, 647, tearB);
    const iL = (y) => oL(y) + sampleLip(y, 991, tearL);

    const solveCorner = (xFn, yFn, initX, initY) => {
      let cx = initX;
      let cy = initY;
      for (let k = 0; k < 5; k++) {
        cx = xFn(cy);
        cy = yFn(cx);
      }
      return [cx, cy];
    };

    const buildLoop = (xT, xR, xB, xL, withMicroJitter) => {
      const tl = solveCorner(xL, xT, 0, 0);
      const tr = solveCorner(xR, xT, w, 0);
      const br = solveCorner(xR, xB, w, h);
      const bl = solveCorner(xL, xB, 0, h);
      const pts = [];
      const pad = 2.5;

      pts.push(tl);
      for (let x = tl[0] + step(tearT); x < tr[0] - pad; x += step(tearT)) {
        const y = xT(x) + (withMicroJitter && tearT ? jitter() : 0);
        pts.push([x, Math.max(0, y)]);
      }
      pts.push(tr);
      for (let y = tr[1] + step(tearR); y < br[1] - pad; y += step(tearR)) {
        const x = xR(y) + (withMicroJitter && tearR ? jitter() : 0);
        pts.push([Math.min(w, x), y]);
      }
      pts.push(br);
      for (let x = br[0] - step(tearB); x > bl[0] + pad; x -= step(tearB)) {
        const y = xB(x) + (withMicroJitter && tearB ? jitter() : 0);
        pts.push([x, Math.min(h, y)]);
      }
      pts.push(bl);
      for (let y = bl[1] - step(tearL); y > tl[1] + pad; y -= step(tearL)) {
        const x = xL(y) + (withMicroJitter && tearL ? jitter() : 0);
        pts.push([Math.max(0, x), y]);
      }
      return pts;
    };

    const outerPts = buildLoop(oT, oR, oB, oL, true);
    const innerPts = buildLoop(iT, iR, iB, iL, false);

    const fmt = (arr) => arr.map(([x, y]) => `${((100 * x) / w).toFixed(2)}% ${((100 * y) / h).toFixed(2)}%`).join(",");
    return { outer: fmt(outerPts), inner: fmt(innerPts) };
  }

  function makeTornPolygon(id, width, height, jag = 14) {
    return makeTornPair(id, width, height, { jag }).outer;
  }

  function makeLinkIconSvg() {
    const svg = svgEl("svg", { viewBox: "0 0 24 24", width: "16", height: "16", fill: "none", stroke: "currentColor", "stroke-width": "2.2", "stroke-linecap": "round", "stroke-linejoin": "round", class: "clip-meta-link-icon", "aria-hidden": "true" });
    svg.appendChild(svgEl("path", { d: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" }));
    svg.appendChild(svgEl("path", { d: "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" }));
    return svg;
  }

  function el(tag, attrs = {}, text) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null) continue;
      if (k === "className" || k === "class") node.className = String(v);
      else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
      else node.setAttribute(k, String(v));
    }
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgEl(tag, attrs = {}, text) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null) continue;
      node.setAttribute(k, String(v));
    }
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function addGrain(parent, className = "item-grain") {
    const g = document.createElement("div");
    g.className = className;
    g.setAttribute("aria-hidden", "true");
    parent.appendChild(g);
    return g;
  }

  function addSafeRichText(parent, html) {
    const parsed = new DOMParser().parseFromString(String(html || ""), "text/html");
    const copy = (source, target) => {
      for (const child of source.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
          target.appendChild(document.createTextNode(child.textContent || ""));
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          const isHl = child.tagName === "SPAN" && child.hasAttribute("data-hl");
          const isStrong = child.tagName === "STRONG" || child.tagName === "B";
          const isEm = child.tagName === "EM" || child.tagName === "I";
          const isBr = child.tagName === "BR";
          if (isBr) {
            target.appendChild(document.createElement("br"));
          } else if (isHl) {
            const next = document.createElement("span");
            next.setAttribute("data-hl", safeId(child.getAttribute("data-hl")));
            copy(child, next);
            target.appendChild(next);
          } else if (isStrong || isEm) {
            const next = document.createElement(isStrong ? "strong" : "em");
            copy(child, next);
            target.appendChild(next);
          } else {
            copy(child, target);
          }
        }
      }
    };
    copy(parsed.body, parent);
  }

  function formatNumber(value, opts = {}) {
    const decimals = Math.max(0, Math.min(4, Math.trunc(num(opts.decimals, 0))));
    const prefix = opts.prefix !== undefined ? String(opts.prefix) : "";
    const suffix = opts.suffix !== undefined ? String(opts.suffix) : "";
    const formatted = Number(value).toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return `${prefix}${formatted}${suffix}`;
  }

  function resolveAssetUrl(src, baseUrl) {
    if (!src) return "";
    if (/^(https?:|data:|blob:)/i.test(src)) return src;
    try {
      return new URL(src, baseUrl || location.href).href;
    } catch {
      return src;
    }
  }

  function phase(t, start, dur) {
    return clamp((t - num(start, 0)) / Math.max(0.001, num(dur, 0.4)));
  }

  function restingTilt(id, fallback = 0, range = 2.4) {
    if (fallback !== undefined && fallback !== null && Number.isFinite(Number(fallback))) {
      return Number(fallback);
    }
    const r = seededRandom(`tilt:${id}`)();
    return Number(((r * 2 - 1) * range).toFixed(2));
  }

  function outCubic(p) {
    return 1 - Math.pow(1 - clamp(p), 3);
  }

  function outQuint(p) {
    return 1 - Math.pow(1 - clamp(p), 5);
  }

  function outBack(p, s = 1.28) {
    const c = clamp(p) - 1;
    return 1 + (s + 1) * c * c * c + s * c * c;
  }

  function inOutCubic(p) {
    const c = clamp(p);
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  }

  function drawDprCanvas(canvas, width, height) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(10, Math.round(width));
    const h = Math.max(10, Math.round(height));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext("2d");
    return { ctx, dpr, w, h };
  }

  const api = {
    SVG_NS,
    clamp,
    lerp,
    num,
    safeId,
    seededRandom,
    makeTornPair,
    makeTornPolygon,
    makeLinkIconSvg,
    el,
    svgEl,
    addGrain,
    addSafeRichText,
    formatNumber,
    resolveAssetUrl,
    phase,
    restingTilt,
    outCubic,
    outQuint,
    outBack,
    inOutCubic,
    drawDprCanvas,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TabletopUtils = api;
})(typeof window !== "undefined" ? window : globalThis);
