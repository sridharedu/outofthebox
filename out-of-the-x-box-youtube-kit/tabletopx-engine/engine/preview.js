/* TabletopX Zero-Build 2-Mode Previewer (50 Engines × 10 Presets = 500 Working Animations):
 * Mode 1: Animation Library Lab (category + mood + beatPurpose + search + variant picker).
 * Mode 2: Episode Stage (iframe renderer synced with Web Audio foley & local VO).
 */
(() => {
  "use strict";

  const P = window.TabletopPlugins;
  const T = window.TabletopThemes;
  const E = window.TabletopEngine;
  const A = window.TabletopAudio;

  const audioEngine = new A.TabletopAudioEngine();

  const FALLBACK_EPISODES = [
    {
      id: "ep02_reference_showcase",
      title: "ep02_reference_showcase — Reference Showcase",
      storyboard: "/episodes/ep02_reference_showcase/episode.json",
    },
    {
      id: "ep01_opening_preview",
      title: "ep01_opening_preview — Opening Preview",
      storyboard: "/episodes/ep01_opening_preview/storyboard.json",
    },
  ];

  const els = {
    tabs: Array.from(document.querySelectorAll(".tx-tab")),
    modeLab: document.querySelector("#mode-lab"),
    modeStage: document.querySelector("#mode-stage"),
    modeInventory: document.querySelector("#mode-inventory"),
    modeCreate: document.querySelector("#mode-create"),
    globalTheme: document.querySelector("#global-theme"),
    catalogCount: document.querySelector("#catalog-count"),

    search: document.querySelector("#plugin-search"),
    filterMood: document.querySelector("#filter-mood"),
    filterBeat: document.querySelector("#filter-beat"),
    filterStatus: document.querySelector("#filter-status"),
    viewStageBtn: document.querySelector("#view-stage-btn"),
    viewGridBtn: document.querySelector("#view-grid-btn"),
    labGridPanel: document.querySelector("#lab-grid-panel"),
    engineGrid: document.querySelector("#engine-grid"),
    gridMeta: document.querySelector("#grid-meta"),
    gridRefreshBtn: document.querySelector("#grid-refresh-btn"),
    categories: document.querySelector("#category-list"),
    pluginList: document.querySelector("#plugin-list"),
    variantStrip: document.querySelector("#variant-strip"),
    labStagePanel: document.querySelector("#lab-stage-panel"),
    labStageFrame: document.querySelector("#lab-stage-frame"),
    labStageScaler: document.querySelector("#lab-stage-scaler"),
    roadmapPanel: document.querySelector("#roadmap-panel"),
    roadmapMeta: document.querySelector("#roadmap-meta"),
    roadmapGrid: document.querySelector("#roadmap-grid"),

    labPlay: document.querySelector("#lab-play"),
    labRestart: document.querySelector("#lab-restart"),
    labSfx: document.querySelector("#lab-sfx"),
    labScrub: document.querySelector("#lab-scrub"),
    labTime: document.querySelector("#lab-time"),
    labLoop: document.querySelector("#lab-loop"),

    inspCat: document.querySelector("#insp-cat"),
    inspName: document.querySelector("#insp-name"),
    inspId: document.querySelector("#insp-id"),
    inspDesc: document.querySelector("#insp-desc"),
    inspInlineMeta: document.querySelector("#insp-inline-meta"),
    inspVariant: document.querySelector("#insp-variant"),
    inspAliases: document.querySelector("#insp-aliases"),
    inspSize: document.querySelector("#insp-size"),
    inspSfx: document.querySelector("#insp-sfx"),
    inspBeats: document.querySelector("#insp-beats"),
    inspMoods: document.querySelector("#insp-moods"),
    inspEntry: document.querySelector("#insp-entry"),
    inspEnterAt: document.querySelector("#insp-enter-at"),
    inspDuration: document.querySelector("#insp-duration"),
    inspRotate: document.querySelector("#insp-rotate"),
    inspTableTilt: document.querySelector("#insp-table-tilt"),
    inspBreeze: document.querySelector("#insp-breeze"),
    inspReset: document.querySelector("#insp-reset"),
    inspApply: document.querySelector("#insp-apply"),
    inspJson: document.querySelector("#insp-json"),
    inspError: document.querySelector("#insp-error"),
    inspCopy: document.querySelector("#insp-copy"),

    invSubtitle: document.querySelector("#inv-subtitle"),
    invRebuildBtn: document.querySelector("#inv-rebuild-btn"),
    invRefreshBtn: document.querySelector("#inv-refresh-btn"),
    invStatusBanner: document.querySelector("#inv-status-banner"),
    invStatsRow: document.querySelector("#inv-stats-row"),
    invVendors: document.querySelector("#inv-vendors"),
    invSfx: document.querySelector("#inv-sfx"),
    invThemes: document.querySelector("#inv-themes"),
    invFonts: document.querySelector("#inv-fonts"),
    invMatrix: document.querySelector("#inv-matrix"),
    invEpisodes: document.querySelector("#inv-episodes"),
    copyFetchVendors: document.querySelector("#copy-fetch-vendors"),

    newId: document.querySelector("#new-id"),
    newName: document.querySelector("#new-name"),
    newCategory: document.querySelector("#new-category"),
    newTemplate: document.querySelector("#new-template"),
    newEntry: document.querySelector("#new-entry"),
    newSfx: document.querySelector("#new-sfx"),
    sfxDatalist: document.querySelector("#sfx-datalist"),
    newWidth: document.querySelector("#new-width"),
    newHeight: document.querySelector("#new-height"),
    newDesc: document.querySelector("#new-desc"),
    newBendable: document.querySelector("#new-bendable"),
    newOwnShadow: document.querySelector("#new-own-shadow"),
    newOverlay: document.querySelector("#new-overlay"),
    newPropsRows: document.querySelector("#new-props-rows"),
    addPropRow: document.querySelector("#add-prop-row"),
    btnCreatePlugin: document.querySelector("#btn-create-plugin"),
    btnDownloadPlugin: document.querySelector("#btn-download-plugin"),
    btnCopyCode: document.querySelector("#btn-copy-code"),
    createStatus: document.querySelector("#create-status"),
    newCodePreview: document.querySelector("#new-code-preview"),

    epSelect: document.querySelector("#ep-select"),
    epReload: document.querySelector("#ep-reload"),
    epVoFile: document.querySelector("#ep-vo-file"),
    epVoName: document.querySelector("#ep-vo-name"),
    epDrift: document.querySelector("#ep-drift"),
    epMute: document.querySelector("#ep-mute"),
    epFoley: document.querySelector("#ep-foley"),
    epStats: document.querySelector("#ep-stats"),
    epIframe: document.querySelector("#ep-iframe"),
    epChapters: document.querySelector("#ep-chapters"),
    epPlay: document.querySelector("#ep-play"),
    epRestart: document.querySelector("#ep-restart"),
    epSpeed: document.querySelector("#ep-speed"),
    epScrub: document.querySelector("#ep-scrub"),
    epTime: document.querySelector("#ep-time"),
  };

  const state = {
    mode: "lab",
    themeId: T ? T.DEFAULT_THEME_ID : "out_of_the_x_box",
    category: "all",
    mood: "all",
    beatPurpose: "all",
    statusFilter: "all",
    labView: "stage",
    query: "",
    inventory: null,
    statusMap: new Map(),
    thumbSet: new Set(),
    newProps: [
      { key: "kicker", type: "string", default: "OUT OF THE X BOX" },
      { key: "headline", type: "string", default: "NEW EVIDENCE FOUND" },
      { key: "accent", type: "string", default: "#E11D2E" },
    ],
    selectedEngine: null,
    selectedPreset: null,
    labProps: {},
    labDuration: 5.0,
    labTime: 0.9,
    labPlaying: false,
    labLastTs: null,
    labRenderer: null,
    roadmap: [],

    episodes: FALLBACK_EPISODES.slice(),
    epLoaded: false,
    epDuration: 30,
    epTime: 0,
    epPlaying: false,
    epLastTs: null,
    epSpeed: 1,
  };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const categoryLabel = (id) => {
    const found = P.CATEGORIES.find((c) => c.id === id);
    return found ? found.label : id;
  };
  const niceVariant = (v) => String(v || "default").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  function getFilteredPresets() {
    const raw = P.searchPresets({
      category: state.category === "roadmap" ? "all" : state.category,
      mood: state.mood,
      beatPurpose: state.beatPurpose,
      query: state.query,
    });
    if (state.statusFilter === "all" || !state.statusMap.size) return raw;
    return raw.filter((p) => (state.statusMap.get(p.engine) || "UNTESTED") === state.statusFilter);
  }

  function badgeClass(status) {
    if (status === "APPROVED") return "ok";
    if (status === "TESTED_EP01") return "warn";
    if (status === "NEEDS_POLISH") return "bad";
    return "dim";
  }

  function setLabView(view) {
    state.labView = view;
    if (els.viewStageBtn) els.viewStageBtn.classList.toggle("active", view === "stage");
    if (els.viewGridBtn) els.viewGridBtn.classList.toggle("active", view === "grid");
    if (state.category === "roadmap") return;
    if (els.labStagePanel) els.labStagePanel.hidden = view !== "stage";
    if (els.labGridPanel) els.labGridPanel.hidden = view !== "grid";
    if (view === "grid") {
      state.labPlaying = false;
      if (els.labPlay) els.labPlay.textContent = "Play";
      renderEngineGrid(groupByEngine(getFilteredPresets()));
    } else {
      fitLabStage();
    }
  }

  function renderEngineGrid(grouped) {
    if (!els.engineGrid) return;
    els.engineGrid.replaceChildren();
    if (els.gridMeta) {
      els.gridMeta.textContent = `${grouped.size} engine(s) · ${state.thumbSet.size} cached thumbnail(s) — click any card to mount ONLY that one on the live 1080p stage.`;
    }
    for (const [engineId, variants] of grouped.entries()) {
      const engine = P.get(engineId);
      if (!engine) continue;
      const st = state.statusMap.get(engineId) || "UNTESTED";
      const card = document.createElement("button");
      card.type = "button";
      card.className = `tx-grid-card${state.selectedEngine && state.selectedEngine.id === engineId ? " active" : ""}`;
      const thumb = document.createElement("div");
      thumb.className = "tx-grid-thumb";
      if (state.thumbSet.has(engineId)) {
        const img = document.createElement("img");
        img.loading = "lazy";
        img.alt = engine.name;
        img.src = `plugins/.thumbs/${engineId}.png`;
        thumb.appendChild(img);
      } else {
        const ph = document.createElement("span");
        ph.className = "tx-grid-thumb-ph";
        ph.textContent = engine.category.replace(/_/g, " ");
        thumb.appendChild(ph);
      }
      const body = document.createElement("div");
      body.className = "tx-grid-body";
      const t = document.createElement("div");
      t.className = "tx-grid-title";
      t.textContent = engine.name;
      const idEl = document.createElement("div");
      idEl.className = "tx-grid-id";
      idEl.textContent = engineId;
      const foot = document.createElement("div");
      foot.className = "tx-grid-foot";
      const badge = document.createElement("span");
      badge.className = `tx-badge ${badgeClass(st)}`;
      badge.textContent = st;
      const cnt = document.createElement("span");
      cnt.className = "tx-mono tx-muted";
      cnt.style.fontSize = "10.5px";
      cnt.textContent = `${variants.length} preset${variants.length === 1 ? "" : "s"}`;
      foot.append(badge, cnt);
      body.append(t, idEl, foot);
      card.append(thumb, body);
      card.addEventListener("click", () => {
        selectPreset(variants[0], false);
        setLabView("stage");
        renderLibrary(false);
      });
      els.engineGrid.appendChild(card);
    }
  }

  function groupByEngine(presets) {
    const map = new Map();
    for (const p of presets) {
      if (!map.has(p.engine)) map.set(p.engine, []);
      map.get(p.engine).push(p);
    }
    return map;
  }

  function fitLabStage() {
    if (!els.labStageFrame || !els.labStageScaler) return;
    const rect = els.labStageFrame.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const scale = Math.min((rect.width - 24) / 1920, (rect.height - 24) / 1080);
    els.labStageScaler.style.transform = `translate(-50%, -50%) scale(${Math.max(0.1, scale).toFixed(4)})`;
  }

  function buildLabEpisode() {
    const engine = state.selectedEngine;
    if (!engine) return null;
    const preset = state.selectedPreset;
    const [dw, dh] = preset && Array.isArray(preset.defaultSize)
      ? preset.defaultSize
      : Array.isArray(engine.defaultSize) ? engine.defaultSize : [640, 320];
    const enterAt = clamp(Number(els.inspEnterAt.value) || 0.2, 0, 10);
    const dur = clamp(Number(els.inspDuration.value) || (preset?.defaultDuration || engine.defaultDuration || 5), 1.5, 15);
    const rot = Number(els.inspRotate.value) || 0;
    const tableTilt = els.inspTableTilt ? clamp(Number(els.inspTableTilt.value) || 0, 0, 16) : 10;
    const breeze = Boolean(els.inspBreeze && els.inspBreeze.checked);
    const entryStyle = els.inspEntry.value || (preset?.defaultEntry || engine.defaultEntry || "z_drop");
    const sfx = (preset && preset.defaultSfx) || engine.defaultSfx || "paper_slap";
    state.labDuration = dur;

    const item = {
      ...state.labProps,
      id: preset ? `lab_${preset.id}` : `lab_${engine.id}`,
      type: engine.id,
      variant: (preset && preset.variant) || state.labProps.variant || undefined,
      x: 1600,
      y: 900,
      width: Number(state.labProps.width) || dw,
      height: Number(state.labProps.height) || dh,
      rest_rotate: rot,
      enter_at: enterAt,
      enter: { style: entryStyle },
      sfx,
      breeze,
    };

    const isFullbleed = engine.id === "fullbleed_video_cutaway";
    const items = isFullbleed ? [] : [item];
    const cutaways = isFullbleed
      ? [
          {
            ...state.labProps,
            id: "lab_cutaway",
            start_at: enterAt,
            end_at: Math.max(enterAt + 2.5, dur - 0.3),
            transition: 0.35,
          },
        ]
      : [];

    return {
      meta: {
        title: `Lab: ${preset ? preset.name : engine.name}`,
        width: 1920,
        height: 1080,
        fps: 60,
        duration: dur,
        world_width: 3200,
        world_height: 1800,
        tableTilt,
        watermark: "OUT OF THE X BOX",
      },
      theme: state.themeId,
      camera: [{ at: 0, x: 1600, y: 900, zoom: 1.0, rotateZ: 0, tiltX: tableTilt }],
      underlays: [],
      items,
      cutaways,
      actions: [
        {
          type: "highlight",
          target_id: state.labProps.highlight_id || "hl_1",
          enter_at: enterAt + 0.9,
          duration: 0.45,
          color: "rgba(225,29,46,0.34)",
        },
      ],
      transfers: [],
    };
  }

  function mountLabRenderer(preserveTime = true) {
    const ep = buildLabEpisode();
    if (!ep) return;
    state.labRenderer = new E.TabletopRenderer(ep, location.href);
    state.labRenderer.enableDrift = false;
    els.labScrub.max = String(state.labDuration);
    if (!preserveTime) {
      state.labTime = Math.min(state.labDuration, (Number(els.inspEnterAt.value) || 0.2) + 1.1);
    } else {
      state.labTime = clamp(state.labTime, 0, state.labDuration);
    }
    showLabTime(state.labTime);
    fitLabStage();
  }

  function showLabTime(t) {
    state.labTime = clamp(t, 0, state.labDuration);
    if (state.labRenderer) state.labRenderer.renderAt(state.labTime);
    els.labScrub.value = String(state.labTime);
    els.labTime.textContent = `${state.labTime.toFixed(2)} s`;
  }

  function renderCategories() {
    const allPresets = P.listPresets();
    els.categories.replaceChildren();
    const entries = [
      { id: "all", short: `All (${allPresets.length})` },
      ...P.CATEGORIES.map((c) => {
        const n = allPresets.filter((p) => p.category === c.id).length;
        return { id: c.id, short: `${c.short} (${n})` };
      }),
      { id: "roadmap", short: `More Ideas (${state.roadmap.length || "68"})`, isRoadmap: true },
    ];
    for (const entry of entries) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `tx-cat-btn${entry.isRoadmap ? " roadmap-btn" : ""}${state.category === entry.id ? " active" : ""}`;
      btn.textContent = entry.short;
      btn.addEventListener("click", () => {
        state.category = entry.id;
        renderCategories();
        if (entry.id === "roadmap") {
          els.labStagePanel.hidden = true;
          if (els.labGridPanel) els.labGridPanel.hidden = true;
          els.roadmapPanel.hidden = false;
          renderRoadmap();
        } else {
          els.roadmapPanel.hidden = true;
          setLabView(state.labView);
          renderLibrary(true);
        }
      });
      els.categories.appendChild(btn);
    }
  }

  function renderVariantStrip(variants) {
    els.variantStrip.replaceChildren();
    for (const preset of variants) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `tx-variant-btn${state.selectedPreset && state.selectedPreset.id === preset.id ? " active" : ""}`;
      btn.textContent = niceVariant(preset.variant);
      btn.title = preset.oneLineSummary || preset.name;
      btn.addEventListener("click", () => selectPreset(preset));
      els.variantStrip.appendChild(btn);
    }
  }

  function renderLibrary(autoSelectFirst = false) {
    const filtered = getFilteredPresets();
    const grouped = groupByEngine(filtered);
    els.catalogCount.textContent = `${grouped.size} engines · ${filtered.length} matching`;
    els.pluginList.replaceChildren();

    if (!grouped.size) {
      const empty = document.createElement("div");
      empty.className = "tx-muted tx-mono";
      empty.style.padding = "14px";
      empty.textContent = "No animations match these filters.";
      els.pluginList.appendChild(empty);
      els.variantStrip.replaceChildren();
      return;
    }

    if (autoSelectFirst && (!state.selectedPreset || !filtered.some((p) => p.id === state.selectedPreset.id))) {
      selectPreset(filtered[0], false);
    }

    for (const [engineId, variants] of grouped.entries()) {
      const engine = P.get(engineId);
      if (!engine) continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `tx-plugin-item${state.selectedEngine && state.selectedEngine.id === engine.id ? " active" : ""}`;
      const name = document.createElement("span");
      name.className = "tx-plugin-name";
      name.textContent = engine.name;
      const meta = document.createElement("span");
      meta.className = "tx-plugin-meta";
      meta.textContent = `${engine.id} · ${variants.length} preset${variants.length === 1 ? "" : "s"}`;
      btn.append(name, meta);
      btn.addEventListener("click", () => {
        if (state.category === "roadmap") {
          state.category = "all";
          els.labStagePanel.hidden = false;
          els.roadmapPanel.hidden = true;
          renderCategories();
        }
        selectPreset(variants[0]);
      });
      els.pluginList.appendChild(btn);
    }

    if (state.selectedEngine) {
      const curVariants = grouped.get(state.selectedEngine.id) || P.presetsForEngine(state.selectedEngine.id);
      renderVariantStrip(curVariants);
    }
    if (state.labView === "grid" && state.category !== "roadmap") {
      renderEngineGrid(grouped);
    }
  }

  function selectPreset(preset, rerenderList = true) {
    if (!preset) return;
    const engine = P.get(preset.engine);
    if (!engine) return;
    state.selectedEngine = engine;
    state.selectedPreset = preset;
    state.labProps = JSON.parse(JSON.stringify(preset.sampleProps || engine.sampleProps || {}));

    els.inspCat.textContent = categoryLabel(preset.category);
    els.inspName.textContent = preset.name;
    els.inspId.textContent = preset.id;
    els.inspDesc.textContent = preset.oneLineSummary || engine.description || "";
    if (els.inspInlineMeta) {
      els.inspInlineMeta.textContent = `${engine.id} · ${preset.defaultEntry} · ${preset.defaultSfx}`;
    }
    els.inspVariant.textContent = niceVariant(preset.variant);
    els.inspAliases.textContent = (engine.aliases || []).length ? engine.aliases.join(", ") : "—";
    els.inspSize.textContent = Array.isArray(preset.defaultSize) ? `${preset.defaultSize[0]} × ${preset.defaultSize[1]}` : "—";
    els.inspSfx.textContent = preset.defaultSfx || engine.defaultSfx || "paper_slap";
    els.inspBeats.textContent = (preset.beatPurpose || []).join(" · ") || "—";
    els.inspMoods.textContent = (preset.moodAffinity || []).join(" · ") || "—";

    els.inspEntry.value = preset.defaultEntry || engine.defaultEntry || "z_drop";
    els.inspDuration.value = String(preset.defaultDuration || engine.defaultDuration || 5.0);
    els.inspEnterAt.value = "0.2";
    els.inspRotate.value = "0";
    els.inspJson.value = JSON.stringify(state.labProps, null, 2);
    els.inspError.hidden = true;

    if (rerenderList) renderLibrary(false);
    mountLabRenderer(false);
  }

  function applyInspectorJson() {
    try {
      const parsed = JSON.parse(els.inspJson.value || "{}");
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Props JSON must be an object.");
      }
      state.labProps = parsed;
      els.inspError.hidden = true;
      mountLabRenderer(true);
    } catch (err) {
      els.inspError.textContent = String(err.message || err);
      els.inspError.hidden = false;
    }
  }

  function renderRoadmap() {
    const q = state.query.trim().toLowerCase();
    const list = state.roadmap.filter((r) => {
      if (!q) return true;
      return (
        String(r.id || "").toLowerCase().includes(q) ||
        String(r.name || "").toLowerCase().includes(q) ||
        String(r.description || "").toLowerCase().includes(q) ||
        (r.tags || []).some((t) => String(t).toLowerCase().includes(q))
      );
    });
    els.roadmapMeta.textContent = `${list.length} additional concept ideas beyond the 50 shipped engines and 500 live presets.`;
    els.roadmapGrid.replaceChildren();
    for (const r of list) {
      const card = document.createElement("article");
      card.className = "tx-roadmap-card";
      const cat = document.createElement("div");
      cat.className = "tx-kicker";
      cat.textContent = r.category || "concept";
      const h = document.createElement("h3");
      h.textContent = r.name || r.id;
      const id = document.createElement("div");
      id.className = "tx-mono tx-muted";
      id.textContent = r.id;
      const p = document.createElement("p");
      p.textContent = r.description || "";
      card.append(cat, h, id, p);
      els.roadmapGrid.appendChild(card);
    }
  }

  async function loadRoadmap() {
    try {
      const res = await fetch("plugins/TOP_100_ROADMAP.json", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      state.roadmap = Array.isArray(data.roadmap) ? data.roadmap : [];
      renderCategories();
    } catch {
      // Ignore offline fetch issue
    }
  }

  // ---- Mode switching ----
  function switchMode(mode) {
    state.mode = mode;
    for (const btn of els.tabs) {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    }
    els.modeLab.classList.toggle("active", mode === "lab");
    els.modeStage.classList.toggle("active", mode === "stage");
    if (els.modeInventory) els.modeInventory.classList.toggle("active", mode === "inventory");
    if (els.modeCreate) els.modeCreate.classList.toggle("active", mode === "create");
    if (mode === "lab") {
      state.epPlaying = false;
      els.epPlay.textContent = "Play";
      audioEngine.syncPlayback(state.epTime, false);
      fitLabStage();
    } else if (mode === "stage") {
      state.labPlaying = false;
      els.labPlay.textContent = "Play";
      if (!state.epLoaded) loadSelectedEpisode();
    } else if (mode === "inventory") {
      state.labPlaying = false;
      state.epPlaying = false;
      fetchInventory();
    } else if (mode === "create") {
      state.labPlaying = false;
      state.epPlaying = false;
      renderPropsBuilder();
      updateCodePreview();
    }
  }

  // ---- Episode Stage ----
  async function fetchEpisodeList() {
    try {
      const res = await fetch("/api/episodes", { cache: "no-store" });
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list) && list.length) state.episodes = list;
      }
    } catch {
      // Fallback list
    }
    els.epSelect.replaceChildren();
    for (const ep of state.episodes) {
      const opt = document.createElement("option");
      opt.value = ep.storyboard;
      opt.textContent = ep.title || ep.id;
      els.epSelect.appendChild(opt);
    }
  }

  async function loadSelectedEpisode() {
    const storyboardUrl = els.epSelect.value || FALLBACK_EPISODES[0].storyboard;
    state.epPlaying = false;
    state.epLastTs = null;
    els.epPlay.textContent = "Play";
    state.epLoaded = true;
    els.epStats.textContent = "Loading...";
    els.epChapters.hidden = true;
    els.epChapters.replaceChildren();

    els.epIframe.src = `renderer.html?storyboard=${encodeURIComponent(storyboardUrl)}&embedded=1`;

    try {
      const res = await fetch(storyboardUrl, { cache: "no-store" });
      if (res.ok) {
        const raw = await res.json();
        const norm = window.TabletopMotion.normalizeEpisode(raw);
        state.epDuration = Number(norm.meta?.duration || 30);
        els.epScrub.max = String(state.epDuration);
        audioEngine.setEvents(buildAudioEvents(norm));
        if (Array.isArray(raw.chapters) && raw.chapters.length) {
          els.epChapters.hidden = false;
          for (const ch of raw.chapters) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "tx-chapter-btn";
            const start = Number(ch.start_at || 0);
            btn.textContent = `${ch.title || ch.id} (${start.toFixed(1)}s)`;
            btn.addEventListener("click", () => {
              state.epTime = start;
              audioEngine.resetSeek(start);
              sendStageSeek(start);
              updateEpTimeLabel();
            });
            els.epChapters.appendChild(btn);
          }
        }
      }
    } catch {
      // Renderer iframe shows load errors
    }
  }

  function buildAudioEvents(norm) {
    const events = [];
    for (const item of norm.items || []) {
      const pDef = P.resolvePreset(item.type);
      const plug = P.get(item.type);
      const sfx = item.sfx || (pDef && pDef.defaultSfx) || (plug && plug.defaultSfx) || "paper_slap";
      const at = window.TabletopMotion.landTime(item);
      if (sfx) events.push({ name: sfx, at, gain: 0.9 });
    }
    for (const ch of norm.chapters || []) {
      if (ch.stinger) events.push({ name: ch.stinger, at: Number(ch.start_at || 0), gain: 0.75 });
    }
    return events;
  }

  function sendStageMessage(msg) {
    if (els.epIframe && els.epIframe.contentWindow) {
      els.epIframe.contentWindow.postMessage(msg, "*");
    }
  }

  function sendStageSeek(t) {
    sendStageMessage({ type: "tabletopx:seek", time: t });
    els.epScrub.value = String(t);
  }

  function updateEpTimeLabel() {
    els.epTime.textContent = `${state.epTime.toFixed(2)} / ${state.epDuration.toFixed(2)} s`;
  }

  window.addEventListener("message", (ev) => {
    const msg = ev.data || {};
    if (!msg || typeof msg.type !== "string") return;
    if (msg.type === "tabletopx:ready") {
      if (Number.isFinite(Number(msg.duration))) {
        state.epDuration = Number(msg.duration);
        els.epScrub.max = String(state.epDuration);
      }
      sendStageMessage({ type: "tabletopx:setDrift", enabled: els.epDrift.checked });
      sendStageMessage({ type: "tabletopx:setTheme", theme: state.themeId });
      if (msg.stats) {
        els.epStats.textContent = `Mounted ${msg.stats.mountedItems}/${msg.stats.totalItems}`;
      }
      updateEpTimeLabel();
    } else if (msg.type === "tabletopx:stats" && msg.stats) {
      els.epStats.textContent = `Mounted ${msg.stats.mountedItems}/${msg.stats.totalItems}`;
    } else if (msg.type === "tabletopx:error") {
      els.epStats.textContent = `Error: ${msg.message || "load failed"}`;
    }
  });

  // ---- Animation loop ----
  function tick(ts) {
    if (state.labPlaying && state.mode === "lab") {
      if (state.labLastTs === null) state.labLastTs = ts;
      const dt = (ts - state.labLastTs) / 1000;
      state.labLastTs = ts;
      let next = state.labTime + dt;
      if (next >= state.labDuration) {
        if (els.labLoop.checked) next = 0;
        else {
          next = state.labDuration;
          state.labPlaying = false;
          els.labPlay.textContent = "Play";
        }
      }
      showLabTime(next);
    }

    if (state.epPlaying && state.mode === "stage") {
      if (state.epLastTs === null) state.epLastTs = ts;
      const dt = ((ts - state.epLastTs) / 1000) * state.epSpeed;
      state.epLastTs = ts;
      let next = state.epTime + dt;
      if (next >= state.epDuration) {
        next = state.epDuration;
        state.epPlaying = false;
        els.epPlay.textContent = "Play";
      }
      state.epTime = next;
      sendStageSeek(state.epTime);
      audioEngine.syncPlayback(state.epTime, state.epPlaying, state.epSpeed);
      updateEpTimeLabel();
    }

    requestAnimationFrame(tick);
  }

  // ---- Event wiring ----
  for (const btn of els.tabs) {
    btn.addEventListener("click", () => switchMode(btn.dataset.mode));
  }

  els.globalTheme.addEventListener("change", () => {
    state.themeId = els.globalTheme.value;
    if (state.labRenderer) {
      state.labRenderer.applyTheme(state.themeId);
      state.labRenderer.renderAt(state.labTime);
    }
    sendStageMessage({ type: "tabletopx:setTheme", theme: state.themeId });
  });

  els.search.addEventListener("input", () => {
    state.query = els.search.value;
    if (state.category === "roadmap") renderRoadmap();
    else renderLibrary(true);
  });
  els.filterMood.addEventListener("change", () => {
    state.mood = els.filterMood.value;
    renderLibrary(true);
  });
  els.filterBeat.addEventListener("change", () => {
    state.beatPurpose = els.filterBeat.value;
    renderLibrary(true);
  });

  els.labPlay.addEventListener("click", () => {
    state.labPlaying = !state.labPlaying;
    state.labLastTs = null;
    if (state.labPlaying && state.labTime >= state.labDuration - 0.05) showLabTime(0);
    els.labPlay.textContent = state.labPlaying ? "Pause" : "Play";
    if (state.labPlaying && state.selectedPreset) {
      audioEngine.loadAll().then(() => audioEngine.playCue(state.selectedPreset.defaultSfx || "paper_slap", 0.55));
    }
  });
  els.labRestart.addEventListener("click", () => {
    showLabTime(0);
    state.labPlaying = true;
    state.labLastTs = null;
    els.labPlay.textContent = "Pause";
  });
  els.labSfx.addEventListener("click", () => {
    const cue = (state.selectedPreset && state.selectedPreset.defaultSfx) || (state.selectedEngine && state.selectedEngine.defaultSfx) || "paper_slap";
    audioEngine.loadAll().then(() => audioEngine.playCue(cue, 0.85));
  });
  els.labScrub.addEventListener("input", () => {
    state.labPlaying = false;
    els.labPlay.textContent = "Play";
    showLabTime(Number(els.labScrub.value));
  });

  for (const ctrl of [els.inspEntry, els.inspEnterAt, els.inspDuration, els.inspRotate, els.inspTableTilt, els.inspBreeze]) {
    if (ctrl) ctrl.addEventListener("change", () => mountLabRenderer(false));
  }
  if (els.filterStatus) {
    els.filterStatus.addEventListener("change", () => {
      state.statusFilter = els.filterStatus.value;
      renderLibrary(true);
    });
  }
  if (els.viewStageBtn) els.viewStageBtn.addEventListener("click", () => setLabView("stage"));
  if (els.viewGridBtn) els.viewGridBtn.addEventListener("click", () => setLabView("grid"));
  if (els.gridRefreshBtn) els.gridRefreshBtn.addEventListener("click", () => fetchInventory(true));
  els.inspApply.addEventListener("click", applyInspectorJson);
  els.inspReset.addEventListener("click", () => {
    if (!state.selectedPreset) return;
    state.labProps = JSON.parse(JSON.stringify(state.selectedPreset.sampleProps || {}));
    els.inspJson.value = JSON.stringify(state.labProps, null, 2);
    els.inspError.hidden = true;
    mountLabRenderer(false);
  });

  let jsonTimer = null;
  els.inspJson.addEventListener("input", () => {
    clearTimeout(jsonTimer);
    jsonTimer = setTimeout(() => {
      try {
        const parsed = JSON.parse(els.inspJson.value || "{}");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          state.labProps = parsed;
          els.inspError.hidden = true;
          mountLabRenderer(true);
        }
      } catch {
        // Wait for valid JSON or Apply click
      }
    }, 320);
  });

  els.inspCopy.addEventListener("click", async () => {
    const ep = buildLabEpisode();
    if (!ep) return;
    const snippet = ep.items.length ? ep.items[0] : ep.cutaways[0];
    const text = JSON.stringify(snippet, null, 2);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    const prev = els.inspCopy.textContent;
    els.inspCopy.textContent = "Copied Item JSON";
    setTimeout(() => {
      els.inspCopy.textContent = prev;
    }, 1300);
  });

  els.epSelect.addEventListener("change", () => loadSelectedEpisode());
  els.epReload.addEventListener("click", () => loadSelectedEpisode());
  els.epVoFile.addEventListener("change", () => {
    const file = els.epVoFile.files && els.epVoFile.files[0];
    const name = audioEngine.loadVoiceoverFile(file || null);
    els.epVoName.textContent = name || "No VO loaded";
  });
  els.epDrift.addEventListener("change", () => {
    sendStageMessage({ type: "tabletopx:setDrift", enabled: els.epDrift.checked });
  });
  els.epMute.addEventListener("change", () => audioEngine.setMuted(els.epMute.checked));
  els.epFoley.addEventListener("input", () => audioEngine.setFoleyLevel(Number(els.epFoley.value)));
  els.epSpeed.addEventListener("change", () => {
    state.epSpeed = Number(els.epSpeed.value) || 1;
  });

  els.epPlay.addEventListener("click", async () => {
    state.epPlaying = !state.epPlaying;
    state.epLastTs = null;
    els.epPlay.textContent = state.epPlaying ? "Pause" : "Play";
    if (state.epPlaying) {
      await audioEngine.loadAll();
      if (state.epTime >= state.epDuration - 0.05) {
        state.epTime = 0;
        audioEngine.resetSeek(0);
      }
      audioEngine.resetSeek(state.epTime);
    } else {
      audioEngine.syncPlayback(state.epTime, false);
    }
  });
  els.epRestart.addEventListener("click", async () => {
    state.epTime = 0;
    audioEngine.resetSeek(0);
    sendStageSeek(0);
    updateEpTimeLabel();
    await audioEngine.loadAll();
    state.epPlaying = true;
    state.epLastTs = null;
    els.epPlay.textContent = "Pause";
  });
  els.epScrub.addEventListener("input", () => {
    state.epPlaying = false;
    els.epPlay.textContent = "Play";
    state.epTime = Number(els.epScrub.value);
    audioEngine.syncPlayback(state.epTime, false);
    audioEngine.resetSeek(state.epTime);
    sendStageSeek(state.epTime);
    updateEpTimeLabel();
  });

  window.addEventListener("resize", fitLabStage);

  // ---- Mode 3: Libraries & Assets Inventory ----
  function copyText(text, btn, doneLabel) {
    const restore = () => {
      if (!btn) return;
      const old = btn.textContent;
      btn.textContent = doneLabel;
      setTimeout(() => { btn.textContent = old; }, 1300);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(restore).catch(() => restore());
    } else {
      restore();
    }
  }

  function showBanner(el, msg, kind) {
    if (!el) return;
    el.hidden = false;
    el.textContent = msg;
    el.className = `tx-status-banner ${kind || ""}`;
  }

  async function fetchInventory(forceToast = false) {
    try {
      const res = await fetch("/api/inventory", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.inventory = data;
      state.statusMap.clear();
      const mat = data.approvalMatrix || {};
      for (const p of mat.plugins || []) state.statusMap.set(p.id, p.status);
      state.thumbSet = new Set(data.thumbs || []);
      renderInventory(data);
      if (state.labView === "grid") renderEngineGrid(groupByEngine(getFilteredPresets()));
      if (forceToast) showBanner(els.invStatusBanner, `Inventory refreshed — ${data.engineCount} engines, ${data.presetCount} presets, ${state.thumbSet.size} thumbs.`, "ok");
    } catch {
      if (els.invSubtitle) {
        els.invSubtitle.textContent = "Run `python engine/cli.py studio` for live vendor/SFX/matrix API & 1-click plugin scaffolding.";
      }
    }
  }

  function renderInventory(d) {
    if (!els.invStatsRow) return;
    const mat = d.approvalMatrix || {};
    const vOk = (d.vendors || []).filter((v) => v.installed).length;
    if (els.invSubtitle) {
      els.invSubtitle.textContent = `Offline localhost inventory · ${d.engineCount} engines · ${d.presetCount} presets · ${(d.thumbs || []).length} cached grid thumbnails`;
    }
    els.invStatsRow.replaceChildren();
    const tiles = [
      [P.list().length, "Loaded Engines"],
      [P.listPresets().length, "Live Presets"],
      [`${vOk}/${(d.vendors || []).length}`, "Vendor Bundles"],
      [(d.sfx || []).length, "SFX WAV Cues"],
      [(d.themes || []).length, "Themes"],
      [(d.fonts || []).length, "Font Families"],
    ];
    for (const [val, lbl] of tiles) {
      const t = document.createElement("div");
      t.className = "tx-stat-tile";
      const v = document.createElement("div");
      v.className = "tx-stat-val";
      v.textContent = String(val);
      const l = document.createElement("div");
      l.className = "tx-stat-lbl";
      l.textContent = lbl;
      t.append(v, l);
      els.invStatsRow.appendChild(t);
    }

    // Vendors
    els.invVendors.replaceChildren();
    for (const ven of d.vendors || []) {
      const row = document.createElement("div");
      row.className = "tx-inv-row";
      const main = document.createElement("div");
      main.className = "tx-inv-row-main";
      const st = document.createElement("strong");
      st.textContent = ven.label;
      const sub = document.createElement("span");
      sub.className = "tx-mono tx-muted";
      sub.textContent = `${ven.file} · ${ven.purpose}`;
      main.append(st, sub);
      const b = document.createElement("span");
      b.className = `tx-badge ${ven.installed ? "ok" : "dim"}`;
      b.textContent = ven.installed ? `${ven.sizeKB} KB` : "NOT HYDRATED";
      row.append(main, b);
      els.invVendors.appendChild(row);
    }

    // SFX audition list + datalist for scaffolder
    els.invSfx.replaceChildren();
    if (els.sfxDatalist) els.sfxDatalist.replaceChildren();
    for (const s of d.sfx || []) {
      const row = document.createElement("div");
      row.className = "tx-inv-row";
      const main = document.createElement("div");
      main.className = "tx-inv-row-main";
      const st = document.createElement("strong");
      st.className = "tx-mono";
      st.textContent = s.id;
      const sub = document.createElement("span");
      sub.className = "tx-mono tx-muted";
      sub.textContent = `${s.sizeKB} KB`;
      main.append(st, sub);
      const play = document.createElement("button");
      play.type = "button";
      play.className = "tx-mini-btn";
      play.textContent = "Play";
      play.addEventListener("click", () => {
        const a = new Audio(s.file);
        a.volume = 0.75;
        a.play().catch(() => {});
      });
      row.append(main, play);
      els.invSfx.appendChild(row);
      if (els.sfxDatalist) {
        const opt = document.createElement("option");
        opt.value = s.id;
        els.sfxDatalist.appendChild(opt);
      }
    }

    // Themes
    els.invThemes.replaceChildren();
    for (const th of d.themes || []) {
      const row = document.createElement("div");
      row.className = "tx-inv-row";
      const main = document.createElement("div");
      main.className = "tx-inv-row-main";
      const st = document.createElement("strong");
      st.textContent = th.name;
      const sub = document.createElement("span");
      sub.className = "tx-mono tx-muted";
      sub.textContent = th.id;
      main.append(st, sub);
      const sw = document.createElement("div");
      sw.className = "tx-swatches";
      for (const c of th.swatches || []) {
        const box = document.createElement("span");
        box.className = "tx-swatch";
        box.style.background = c;
        box.title = c;
        sw.appendChild(box);
      }
      row.append(main, sw);
      els.invThemes.appendChild(row);
    }

    // Fonts & textures
    els.invFonts.replaceChildren();
    for (const f of d.fonts || []) {
      const row = document.createElement("div");
      row.className = "tx-inv-row";
      const st = document.createElement("strong");
      st.textContent = f.family.replace(/_/g, " ");
      const b = document.createElement("span");
      b.className = "tx-badge ok";
      b.textContent = `${f.files} woff2`;
      row.append(st, b);
      els.invFonts.appendChild(row);
    }
    for (const tx of d.textures || []) {
      const row = document.createElement("div");
      row.className = "tx-inv-row";
      const st = document.createElement("span");
      st.className = "tx-mono";
      st.textContent = `texture: ${tx.file}`;
      const b = document.createElement("span");
      b.className = "tx-badge";
      b.textContent = `${tx.sizeKB} KB`;
      row.append(st, b);
      els.invFonts.appendChild(row);
    }

    // Approval matrix groups
    els.invMatrix.replaceChildren();
    for (const [key, title] of [
      ["entrances", `Entrances (${(mat.entrances || []).length})`],
      ["camera", `Camera & Exits (${(mat.camera || []).length})`],
      ["subsystems", `Kinetic Subsystems (${(mat.subsystems || []).length})`],
      ["plugins", `Plugins (${(mat.plugins || []).length})`],
    ]) {
      const col = document.createElement("div");
      col.className = "tx-matrix-col";
      const h = document.createElement("h4");
      h.textContent = title;
      const chips = document.createElement("div");
      chips.className = "tx-matrix-chips";
      for (const item of mat[key] || []) {
        const chip = document.createElement("span");
        chip.className = `tx-badge ${badgeClass(item.status)}`;
        chip.title = item.notes || item.status;
        chip.textContent = item.id;
        chips.appendChild(chip);
      }
      col.append(h, chips);
      els.invMatrix.appendChild(col);
    }

    // Episodes
    els.invEpisodes.replaceChildren();
    for (const ep of d.episodes || []) {
      const tile = document.createElement("div");
      tile.className = "tx-ep-tile";
      const st = document.createElement("strong");
      st.textContent = ep.id;
      const meta = document.createElement("div");
      meta.className = "tx-mono tx-muted";
      meta.textContent = `JSON: ${ep.storyboards} · 4K: ${ep.media4k} · Cutouts: ${ep.cutouts} · MP4: ${ep.renders}`;
      tile.append(st, meta);
      els.invEpisodes.appendChild(tile);
    }
  }

  // ---- Mode 4: Create Animation Scaffolder ----
  function renderPropsBuilder() {
    if (!els.newPropsRows) return;
    els.newPropsRows.replaceChildren();
    state.newProps.forEach((row, idx) => {
      const wrap = document.createElement("div");
      wrap.className = "tx-prop-row";
      const kIn = document.createElement("input");
      kIn.type = "text";
      kIn.className = "tx-input tx-mono";
      kIn.placeholder = "prop_key";
      kIn.value = row.key;
      kIn.addEventListener("input", () => { row.key = kIn.value; updateCodePreview(); });
      const tSel = document.createElement("select");
      tSel.className = "tx-select tx-select-sm";
      for (const optVal of ["string", "number", "boolean"]) {
        const o = document.createElement("option");
        o.value = optVal;
        o.textContent = optVal;
        if (row.type === optVal) o.selected = true;
        tSel.appendChild(o);
      }
      tSel.addEventListener("change", () => { row.type = tSel.value; updateCodePreview(); });
      const dIn = document.createElement("input");
      dIn.type = "text";
      dIn.className = "tx-input tx-mono";
      dIn.placeholder = "default";
      dIn.value = String(row.default);
      dIn.addEventListener("input", () => { row.default = dIn.value; updateCodePreview(); });
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "tx-mini-btn";
      rm.textContent = "×";
      rm.addEventListener("click", () => {
        state.newProps.splice(idx, 1);
        renderPropsBuilder();
        updateCodePreview();
      });
      wrap.append(kIn, tSel, dIn, rm);
      els.newPropsRows.appendChild(wrap);
    });
  }

  function collectScaffoldPayload() {
    return {
      id: (els.newId?.value || "").trim(),
      name: (els.newName?.value || "").trim() || "Custom Animation",
      category: els.newCategory?.value || "editorial_paper",
      template: els.newTemplate?.value || "paper_card",
      defaultEntry: els.newEntry?.value || "z_drop",
      defaultSfx: (els.newSfx?.value || "").trim() || "paper_slap",
      width: Number(els.newWidth?.value) || 620,
      height: Number(els.newHeight?.value) || 300,
      description: (els.newDesc?.value || "").trim(),
      bendable: Boolean(els.newBendable?.checked),
      hasOwnShadow: Boolean(els.newOwnShadow?.checked),
      isOverlay: Boolean(els.newOverlay?.checked),
      props: state.newProps.filter((r) => r.key.trim()),
    };
  }

  function updateCodePreview() {
    if (!els.newCodePreview) return;
    const p = collectScaffoldPayload();
    const schema = {};
    const sample = {};
    for (const r of p.props) {
      const k = r.key.replace(/[^a-zA-Z0-9_]/g, "");
      if (!k) continue;
      let dv = r.default;
      if (r.type === "number") dv = Number(dv) || 0;
      else if (r.type === "boolean") dv = String(dv).toLowerCase() === "true";
      schema[k] = { type: r.type, default: dv };
      sample[k] = dv;
    }
    const tplLabel = {
      paper_card: "// Editorial paper card template (CSS theme tokens)",
      svg_stroke: "// Deterministic SVG stroke-dashoffset draw-on template",
      data_metric: "// Animated tabular numeric metric + fill bar template",
      blank: "// Minimal deterministic blank plugin template",
    }[p.template] || "";
    els.newCodePreview.textContent =
`/* Plugin: ${p.id || "my_custom_card"} (created via TabletopX Studio v2) */
(function () {
  "use strict";
  const U = window.TabletopUtils;

  window.TabletopPlugins.register({
    id: ${JSON.stringify(p.id || "my_custom_card")},
    name: ${JSON.stringify(p.name)},
    category: ${JSON.stringify(p.category)},
    defaultEntry: ${JSON.stringify(p.defaultEntry)},
    defaultSfx: ${JSON.stringify(p.defaultSfx)},
    defaultSize: [${p.width}, ${p.height}],
    bendable: ${p.bendable},
    hasOwnShadow: ${p.hasOwnShadow},
    isOverlay: ${p.isOverlay},
    description: ${JSON.stringify(p.description)},
    propsSchema: ${JSON.stringify(schema, null, 2).replace(/\n/g, "\n    ")},
    sampleProps: ${JSON.stringify(sample, null, 2).replace(/\n/g, "\n    ")},
    mount(ctx) {
      ${tplLabel}
      // Returns mandatory { node, ... } contract for TabletopX
      return { node: U.el("div", { className: "paper-card paper-dark" }) };
    },
    update(ctx, t, state) {
      // Pure function of virtual time t (no Date.now / Math.random)
    }
  });
})();`;
  }

  if (els.invRefreshBtn) els.invRefreshBtn.addEventListener("click", () => fetchInventory(true));
  if (els.copyFetchVendors) {
    els.copyFetchVendors.addEventListener("click", () => copyText("python engine/cli.py fetch-vendors", els.copyFetchVendors, "Copied!"));
  }
  if (els.invRebuildBtn) {
    els.invRebuildBtn.addEventListener("click", async () => {
      try {
        const res = await fetch("/api/build-catalog", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
        const d = await res.json();
        showBanner(els.invStatusBanner, d.ok ? `Catalog rebuilt successfully.\n${d.log || ""}` : `Failed: ${d.log || d.error}`, d.ok ? "ok" : "err");
        fetchInventory(false);
      } catch (err) {
        showBanner(els.invStatusBanner, `Server unavailable — run \`python engine/cli.py studio\`. (${err.message})`, "err");
      }
    });
  }
  if (els.addPropRow) {
    els.addPropRow.addEventListener("click", () => {
      state.newProps.push({ key: "new_prop", type: "string", default: "value" });
      renderPropsBuilder();
      updateCodePreview();
    });
  }
  for (const el of [els.newId, els.newName, els.newCategory, els.newTemplate, els.newEntry, els.newSfx, els.newWidth, els.newHeight, els.newDesc, els.newBendable, els.newOwnShadow, els.newOverlay]) {
    if (el) el.addEventListener(el.type === "checkbox" || el.tagName === "SELECT" ? "change" : "input", updateCodePreview);
  }
  if (els.btnCopyCode) {
    els.btnCopyCode.addEventListener("click", () => copyText(els.newCodePreview?.textContent || "", els.btnCopyCode, "Copied JS!"));
  }
  if (els.btnDownloadPlugin) {
    els.btnDownloadPlugin.addEventListener("click", () => {
      const id = (els.newId?.value || "my_custom_card").trim();
      const blob = new Blob([els.newCodePreview?.textContent || ""], { type: "application/javascript" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${id}.js`;
      a.click();
      URL.revokeObjectURL(a.href);
    });
  }
  if (els.btnCreatePlugin) {
    els.btnCreatePlugin.addEventListener("click", async () => {
      const payload = collectScaffoldPayload();
      try {
        const res = await fetch("/api/scaffold-plugin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const d = await res.json();
        if (!d.ok) {
          showBanner(els.createStatus, `Error: ${d.error || d.log || "Failed to scaffold plugin."}`, "err");
          return;
        }
        showBanner(els.createStatus, `Created ${d.path} & rebuilt catalog (${d.engineCount} engines · ${d.presetCount} presets). Reload page to preview it live!`, "ok");
      } catch {
        showBanner(els.createStatus, "Start server via `python engine/cli.py studio` to write directly to disk, or click Download .js.", "err");
      }
    });
  }

  // ---- Pre-Flight Check & Render MP4 Runner ----
  const pfBtn = document.querySelector("#ep-preflight-btn");
  const pfMode = document.querySelector("#ep-render-mode");
  const pfRenderBtn = document.querySelector("#ep-render-btn");
  const pfCancelBtn = document.querySelector("#ep-cancel-btn");
  const pfBadge = document.querySelector("#ep-job-badge");
  const pfDrawer = document.querySelector("#ep-qa-drawer");
  const pfResults = document.querySelector("#ep-preflight-results");
  const pfLog = document.querySelector("#ep-render-log");
  const pfQaPreview = document.querySelector("#ep-qa-preview");
  const pfQaMeta = document.querySelector("#ep-qa-meta");
  const pfQaImg = document.querySelector("#ep-qa-img");
  let pfPollTimer = null;

  function currentStoryboardPath() {
    const sel = document.querySelector("#ep-select");
    return sel ? sel.value : "";
  }

  function renderPreflightResults(data) {
    if (!pfResults || !pfDrawer) return;
    pfDrawer.hidden = false;
    pfResults.innerHTML = "";
    for (const c of data.checks || []) {
      const row = document.createElement("div");
      row.className = "tx-pf-row";
      const badge = document.createElement("span");
      badge.className = `tx-pf-badge ${c.status}`;
      badge.textContent = c.status;
      const txt = document.createElement("span");
      txt.textContent = `${c.name}: ${c.detail}`;
      row.append(badge, txt);
      pfResults.appendChild(row);
    }
    if (pfBadge) pfBadge.textContent = `Pre-Flight: ${(data.overall || "done").toUpperCase()}`;
  }

  async function pollJobStatus() {
    try {
      const res = await fetch("/api/job-status", { cache: "no-store" });
      const st = await res.json();
      if (pfDrawer) pfDrawer.hidden = false;
      if (pfLog) {
        pfLog.hidden = !(st.logTail && st.logTail.length);
        pfLog.textContent = (st.logTail || []).join("\n");
        pfLog.scrollTop = pfLog.scrollHeight;
      }
      if (st.running) {
        if (pfBadge) pfBadge.textContent = `Rendering ${st.mode}… ${st.elapsedSec}s`;
        if (pfCancelBtn) pfCancelBtn.hidden = false;
        if (pfRenderBtn) pfRenderBtn.disabled = true;
      } else {
        if (pfPollTimer) { clearInterval(pfPollTimer); pfPollTimer = null; }
        if (pfCancelBtn) pfCancelBtn.hidden = true;
        if (pfRenderBtn) pfRenderBtn.disabled = false;
        if (st.exitCode === 0) {
          if (pfBadge) pfBadge.textContent = `Done (${st.mode}) · ${st.elapsedSec}s`;
          if (pfQaPreview && pfQaMeta && pfQaImg && st.qaSheetUrl) {
            pfQaMeta.textContent = `${st.outPath || ""}  |  ${st.ffprobe || ""}`;
            pfQaImg.src = st.qaSheetUrl;
            pfQaPreview.hidden = false;
          }
        } else if (st.error) {
          if (pfBadge) pfBadge.textContent = `Stopped: ${st.error}`;
        }
      }
    } catch {}
  }

  if (pfBtn) {
    pfBtn.addEventListener("click", async () => {
      const sb = currentStoryboardPath();
      if (!sb) return;
      if (pfBadge) pfBadge.textContent = "Running checks…";
      try {
        const res = await fetch("/api/preflight", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ storyboard: sb }),
        });
        const data = await res.json();
        renderPreflightResults(data);
      } catch {
        if (pfBadge) pfBadge.textContent = "Pre-flight failed (server offline?)";
      }
    });
  }

  if (pfRenderBtn) {
    pfRenderBtn.addEventListener("click", async () => {
      const sb = currentStoryboardPath();
      if (!sb) return;
      const mode = pfMode ? pfMode.value : "draft_720p30";
      if (pfQaPreview) pfQaPreview.hidden = true;
      try {
        const res = await fetch("/api/render", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ storyboard: sb, mode }),
        });
        const data = await res.json();
        if (!data.ok) {
          if (pfBadge) pfBadge.textContent = data.error || "Render rejected";
          return;
        }
        if (pfBadge) pfBadge.textContent = `Started ${mode}…`;
        if (pfPollTimer) clearInterval(pfPollTimer);
        pfPollTimer = setInterval(pollJobStatus, 2000);
        pollJobStatus();
      } catch {
        if (pfBadge) pfBadge.textContent = "Render failed (server offline?)";
      }
    });
  }

  if (pfCancelBtn) {
    pfCancelBtn.addEventListener("click", async () => {
      try { await fetch("/api/job-cancel", { method: "POST" }); } catch {}
    });
  }

  if (pfCancelBtn) {
    pfCancelBtn.addEventListener("click", async () => {
      try { await fetch("/api/job-cancel", { method: "POST" }); } catch {}
    });
  }

  // ---- Fullscreen & User-Friendly Keyboard Shortcuts ----
  const epFrameWrap = document.querySelector("#ep-frame-wrap");
  const epFullscreenBtn = document.querySelector("#ep-fullscreen");
  const toggleEpFullscreen = () => {
    if (!epFrameWrap) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      epFrameWrap.requestFullscreen?.();
    }
  };
  if (epFullscreenBtn) epFullscreenBtn.addEventListener("click", toggleEpFullscreen);
  document.addEventListener("fullscreenchange", () => {
    if (epFullscreenBtn) {
      epFullscreenBtn.textContent = document.fullscreenElement ? "Exit Fullscreen" : "Fullscreen";
    }
  });
  document.addEventListener("keydown", (ev) => {
    const tag = (ev.target && ev.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (ev.key === "f" || ev.key === "F") {
      if (els.modeStage && els.modeStage.classList.contains("active")) {
        ev.preventDefault();
        toggleEpFullscreen();
      }
    } else if (ev.key === " ") {
      if (els.modeStage && els.modeStage.classList.contains("active")) {
        const playBtn = document.querySelector("#ep-play");
        if (playBtn) { ev.preventDefault(); playBtn.click(); }
      }
    }
  });

  // ---- Boot ----
  renderCategories();
  const initialPreset = P.resolvePreset("torn_paper_headline_hidden_x") || P.listPresets()[0];
  if (initialPreset) selectPreset(initialPreset, false);
  renderLibrary(false);
  fetchEpisodeList();
  fetchInventory(false);
  loadRoadmap();
  requestAnimationFrame(tick);
})();
