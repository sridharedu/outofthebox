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

  function makeTornPolygon(id, width, height, jag = 9) {
    const random = seededRandom(id || "card");
    const w = Math.max(60, num(width, 400));
    const h = Math.max(60, num(height, 220));
    const points = [];
    const step = () => 6 + random() * 8;
    const wobble = (amount) => (random() - 0.5) * amount;
    for (let x = 0; x < w; x += step()) points.push([x, wobble(jag)]);
    for (let y = 0; y < h; y += step()) points.push([w + wobble(jag), y]);
    for (let x = w; x > 0; x -= step()) points.push([x, h + wobble(jag)]);
    for (let y = h; y > 0; y -= step()) points.push([wobble(jag), y]);
    return points
      .map(([x, y]) => `${((100 * x) / w).toFixed(2)}% ${((100 * y) / h).toFixed(2)}%`)
      .join(",");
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
    makeTornPolygon,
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
