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
    globalTheme: document.querySelector("#global-theme"),
    catalogCount: document.querySelector("#catalog-count"),

    search: document.querySelector("#plugin-search"),
    filterMood: document.querySelector("#filter-mood"),
    filterBeat: document.querySelector("#filter-beat"),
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
    inspReset: document.querySelector("#insp-reset"),
    inspApply: document.querySelector("#insp-apply"),
    inspJson: document.querySelector("#insp-json"),
    inspError: document.querySelector("#insp-error"),
    inspCopy: document.querySelector("#insp-copy"),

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
    query: "",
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
    return P.searchPresets({
      category: state.category === "roadmap" ? "all" : state.category,
      mood: state.mood,
      beatPurpose: state.beatPurpose,
      query: state.query,
    });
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
    els.labStageScaler.style.transform = `scale(${Math.max(0.1, scale).toFixed(4)})`;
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
        watermark: "OUT OF THE X BOX",
      },
      theme: state.themeId,
      camera: [{ at: 0, x: 1600, y: 900, zoom: 1.0, rotateZ: 0 }],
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
          els.roadmapPanel.hidden = false;
          renderRoadmap();
        } else {
          els.labStagePanel.hidden = false;
          els.roadmapPanel.hidden = true;
          renderLibrary(true);
          fitLabStage();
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
    if (mode === "lab") {
      state.epPlaying = false;
      els.epPlay.textContent = "Play";
      audioEngine.syncPlayback(state.epTime, false);
      fitLabStage();
    } else {
      state.labPlaying = false;
      els.labPlay.textContent = "Play";
      if (!state.epLoaded) loadSelectedEpisode();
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

  for (const ctrl of [els.inspEntry, els.inspEnterAt, els.inspDuration, els.inspRotate]) {
    ctrl.addEventListener("change", () => mountLabRenderer(false));
  }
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

  // ---- Boot ----
  renderCategories();
  const initialPreset = P.resolvePreset("torn_paper_headline_hidden_x") || P.listPresets()[0];
  if (initialPreset) selectPreset(initialPreset, false);
  renderLibrary(false);
  fetchEpisodeList();
  loadRoadmap();
  requestAnimationFrame(tick);
})();
