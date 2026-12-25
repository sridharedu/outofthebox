/* TabletopX Pluggable Offline Vendor Bridge (Zero-Build Local UMD Layer).
 * Exposes window.TabletopVendors with safe feature detection and deterministic
 * render wrappers so any plugin in engine/plugins/ works cleanly with or without
 * full third-party UMD bundles downloaded via `python engine/cli.py fetch-vendors`.
 * Zero CDN links. Zero runtime network calls.
 */
(function (root) {
  "use strict";

  const baseScript = typeof document !== "undefined" && document.currentScript
    ? document.currentScript.src
    : "";
  const VENDOR_BASE = baseScript ? baseScript.replace(/[^/]*$/, "") : "vendor/";

  const state = {
    iconsCore: null,
    iconsLoading: null,
    mapCache: new Map(),
  };

  function getAvailable() {
    return {
      lucide: Boolean(root.lucide && typeof root.lucide.createIcons === "function"),
      d3Geo: Boolean(root.d3 && typeof root.d3.geoPath === "function"),
      topojson: Boolean(root.topojson && typeof root.topojson.feature === "function"),
      katex: Boolean(root.katex && typeof root.katex.render === "function"),
      rough: Boolean(root.rough && typeof root.rough.svg === "function"),
      lottie: Boolean(root.lottie && typeof root.lottie.loadAnimation === "function"),
      chart: Boolean(typeof root.Chart === "function"),
      iconsCore: Boolean(state.iconsCore),
    };
  }

  async function loadIconsCore() {
    if (state.iconsCore) return state.iconsCore;
    if (state.iconsLoading) return state.iconsLoading;
    state.iconsLoading = fetch(`${VENDOR_BASE}icons-core.json`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        state.iconsCore = data && data.icons ? data : { icons: {}, aliases: {} };
        return state.iconsCore;
      })
      .catch(() => {
        state.iconsCore = { icons: {}, aliases: {} };
        return state.iconsCore;
      });
    return state.iconsLoading;
  }

  function resolveIconEntry(prefixName) {
    if (!state.iconsCore || !prefixName) return null;
    const key = String(prefixName).trim().toLowerCase();
    const icons = state.iconsCore.icons || {};
    const aliases = state.iconsCore.aliases || {};
    if (icons[key]) return icons[key];
    if (aliases[key] && icons[aliases[key]]) return icons[aliases[key]];
    // Allow shorthand without prefix (defaults to lucide:<name>)
    if (!key.includes(":") && icons[`lucide:${key}`]) return icons[`lucide:${key}`];
    return null;
  }

  function getIconSvg(prefixName, attrs = {}) {
    const entry = resolveIconEntry(prefixName);
    if (!entry) return "";
    const w = attrs.width || entry.width || 24;
    const h = attrs.height || entry.height || 24;
    const stroke = attrs.stroke || "currentColor";
    const fill = attrs.fill || "none";
    const cls = attrs.className ? ` class="${String(attrs.className).replace(/"/g, "")}"` : "";
    const vb = entry.viewBox || `0 0 ${entry.width || 24} ${entry.height || 24}`;
    return `<svg xmlns="http://www.w3.org/2000/svg"${cls} width="${w}" height="${h}" viewBox="${vb}" fill="${fill}" stroke="${stroke}" stroke-width="${attrs.strokeWidth || 2}" stroke-linecap="round" stroke-linejoin="round">${entry.body}</svg>`;
  }

  async function loadMap(mapName = "world-110m") {
    const safe = String(mapName).replace(/[^a-zA-Z0-9_-]/g, "");
    if (state.mapCache.has(safe)) return state.mapCache.get(safe);
    const res = await fetch(`${VENDOR_BASE}maps/${safe}.json`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Offline map not found: vendor/maps/${safe}.json`);
    const json = await res.json();
    state.mapCache.set(safe, json);
    return json;
  }

  // Deterministic KaTeX renderer with clean italic fallback
  function renderLatex(targetEl, expr, opts = {}) {
    if (!targetEl) return false;
    const tex = String(expr || "");
    if (root.katex && typeof root.katex.render === "function") {
      root.katex.render(tex, targetEl, {
        throwOnError: false,
        displayMode: Boolean(opts.displayMode),
        strict: "ignore",
      });
      return true;
    }
    targetEl.textContent = tex;
    targetEl.style.fontFamily = 'var(--font-mono, "JetBrains Mono", monospace)';
    targetEl.style.fontStyle = "italic";
    return false;
  }

  // Strictly deterministic Lottie frame scrubber (for window.__renderFrame)
  function renderLottieAt(animInstance, frame) {
    if (!animInstance || typeof animInstance.goToAndStop !== "function") return false;
    const f = Math.max(0, Number(frame) || 0);
    animInstance.goToAndStop(f, true);
    return true;
  }

  // Strictly deterministic Chart.js wrapper (animation disabled)
  function createStaticChart(canvas, config = {}) {
    if (typeof root.Chart !== "function" || !canvas) return null;
    const options = Object.assign({}, config.options || {}, {
      animation: false,
      animations: false,
      responsive: false,
      maintainAspectRatio: false,
    });
    return new root.Chart(canvas.getContext("2d"), Object.assign({}, config, { options }));
  }

  // Deterministic RoughJS helper
  function drawRough(targetEl, drawer, seed = 42) {
    if (!root.rough || !targetEl || typeof drawer !== "function") return null;
    const isSvg = targetEl.tagName && targetEl.tagName.toLowerCase() === "svg";
    const rc = isSvg ? root.rough.svg(targetEl) : root.rough.canvas(targetEl);
    return drawer(rc, { seed: Math.max(1, Number(seed) || 42) });
  }

  const api = {
    VENDOR_BASE,
    get available() {
      return getAvailable();
    },
    loadIconsCore,
    getIconSvg,
    hasIcon: (name) => Boolean(resolveIconEntry(name)),
    listIconNames: () => (state.iconsCore ? Object.keys(state.iconsCore.icons || {}) : []),
    loadMap,
    renderLatex,
    renderLottieAt,
    createStaticChart,
    drawRough,
    get lucide() { return root.lucide || null; },
    get d3() { return root.d3 || null; },
    get topojson() { return root.topojson || null; },
    get katex() { return root.katex || null; },
    get rough() { return root.rough || null; },
    get lottie() { return root.lottie || null; },
    get Chart() { return root.Chart || null; },
  };

  // Preload core icon dictionary locally if running in browser
  if (typeof fetch === "function" && typeof window !== "undefined") {
    loadIconsCore();
  }

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TabletopVendors = api;
})(typeof window !== "undefined" ? window : globalThis);
