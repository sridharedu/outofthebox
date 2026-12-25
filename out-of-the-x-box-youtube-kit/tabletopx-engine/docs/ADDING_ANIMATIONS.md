# Adding Animations to TabletopX (Zero-Build Plugin Contract)

Every animation in TabletopX is an isolated, self-registering Vanilla JS plugin in `engine/plugins/<id>.js`. You never need to edit `renderer.js`, `preview.js`, `validate.py`, or `render.py`.

## 1. Create `engine/plugins/<id>.js`
```js
(function () {
  "use strict";
  const U = window.TabletopUtils;

  window.TabletopPlugins.register({
    id: "my_custom_card",
    name: "My Custom Card",
    category: "editorial_paper", // editorial_paper | time_progression | data_finance | digital_social | connectors_callouts | systems_metaphors | user_media | stickers_props
    tags: ["custom", "card", "example"],
    moodAffinity: ["analytical", "reveal"],
    defaultDuration: 4.5,
    defaultEntry: "z_drop",      // z_drop | slide_in | tape_down | stamp | unroll | throw | slam | place | slide | coin | pop
    defaultSfx: "paper_slap",    // Any cue name from engine/sfx/*.wav
    defaultSize: [600, 280],
    description: "Short plain-English summary shown in the Library Lab.",
    bendable: false,             // true enables 10-strip paper flex during flight
    hasOwnShadow: false,         // true disables cloned drop-shadow shape
    aliases: [],                 // optional backward-compatible type aliases
    propsSchema: {
      headline: { type: "string", label: "Headline" },
      accent: { type: "string", label: "Accent Color" }
    },
    sampleProps: {
      headline: "NEW EVIDENCE FOUND",
      accent: "#E11D2E"
    },
    mount(ctx) {
      // ctx = { item, width, height, baseUrl, theme }
      const el = document.createElement("div");
      el.className = "paper-card paper-dark";
      const h = document.createElement("h3");
      h.textContent = ctx.item.headline || "HEADLINE";
      el.appendChild(h);
      return { node: el, headlineEl: h };
    },
    update(ctx, t, state) {
      // Pure function of virtual time t (seconds) — NO Date.now(), NO Math.random(), NO timers!
      const p = U.clamp((t - Number(ctx.item.enter_at || 0)) / 1.2, 0, 1);
      state.headlineEl.style.opacity = String(0.35 + 0.65 * U.outCubic(p));
    }
  });
})();
```

## 2. Rebuild the Plugin Manifest & Catalog
```powershell
python engine/cli.py build-catalog
```
This regenerates:
- `engine/plugins/manifest.js` (synchronous loader used by `renderer.html` and `preview.html`)
- `engine/plugins/catalog.json` (schema consumed by `validate.py`, `render.py`, and Antigravity)

## 3. Rules for Deterministic 1080p60 Rendering
- **Pure time only:** `update(ctx, t, state)` must produce the exact same visual for a given `t` regardless of scrub direction.
- **Seeded randomness:** Always use `TabletopUtils.rand(seed)` — never `Math.random()`.
- **Offline assets:** Resolve local media paths via `new URL(src, ctx.baseUrl).href`.
- **Safe HTML:** Use `textContent` / `TabletopUtils.appendRichText` — avoid raw unescaped `innerHTML` for episode text.
- **Theme tokens:** Use CSS variables (`--table-base`, `--surface-card`, `--crimson`, `--ink-light`, `--ink-muted`) so plugins adapt automatically across `out_of_the_x_box`, `slate_newsroom`, and `warm_archive`.
- **Video clips:** Use `muted = true`, `playsInline = true`, `preload = "auto"` so `renderer.js`'s async `<video>` `seeked` barrier captures frame-accurately.
