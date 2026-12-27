/* TabletopX Theme Registry — zero-build, offline, swappable per episode or globally. */
(function (root) {
  "use strict";

  const THEMES = {
    out_of_the_x_box: {
      id: "out_of_the_x_box",
      name: "Out of the X Box",
      description: "Matte obsidian (#080709), charcoal (#141418), glowing crimson (#E11D2E), crisp white (#FFFFFF), spider-silk silver (#D0D4DC).",
      table_base: "#080709",
      table_spotlight: "#1E222B",
      shadow_color: "#7A879E",
      surface_card: "#141418",
      surface_elevated: "#1C1C22",
      grid_line: "rgba(208, 212, 220, 0.085)",
      grid_sub: "rgba(208, 212, 220, 0.035)",
      paper_light: "#FFFFFF",
      paper_dark: "#141418",
      accent_crimson: "#E11D2E",
      accent_glow: "rgba(225, 29, 46, 0.36)",
      accent_amber: "#D0D4DC",
      accent_secondary: "#D0D4DC",
      accent_positive: "#22C55E",
      ink_dark: "#080709",
      ink_light: "#FFFFFF",
      ink_muted: "#D0D4DC",
      silver_ghost: "rgba(208, 212, 220, 0.065)",
      web_opacity: "0.14",
      vignette: "rgba(4, 3, 5, 0.68)",
      horizon_accent: "#E11D2E",
      horizon_bg: "#141418",
    },
    slate_newsroom: {
      id: "slate_newsroom",
      name: "Slate Newsroom",
      description: "Investigative slate-teal tabletop with warm newsprint paper and amber highlighters.",
      table_base: "#172C3A",
      table_spotlight: "#38586D",
      shadow_color: "#000000",
      surface_card: "#1A2A35",
      surface_elevated: "#233745",
      grid_line: "rgba(220, 234, 241, 0.12)",
      grid_sub: "rgba(255, 255, 255, 0.04)",
      paper_light: "#F1EEE5",
      paper_dark: "#17222A",
      accent_crimson: "#D82937",
      accent_glow: "rgba(216, 41, 55, 0.32)",
      accent_amber: "#D9A936",
      accent_secondary: "#D9A936",
      accent_positive: "#1A8A54",
      ink_dark: "#151A1C",
      ink_light: "#F4F1EA",
      ink_muted: "#BAC8D2",
      silver_ghost: "rgba(225, 236, 240, 0.05)",
      web_opacity: "0.0",
      vignette: "rgba(1, 7, 12, 0.45)",
      horizon_accent: "#D9A936",
      horizon_bg: "#17222A",
    },
    warm_archive: {
      id: "warm_archive",
      name: "Warm Archive",
      description: "Editorial history desk with espresso walnut base, parchment stock, and ochre accents.",
      table_base: "#1B1511",
      table_spotlight: "#3A2D24",
      shadow_color: "#000000",
      surface_card: "#231B16",
      surface_elevated: "#2F241D",
      grid_line: "rgba(242, 234, 216, 0.09)",
      grid_sub: "rgba(242, 234, 216, 0.03)",
      paper_light: "#F2EAD8",
      paper_dark: "#1E1713",
      accent_crimson: "#B82935",
      accent_glow: "rgba(184, 41, 53, 0.30)",
      accent_amber: "#D49B35",
      accent_secondary: "#D49B35",
      accent_positive: "#2E7D5B",
      ink_dark: "#1B1511",
      ink_light: "#F6EFE0",
      ink_muted: "#C9B9A3",
      silver_ghost: "rgba(242, 234, 216, 0.05)",
      web_opacity: "0.0",
      vignette: "rgba(10, 6, 4, 0.56)",
      horizon_accent: "#D49B35",
      horizon_bg: "#1E1713",
    },
  };

  const TOKEN_MAP = [
    ["table_base", "--table-base"],
    ["table_spotlight", "--table-spotlight"],
    ["shadow_color", "--shadow-color"],
    ["surface_card", "--surface-card"],
    ["surface_elevated", "--surface-elevated"],
    ["grid_line", "--grid-line"],
    ["grid_sub", "--grid-sub"],
    ["paper_light", "--paper-light"],
    ["paper_dark", "--paper-dark"],
    ["accent_crimson", "--crimson"],
    ["accent_glow", "--crimson-glow"],
    ["accent_amber", "--amber"],
    ["accent_secondary", "--accent-secondary"],
    ["accent_positive", "--emerald"],
    ["ink_dark", "--ink-dark"],
    ["ink_light", "--ink-light"],
    ["ink_muted", "--ink-muted"],
    ["silver_ghost", "--silver-ghost"],
    ["web_opacity", "--web-opacity"],
    ["vignette", "--table-vignette"],
    ["horizon_accent", "--horizon-accent"],
    ["horizon_bg", "--horizon-bg"],
  ];

  function resolveTheme(input) {
    if (!input) return Object.assign({}, THEMES.out_of_the_x_box);
    if (typeof input === "string") {
      return Object.assign({}, THEMES[input] || THEMES.out_of_the_x_box);
    }
    const baseName = input.id || input.preset || input.name;
    // Preserve backward compatibility for episodes specifying out_of_the_x_box_tabletop
    const base =
      baseName && THEMES[baseName]
        ? THEMES[baseName]
        : baseName === "out_of_the_x_box_tabletop"
        ? THEMES.slate_newsroom
        : THEMES.out_of_the_x_box;
    return Object.assign({}, base, input);
  }

  function applyTheme(targetEl, themeInput) {
    const resolved = resolveTheme(themeInput);
    const rootEl = targetEl || document.documentElement;
    for (const [key, cssVar] of TOKEN_MAP) {
      if (resolved[key] !== undefined && resolved[key] !== null) {
        rootEl.style.setProperty(cssVar, String(resolved[key]));
      }
    }
    rootEl.dataset.themeId = resolved.id || "out_of_the_x_box";
    const flood = typeof document !== "undefined" ? document.getElementById("shadowTintFlood") : null;
    if (flood && resolved.shadow_color) {
      flood.setAttribute("flood-color", String(resolved.shadow_color));
    }
    return resolved;
  }

  const api = {
    THEMES,
    DEFAULT_THEME_ID: "out_of_the_x_box",
    list: () => Object.values(THEMES),
    get: (id) => THEMES[id] || THEMES.out_of_the_x_box,
    resolveTheme,
    applyTheme,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TabletopThemes = api;
})(typeof window !== "undefined" ? window : globalThis);
