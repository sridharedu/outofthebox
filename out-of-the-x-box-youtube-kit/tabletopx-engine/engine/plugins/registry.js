/* TabletopX Self-Registering Animation Plugin Registry (Zero-Build Vanilla JS).
 * Drop a single plugin file into engine/plugins/<id>.js and run catalog.py
 * (or add it to manifest.js) — zero core engine edits required.
 */
(function (root) {
  "use strict";

  const CATEGORIES = [
    { id: "editorial_paper", label: "Editorial & Paper", short: "Editorial" },
    { id: "time_progression", label: "Time & Progression", short: "Time" },
    { id: "data_finance", label: "Data & Finance", short: "Data" },
    { id: "digital_social", label: "Digital & Social UI", short: "Digital" },
    { id: "connectors_callouts", label: "Connectors & Callouts", short: "Callouts" },
    { id: "systems_metaphors", label: "Systems & Metaphors", short: "Systems" },
    { id: "user_media", label: "Media & B-Roll", short: "Media" },
    { id: "stickers_props", label: "Stickers & Props", short: "Stickers" },
  ];

  const plugins = new Map();
  const aliases = new Map();

  function register(plugin) {
    if (!plugin || typeof plugin.id !== "string" || !plugin.id.trim()) {
      throw new Error("TabletopPlugin must define a non-empty string id.");
    }
    const normalized = Object.assign(
      {
        name: plugin.id,
        category: "editorial_paper",
        tags: [],
        moodAffinity: ["analytical"],
        defaultDuration: 4.5,
        defaultEntry: "z_drop",
        defaultSfx: "paper_slap",
        defaultSize: [580, 260],
        description: "",
        bendable: false,
        hasOwnShadow: false,
        isOverlay: false,
        aliases: [],
        propsSchema: {},
        sampleProps: {},
        mount: null,
        update: null,
      },
      plugin
    );
    plugins.set(normalized.id, normalized);
    if (Array.isArray(normalized.aliases)) {
      for (const alias of normalized.aliases) {
        if (typeof alias === "string" && alias.trim()) {
          aliases.set(alias.trim(), normalized.id);
        }
      }
    }
    return normalized;
  }

  function resolveId(typeOrAlias) {
    if (!typeOrAlias) return null;
    if (plugins.has(typeOrAlias)) return typeOrAlias;
    return aliases.get(typeOrAlias) || null;
  }

  function get(typeOrAlias) {
    const id = resolveId(typeOrAlias);
    return id ? plugins.get(id) : null;
  }

  function list() {
    return Array.from(plugins.values());
  }

  function search(query, category) {
    const q = String(query || "").trim().toLowerCase();
    return list().filter((p) => {
      if (category && category !== "all" && p.category !== category) return false;
      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.tags || []).some((t) => String(t).toLowerCase().includes(q)) ||
        (p.aliases || []).some((a) => String(a).toLowerCase().includes(q))
      );
    });
  }

  function exportCatalog() {
    return list().map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      tags: p.tags,
      moodAffinity: p.moodAffinity,
      defaultDuration: p.defaultDuration,
      defaultEntry: p.defaultEntry,
      defaultSfx: p.defaultSfx,
      defaultSize: p.defaultSize,
      description: p.description,
      bendable: Boolean(p.bendable),
      hasOwnShadow: Boolean(p.hasOwnShadow),
      aliases: p.aliases || [],
      propsSchema: p.propsSchema || {},
      sampleProps: p.sampleProps || {},
    }));
  }

  function allValidTypes() {
    return Array.from(new Set([...plugins.keys(), ...aliases.keys()])).sort();
  }

  const api = {
    CATEGORIES,
    register,
    resolveId,
    get,
    has: (id) => Boolean(resolveId(id)),
    list,
    search,
    exportCatalog,
    allValidTypes,
    count: () => plugins.size,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TabletopPlugins = api;
})(typeof window !== "undefined" ? window : globalThis);
