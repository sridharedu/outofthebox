/* TabletopX Self-Registering Animation Engine & Preset Registry (Zero-Build Vanilla JS).
 * Supports 50 core parametric engines + 500 curated omni-topic presets.
 * Drop a plugin file into engine/plugins/<id>.js and run engine/catalog.py — zero core edits required.
 */
(function (root) {
  "use strict";

  const CATEGORIES = [
    { id: "data_finance", label: "Finance, Money & Economics", short: "Finance" },
    { id: "digital_social", label: "Tech, AI, Browser & Social UI", short: "Tech & UI" },
    { id: "editorial_paper", label: "News, Legal, Quotes & Evidence", short: "Evidence" },
    { id: "time_spatial", label: "Maps, Timelines, Clocks & Geography", short: "Time & Maps" },
    { id: "systems_metaphors", label: "Systems, Comparisons & Mental Models", short: "Systems" },
    { id: "hooks_callouts", label: "Creator Hooks, Callouts & Transitions", short: "Hooks" },
    { id: "user_media", label: "User Media & Physical Props", short: "Media & Props" },
    { id: "science_history_objects", label: "Science, History & Objects", short: "Sci & History" },
    { id: "narrative_psychology", label: "Narrative & Psychology", short: "Psychology" },
  ];

  // Backward-compatible map for legacy category names on existing plugins
  const CATEGORY_MAP = {
    time_progression: "time_spatial",
    connectors_callouts: "hooks_callouts",
    stickers_props: "user_media",
    maps_spatial: "time_spatial",
    kinetic_fx: "hooks_callouts",
  };

  const MOODS = ["tension", "mystery", "analytical", "reveal", "calm"];
  const BEAT_PURPOSES = ["hook", "proof", "twist", "comparison", "timeline", "reveal", "transition"];

  const plugins = new Map();
  const aliases = new Map();
  const presets = new Map();

  function normCategory(cat) {
    if (!cat) return "editorial_paper";
    return CATEGORY_MAP[cat] || cat;
  }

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
        beatPurpose: ["proof"],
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
      plugin,
      {
        category: normCategory(plugin.category),
      }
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

  function registerPresets(presetList) {
    if (!Array.isArray(presetList)) return 0;
    let added = 0;
    for (const raw of presetList) {
      if (!raw || !raw.id || !raw.engine) continue;
      const entry = Object.assign(
        {
          variant: "default",
          name: raw.id,
          category: normCategory(raw.category),
          beatPurpose: ["proof"],
          moodAffinity: ["analytical"],
          tags: [],
          oneLineSummary: "",
          defaultEntry: "z_drop",
          defaultSfx: "paper_slap",
          defaultDuration: 4.8,
          defaultSize: [640, 300],
          sampleProps: {},
        },
        raw,
        {
          category: normCategory(raw.category),
        }
      );
      presets.set(entry.id, entry);
      added++;
    }
    return added;
  }

  function resolvePreset(typeOrPresetId) {
    if (!typeOrPresetId) return null;
    return presets.get(typeOrPresetId) || null;
  }

  function resolveId(typeOrAliasOrPreset) {
    if (!typeOrAliasOrPreset) return null;
    if (plugins.has(typeOrAliasOrPreset)) return typeOrAliasOrPreset;
    if (aliases.has(typeOrAliasOrPreset)) return aliases.get(typeOrAliasOrPreset);
    const p = presets.get(typeOrAliasOrPreset);
    if (p && plugins.has(p.engine)) return p.engine;
    return null;
  }

  function get(typeOrAliasOrPreset) {
    const id = resolveId(typeOrAliasOrPreset);
    return id ? plugins.get(id) : null;
  }

  function list() {
    return Array.from(plugins.values());
  }

  function listPresets() {
    return Array.from(presets.values());
  }

  function presetsForEngine(engineId) {
    const resolved = resolveId(engineId);
    if (!resolved) return [];
    return listPresets().filter((p) => p.engine === resolved);
  }

  function searchPresets(filters = {}) {
    const q = String(filters.query || "").trim().toLowerCase();
    const cat = filters.category && filters.category !== "all" ? normCategory(filters.category) : null;
    const mood = filters.mood && filters.mood !== "all" ? String(filters.mood).toLowerCase() : null;
    const beat = filters.beatPurpose && filters.beatPurpose !== "all" ? String(filters.beatPurpose).toLowerCase() : null;
    const engine = filters.engine && filters.engine !== "all" ? filters.engine : null;

    return listPresets().filter((p) => {
      if (cat && p.category !== cat) return false;
      if (mood && !(p.moodAffinity || []).some((m) => String(m).toLowerCase() === mood)) return false;
      if (beat && !(p.beatPurpose || []).some((b) => String(b).toLowerCase() === beat)) return false;
      if (engine && p.engine !== engine) return false;
      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        p.engine.toLowerCase().includes(q) ||
        p.variant.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        (p.oneLineSummary || "").toLowerCase().includes(q) ||
        (p.tags || []).some((t) => String(t).toLowerCase().includes(q))
      );
    });
  }

  function search(query, category) {
    const q = String(query || "").trim().toLowerCase();
    const cat = category && category !== "all" ? normCategory(category) : null;
    return list().filter((p) => {
      if (cat && p.category !== cat) return false;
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
      beatPurpose: p.beatPurpose,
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
    return Array.from(new Set([...plugins.keys(), ...aliases.keys(), ...presets.keys()])).sort();
  }

  const api = {
    CATEGORIES,
    MOODS,
    BEAT_PURPOSES,
    normCategory,
    register,
    registerPresets,
    resolvePreset,
    resolveId,
    get,
    has: (id) => Boolean(resolveId(id)),
    list,
    listPresets,
    presetsForEngine,
    searchPresets,
    search,
    exportCatalog,
    allValidTypes,
    count: () => plugins.size,
    presetCount: () => presets.size,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TabletopPlugins = api;
})(typeof window !== "undefined" ? window : globalThis);
