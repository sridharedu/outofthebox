/* TabletopX Studio controller
 * Connects live pure-time renderer iframe, Web Audio foley + voiceover engine,
 * modular chapter manager, beat property inspector, asset browser, and 10-min export planner.
 */
(() => {
  "use strict";

  const audio = new window.TabletopAudio.TabletopAudioEngine();
  const M = window.TabletopMotion;

  const state = {
    episodes: [],
    currentPath: "/episodes/ep02_reference_showcase/episode.json",
    raw: null,
    compiled: null,
    audioEvents: [],
    segments: [],
    duration: 36,
    fps: 60,
    playhead: 0,
    playing: false,
    speed: 1,
    lastRafTs: null,
    selectedChapterId: null,
    selectedItemId: null,
    dirtyChapters: new Set(),
    driftEnabled: true,
    safeFrame: false,
    assets: null,
    unsaved: false,
  };

  const $ = (sel) => document.querySelector(sel);
  const stageViewport = $("#viewport");
  const frameWrap = $("#stage-frame-wrap");
  const scrubber = $("#studio-scrubber");
  const timeEl = $("#readout-time");
  const durEl = $("#readout-duration");
  const frameEl = $("#readout-frame");
  const playBtn = $("#btn-play");
  const cullEl = $("#cull-readout");
  const toastEl = $("#toast");
  let renderer = null;

  function fmtTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = Math.floor(s / 60);
    const r = s - m * 60;
    return `${String(m).padStart(2, "0")}:${r.toFixed(2).padStart(5, "0")}`;
  }

  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2600);
  }

  const stageShell = $("#stage-shell");
  const stageStatus = $("#stage-status");

  function setStageStatus(text, isError = false) {
    if (!stageStatus) return;
    if (!text) {
      stageStatus.classList.add("hidden");
      stageStatus.classList.remove("error");
      return;
    }
    stageStatus.textContent = text;
    stageStatus.classList.remove("hidden");
    stageStatus.classList.toggle("error", isError);
  }

  function updateStatsReadout() {
    if (!renderer || !renderer.stats) return;
    const st = renderer.stats;
    cullEl.textContent = `Active ${st.mountedItems} · Culled ${st.culledItems} · Bend Pools ${st.activeBendPools}`;
  }

  function scaleStage() {
    if (!stageShell || !frameWrap || !stageViewport) return;
    const shellRect = stageShell.getBoundingClientRect();
    const availW = Math.max(320, shellRect.width - 40);
    const availH = Math.max(180, shellRect.height - 32);
    const scale = Math.max(0.15, Math.min(availW / 1920, availH / 1080));
    frameWrap.style.width = `${Math.floor(1920 * scale)}px`;
    frameWrap.style.height = `${Math.floor(1080 * scale)}px`;
    stageViewport.style.transform = `scale(${scale.toFixed(5)})`;
  }

  function mountStage(rawEpisode, epPath, targetTime) {
    if (!window.TabletopEngine || !window.TabletopEngine.TabletopRenderer) {
      throw new Error("TabletopX renderer module failed to load.");
    }
    const baseUrl = new URL(epPath, location.href);
    renderer = new window.TabletopEngine.TabletopRenderer(rawEpisode, baseUrl);
    renderer.enableDrift = state.driftEnabled;
    renderer.renderAt(Math.max(0, Math.min(state.duration, targetTime)));
    updateStatsReadout();
    setStageStatus("");
  }

  function setPlayhead(t, fromScrub = false) {
    const clamped = Math.max(0, Math.min(state.duration, t));
    state.playhead = clamped;
    scrubber.value = String(clamped);
    timeEl.textContent = fmtTime(clamped);
    frameEl.textContent = `f${String(Math.round(clamped * state.fps)).padStart(4, "0")}`;
    if (renderer) {
      renderer.renderAt(clamped);
      updateStatsReadout();
    }
    if (fromScrub) {
      audio.resetSeek(clamped);
    } else {
      audio.syncPlayback(clamped, state.playing, state.speed);
    }
    highlightActiveChapter();
  }

  function highlightActiveChapter() {
    if (!state.compiled) return;
    const cur = state.compiled.chapters.find((c) => state.playhead >= c.start && state.playhead < c.end) || state.compiled.chapters[state.compiled.chapters.length - 1];
    document.querySelectorAll(".chapter-block").forEach((el) => {
      el.classList.toggle("active", Boolean(cur && el.dataset.chapterId === cur.id));
    });
  }

  function tick(ts) {
    if (!state.playing) return;
    if (state.lastRafTs === null) state.lastRafTs = ts;
    const dt = Math.min(0.1, (ts - state.lastRafTs) / 1000) * state.speed;
    state.lastRafTs = ts;
    let next = state.playhead + dt;
    if (next >= state.duration) {
      next = 0;
      audio.resetSeek(0);
    }
    setPlayhead(next, false);
    requestAnimationFrame(tick);
  }

  function setPlaying(playing) {
    state.playing = playing;
    playBtn.textContent = playing ? "Pause" : "Play";
    if (playing) {
      audio.loadAll("/engine/sfx/");
      audio.resetSeek(state.playhead);
      state.lastRafTs = null;
      requestAnimationFrame(tick);
    } else {
      audio.syncPlayback(state.playhead, false, state.speed);
    }
  }

  async function loadEpisodeList() {
    const res = await fetch("/api/episodes");
    const data = await res.json();
    state.episodes = data.episodes || [];
    const sel = $("#select-episode");
    sel.innerHTML = "";
    for (const ep of state.episodes) {
      const opt = document.createElement("option");
      opt.value = ep.path;
      opt.textContent = `${ep.title} (${Math.round(ep.duration)}s)`;
      if (ep.path === state.currentPath) opt.selected = true;
      sel.appendChild(opt);
    }
  }

  async function loadEpisode(epPath, preserveTime = false) {
    setPlaying(false);
    const res = await fetch(`/api/episode?path=${encodeURIComponent(epPath)}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: "Failed to load episode" }));
      toast(err.error || "Failed to load episode");
      return;
    }
    const payload = await res.json();
    state.currentPath = payload.path;
    state.raw = payload.raw;
    state.compiled = payload.compiled;
    state.audioEvents = payload.audioEvents || [];
    state.segments = payload.segments || [];
    state.duration = Number(state.compiled.meta.duration || 10);
    state.fps = Number(state.compiled.meta.fps || 60);
    state.unsaved = false;
    state.dirtyChapters.clear();

    scrubber.max = String(state.duration);
    durEl.textContent = fmtTime(state.duration);
    $("#episode-meta-line").textContent = `${state.compiled.chapters.length} chapters · ${state.duration.toFixed(1)}s · ${state.compiled.items.length} items · ${state.fps} fps`;
    $("#save-status").textContent = "";

    audio.setEvents(state.audioEvents);
    const heroTime = state.currentPath.includes("ep02") ? 3.8 : Math.min(1.6, state.duration * 0.2);
    const initialTime = preserveTime ? Math.min(state.playhead, state.duration) : heroTime;
    state.playhead = initialTime;

    if (!state.selectedChapterId || !state.compiled.chapters.some((c) => c.id === state.selectedChapterId)) {
      state.selectedChapterId = state.compiled.chapters[0]?.id || null;
    }
    state.selectedItemId = null;

    scaleStage();
    mountStage(state.raw, state.currentPath, initialTime);

    renderChapterStrip();
    renderBeatList();
    renderBeatEditor();
    renderChaptersView();
    renderExportView();
    setPlayhead(initialTime, true);
  }

  function renderChapterStrip() {
    const strip = $("#chapter-strip");
    strip.innerHTML = "";
    for (const ch of state.compiled?.chapters || []) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chapter-block";
      btn.dataset.chapterId = ch.id;
      btn.style.flexGrow = String(Math.max(1, ch.duration));
      btn.innerHTML = `<span class="chapter-block-title">${escapeHtml(ch.title)}</span><span class="chapter-block-time">${fmtTime(ch.start)}–${fmtTime(ch.end)}</span>`;
      btn.addEventListener("click", () => {
        state.selectedChapterId = ch.id;
        state.selectedItemId = null;
        renderBeatList();
        renderBeatEditor();
        setPlayhead(ch.start + 0.05, true);
      });
      strip.appendChild(btn);
    }
    highlightActiveChapter();
  }

  function getActiveRawChapter() {
    if (!state.raw) return null;
    if (Array.isArray(state.raw.chapters)) {
      return state.raw.chapters.find((c) => c.id === state.selectedChapterId) || state.raw.chapters[0];
    }
    return state.raw;
  }

  function renderBeatList() {
    const list = $("#beat-list");
    list.innerHTML = "";
    const ch = getActiveRawChapter();
    const items = ch?.items || [];
    if (!items.length) {
      list.innerHTML = `<div class="empty-note">No beats in this chapter yet.</div>`;
      return;
    }
    for (const it of items) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `beat-row ${state.selectedItemId === it.id ? "active" : ""}`;
      const label = it.headline || it.value || it.title || it.label || it.preset || it.id;
      btn.innerHTML = `<span class="beat-name">${escapeHtml(label)}</span><span class="beat-type">${escapeHtml(it.type)}</span>`;
      btn.addEventListener("click", () => {
        state.selectedItemId = it.id;
        renderBeatList();
        renderBeatEditor();
        const chMeta = state.compiled?.chapters.find((c) => c.id === state.selectedChapterId);
        const targetTime = (chMeta?.start || 0) + Number(it.enter_at || 0) + 0.55;
        setPlayhead(targetTime, true);
      });
      list.appendChild(btn);
    }
  }

  function pushLiveUpdate() {
    state.unsaved = true;
    state.compiled = M.normalizeEpisode(state.raw);
    state.duration = Number(state.compiled.meta.duration || 10);
    scrubber.max = String(state.duration);
    durEl.textContent = fmtTime(state.duration);
    if (state.selectedChapterId) state.dirtyChapters.add(state.selectedChapterId);
    $("#save-status").textContent = "Unsaved edits — click Save Changes to persist";
    try {
      mountStage(state.raw, state.currentPath, state.playhead);
    } catch (err) {
      setStageStatus(`Render error: ${err.message || err}`, true);
    }
    renderChapterStrip();
  }

  function renderBeatEditor() {
    const body = $("#beat-editor-body");
    const ch = getActiveRawChapter();
    const item = ch?.items?.find((i) => i.id === state.selectedItemId);
    if (!item) {
      body.className = "empty-note";
      body.textContent = "Select a beat above to inspect and edit its timing, copy, or visual style.";
      return;
    }
    body.className = "editor-fields";
    body.innerHTML = "";

    const addInput = (label, key, type = "text", options = null) => {
      const wrap = document.createElement("label");
      wrap.className = "field-label";
      wrap.textContent = label;
      let input;
      if (options) {
        input = document.createElement("select");
        input.className = "field-input";
        for (const optVal of options) {
          const opt = document.createElement("option");
          opt.value = optVal;
          opt.textContent = optVal;
          if (String(item[key] || "") === optVal) opt.selected = true;
          input.appendChild(opt);
        }
      } else {
        input = document.createElement("input");
        input.type = type;
        input.className = "field-input";
        input.value = item[key] !== undefined ? String(item[key]) : "";
        if (type === "number") input.step = "0.1";
      }
      input.addEventListener("input", () => {
        item[key] = type === "number" ? Number(input.value) : input.value;
        pushLiveUpdate();
      });
      wrap.appendChild(input);
      body.appendChild(wrap);
    };

    if ("headline" in item || item.type === "torn_paper") addInput("Headline", "headline");
    if ("label" in item || item.type === "price_tag" || item.type === "switch" || item.type === "wallet_slot") addInput("Label", "label");
    if ("value" in item || item.type === "price_tag") addInput("Value", "value");
    if ("title" in item || item.type === "candlestick_chart" || item.type === "terminal_card") addInput("Title", "title");
    if ("month" in item || item.type === "calendar") {
      addInput("Month", "month");
      addInput("Day", "day");
      addInput("Flip To Day", "to_day");
      addInput("Flip At (s)", "flip_at", "number");
    }
    if (item.type === "switch") addInput("Toggle At (s)", "toggle_at", "number");
    if ("variant" in item || ["torn_paper", "price_tag", "counter"].includes(item.type)) {
      addInput("Variant", "variant", "text", ["light", "crimson", "amber", "dark", "green"]);
    }

    const rowTiming = document.createElement("div");
    rowTiming.className = "editor-row-2";
    const mkNum = (lbl, val, cb) => {
      const w = document.createElement("label");
      w.className = "field-label";
      w.textContent = lbl;
      const inp = document.createElement("input");
      inp.type = "number";
      inp.step = "0.1";
      inp.className = "field-input";
      inp.value = val !== undefined ? String(val) : "";
      inp.addEventListener("input", () => {
        cb(inp.value === "" ? undefined : Number(inp.value));
        pushLiveUpdate();
      });
      w.appendChild(inp);
      return w;
    };
    rowTiming.append(
      mkNum("Enter (s)", item.enter_at ?? 0, (v) => (item.enter_at = v ?? 0)),
      mkNum("Exit (s)", item.exit_at, (v) => { if (v === undefined) delete item.exit_at; else item.exit_at = v; })
    );
    body.appendChild(rowTiming);

    const rowPos = document.createElement("div");
    rowPos.className = "editor-row-2";
    rowPos.append(
      mkNum("X", item.x ?? 0, (v) => (item.x = v ?? 0)),
      mkNum("Y", item.y ?? 0, (v) => (item.y = v ?? 0))
    );
    body.appendChild(rowPos);

    const enterStyleLabel = document.createElement("label");
    enterStyleLabel.className = "field-label";
    enterStyleLabel.textContent = "Entrance Motion";
    const styleSel = document.createElement("select");
    styleSel.className = "field-input";
    for (const s of ["throw", "slam", "place", "slide", "coin", "pop"]) {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = s;
      if ((item.enter?.style || "throw") === s) opt.selected = true;
      styleSel.appendChild(opt);
    }
    styleSel.addEventListener("change", () => {
      item.enter = Object.assign({}, item.enter || {}, { style: styleSel.value });
      pushLiveUpdate();
    });
    enterStyleLabel.appendChild(styleSel);
    body.appendChild(enterStyleLabel);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-ghost";
    delBtn.textContent = "Remove Beat";
    delBtn.addEventListener("click", () => {
      const idx = ch.items.findIndex((i) => i.id === item.id);
      if (idx >= 0) {
        ch.items.splice(idx, 1);
        state.selectedItemId = null;
        pushLiveUpdate();
        renderBeatList();
        renderBeatEditor();
        toast("Beat removed from draft");
      }
    });
    body.appendChild(delBtn);
  }

  async function saveEpisode() {
    if (!state.raw) return;
    const res = await fetch(`/api/episode?path=${encodeURIComponent(state.currentPath)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state.raw),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Save failed");
      return;
    }
    state.compiled = data.compiled;
    state.audioEvents = data.audioEvents || [];
    state.segments = data.segments || [];
    state.unsaved = false;
    state.dirtyChapters.clear();
    audio.setEvents(state.audioEvents);
    $("#save-status").textContent = "Saved to episode JSON";
    renderChaptersView();
    renderExportView();
    toast("Episode saved cleanly");
  }

  function renderChaptersView() {
    if (!state.compiled) return;
    const chapters = state.compiled.chapters || [];
    const totalDur = state.compiled.meta.duration || 0;
    const projectedSegs = Math.ceil(600 / 20);
    $("#chapters-summary").innerHTML = `
      <div class="metric-item"><span class="metric-label">Current Chapters</span><span class="metric-value">${chapters.length}</span></div>
      <div class="metric-item"><span class="metric-label">Total Runtime</span><span class="metric-value">${totalDur.toFixed(1)}s</span></div>
      <div class="metric-item"><span class="metric-label">Total Frames @ ${state.fps}fps</span><span class="metric-value">${Math.round(totalDur * state.fps).toLocaleString()}</span></div>
      <div class="metric-item"><span class="metric-label">10-Min Segment Count (20s)</span><span class="metric-value">${projectedSegs} segments</span></div>
    `;

    const tbody = $("#chapters-tbody");
    tbody.innerHTML = "";
    chapters.forEach((ch, idx) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${escapeHtml(ch.title)}</strong></td>
        <td class="tabular-nums">${fmtTime(ch.start)}–${fmtTime(ch.end)}</td>
        <td class="tabular-nums">${ch.duration.toFixed(1)}s</td>
        <td class="tabular-nums">${ch.worldOrigin.x}, ${ch.worldOrigin.y}</td>
        <td class="tabular-nums">${ch.itemCount}</td>
        <td class="col-right">
          <div class="row-actions">
            <button type="button" class="btn-small" data-act="jump">Jump</button>
            <button type="button" class="btn-small" data-act="dup">Duplicate</button>
          </div>
        </td>
      `;
      tr.querySelector('[data-act="jump"]').addEventListener("click", () => {
        switchView("stage");
        state.selectedChapterId = ch.id;
        renderBeatList();
        renderBeatEditor();
        setPlayhead(ch.start + 0.05, true);
      });
      tr.querySelector('[data-act="dup"]').addEventListener("click", async () => {
        if (!state.compiled.isChaptered) {
          toast("Only chaptered episodes can duplicate chapters");
          return;
        }
        const res = await fetch("/api/episode/chapter/duplicate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: state.currentPath, chapterId: ch.id }),
        });
        const data = await res.json();
        if (!res.ok) return toast(data.error || "Duplicate failed");
        await loadEpisode(state.currentPath, true);
        toast(`Duplicated chapter ${idx + 1}`);
      });
      tbody.appendChild(tr);
    });
  }

  async function loadAssetsView() {
    if (!state.assets) {
      const res = await fetch("/api/assets");
      state.assets = await res.json();
    }
    const sfxGrid = $("#assets-sfx-grid");
    sfxGrid.innerHTML = "";
    for (const s of state.assets.sfx || []) {
      const card = document.createElement("div");
      card.className = "asset-card";
      card.innerHTML = `
        <div class="asset-title">${escapeHtml(s.name)}</div>
        <div class="asset-meta tabular-nums">${Math.round(s.duration * 1000)} ms · ${escapeHtml(s.source)}</div>
        <button type="button" class="btn-small">Preview Sound</button>
      `;
      card.querySelector("button").addEventListener("click", async () => {
        await audio.loadAll("/engine/sfx/");
        audio.playCue(s.name, 1.0);
      });
      sfxGrid.appendChild(card);
    }

    const mediaGrid = $("#assets-media-grid");
    mediaGrid.innerHTML = "";
    for (const m of state.assets.media || []) {
      const card = document.createElement("div");
      card.className = "asset-card";
      card.innerHTML = `
        <img class="media-thumb" src="${m.url}" alt="${escapeHtml(m.name)}" referrerpolicy="no-referrer">
        <div class="asset-title">${escapeHtml(m.name)}</div>
        <div class="asset-meta tabular-nums">${escapeHtml(m.episode)} · ${Math.round(m.size / 1024)} KB</div>
      `;
      mediaGrid.appendChild(card);
    }

    const presets = [
      ["price_tag", "Angled shipping & cost tags"],
      ["counter", "Rolling odometer value plaque"],
      ["calendar", "3D desk flip calendar"],
      ["stopwatch", "Analog dial with sweeping wedge"],
      ["switch", "Tactile rocker toggle switch"],
      ["wallet_slot", "Dotted slot with coin jump arcs"],
      ["candlestick_chart", "Progressive OHLC canvas chart"],
      ["conveyor_belt", "Stadium carousel with moving slats"],
      ["cutaway", "Full-bleed B-roll image/video layer"],
      ["torn_paper", "Seeded jagged cardstock strip"],
      ["clipping", "Editorial quote with marker sweep"],
      ["sticker", "Die-cut SVG props & metallic coins"],
    ];
    const presetGrid = $("#assets-presets-grid");
    presetGrid.innerHTML = "";
    for (const [name, desc] of presets) {
      const card = document.createElement("div");
      card.className = "asset-card";
      card.innerHTML = `<div class="asset-title">${escapeHtml(name)}</div><div class="asset-meta">${escapeHtml(desc)}</div>`;
      presetGrid.appendChild(card);
    }
  }

  async function renderExportView() {
    if (!state.compiled) return;
    const workers = Math.max(1, Number($("#export-workers").value || 4));
    const segSec = Math.max(5, Number($("#export-seg-seconds").value || 20));
    const res = await fetch("/api/segment-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: state.currentPath,
        segmentSeconds: segSec,
        dirtyChapters: Array.from(state.dirtyChapters),
      }),
    });
    const plan = await res.json();
    const tenMinBaseMin = 68; // baseline measured in docs/performance.md at 1 worker
    const estTenMin = (tenMinBaseMin / Math.max(1, workers * 0.85)).toFixed(1);
    $("#export-estimate").textContent = `${plan.segments.length} segments (${plan.totalFrames.toLocaleString()} frames). With ${workers} worker(s): ~${estTenMin} min per 10-min 1080p60 episode.`;

    const toggles = $("#dirty-chapter-toggles");
    toggles.innerHTML = "";
    for (const ch of state.compiled.chapters) {
      const btn = document.createElement("button");
      btn.type = "button";
      const isDirty = state.dirtyChapters.has(ch.id);
      btn.className = `btn-ghost ${isDirty ? "active" : ""}`;
      btn.textContent = isDirty ? `Edited: ${ch.title}` : ch.title;
      btn.addEventListener("click", () => {
        if (state.dirtyChapters.has(ch.id)) state.dirtyChapters.delete(ch.id);
        else state.dirtyChapters.add(ch.id);
        renderExportView();
      });
      toggles.appendChild(btn);
    }

    const grid = $("#segment-grid");
    grid.innerHTML = "";
    for (const seg of plan.segments || []) {
      const card = document.createElement("div");
      const cls = seg.status === "needs_render" ? "needs-render" : seg.status === "reusable" ? "reusable" : "";
      card.className = `segment-card ${cls}`;
      const statusTxt = seg.status === "needs_render" ? `<span class="seg-status-rebuild">Rebuild</span>` : seg.status === "reusable" ? `<span class="seg-status-reuse">Cached</span>` : `<span>${seg.hash}</span>`;
      card.innerHTML = `
        <div class="seg-title"><span>Segment ${String(seg.index + 1).padStart(2, "0")}</span>${statusTxt}</div>
        <div class="asset-meta tabular-nums">${fmtTime(seg.tStart)}–${fmtTime(seg.tEnd)} · ${seg.frameCount} frames</div>
        <div class="asset-meta">${escapeHtml(seg.chapters.map((c) => c.title).join(", ") || "Bridge")}</div>
      `;
      grid.appendChild(card);
    }
  }

  function switchView(viewName) {
    document.querySelectorAll(".nav-tab").forEach((t) => t.classList.toggle("active", t.dataset.view === viewName));
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${viewName}`));
    if (viewName === "stage") scaleStage();
    if (viewName === "assets") loadAssetsView();
    if (viewName === "export") renderExportView();
    if (viewName === "chapters") renderChaptersView();
  }

  function escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function downloadBlob(filename, text, type = "application/json") {
    const blob = new Blob([text], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  // ---- Wire Events ----
  document.querySelectorAll(".nav-tab").forEach((btn) => btn.addEventListener("click", () => switchView(btn.dataset.view)));
  $("#btn-top-export").addEventListener("click", () => switchView("export"));
  $("#select-episode").addEventListener("change", (e) => loadEpisode(e.target.value));
  playBtn.addEventListener("click", () => setPlaying(!state.playing));
  $("#btn-step-back").addEventListener("click", () => { setPlaying(false); setPlayhead(state.playhead - 1 / state.fps, true); });
  $("#btn-step-fwd").addEventListener("click", () => { setPlaying(false); setPlayhead(state.playhead + 1 / state.fps, true); });
  scrubber.addEventListener("input", () => { setPlaying(false); setPlayhead(Number(scrubber.value), true); });
  $("#select-speed").addEventListener("change", (e) => (state.speed = Number(e.target.value)));
  $("#btn-safe-frame").addEventListener("click", (e) => {
    state.safeFrame = !state.safeFrame;
    e.currentTarget.classList.toggle("active", state.safeFrame);
    $("#safe-frame-overlay").classList.toggle("hidden", !state.safeFrame);
  });
  $("#btn-drift").addEventListener("click", (e) => {
    state.driftEnabled = !state.driftEnabled;
    e.currentTarget.classList.toggle("active", state.driftEnabled);
    if (renderer) {
      renderer.enableDrift = state.driftEnabled;
      renderer.renderAt(state.playhead);
    }
  });
  $("#btn-mute").addEventListener("click", (e) => {
    const nextMuted = !audio.muted;
    audio.setMuted(nextMuted);
    e.currentTarget.textContent = nextMuted ? "Muted" : "Audio On";
    e.currentTarget.classList.toggle("active", nextMuted);
  });
  $("#btn-toggle-inspector").addEventListener("click", (e) => {
    const closed = $("#view-stage").classList.toggle("inspector-closed");
    e.currentTarget.classList.toggle("active", !closed);
    setTimeout(scaleStage, 20);
  });
  $("#gain-foley").addEventListener("input", (e) => audio.setFoleyLevel(e.target.value));
  $("#gain-vo").addEventListener("input", (e) => audio.setVoLevel(e.target.value));
  $("#vo-file-input").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const name = audio.loadVoiceoverFile(file);
    $("#vo-file-label").textContent = name;
    $("#vo-gain-wrap").hidden = false;
    toast(`Voiceover loaded: ${name}`);
  });
  $("#btn-save-episode").addEventListener("click", saveEpisode);
  $("#btn-add-beat").addEventListener("click", () => {
    const ch = getActiveRawChapter();
    if (!ch) return;
    ch.items = ch.items || [];
    const newId = `beat_${Date.now().toString(36).slice(-5)}`;
    ch.items.push({
      id: newId,
      type: "price_tag",
      variant: "amber",
      label: "NEW TAG",
      value: "$1,000",
      x: 0,
      y: 0,
      width: 320,
      height: 155,
      rest_rotate: -2,
      enter_at: Math.max(0, Number((state.playhead - (state.compiled.chapters.find((c) => c.id === state.selectedChapterId)?.start || 0)).toFixed(2))),
      enter: { style: "throw" },
      sfx: "paper_slap",
    });
    state.selectedItemId = newId;
    pushLiveUpdate();
    renderBeatList();
    renderBeatEditor();
    toast("Added price tag beat");
  });
  $("#btn-new-chapter").addEventListener("click", () => {
    if (!Array.isArray(state.raw?.chapters)) {
      toast("Switch to a chaptered episode to add chapters");
      return;
    }
    const idx = state.raw.chapters.length + 1;
    const id = `ch0${idx}_beat_${Date.now().toString(36).slice(-3)}`;
    state.raw.chapters.push({
      id,
      title: `0${idx}. New Beat`,
      duration: 6.0,
      worldOrigin: { x: 1200 + idx * 1800, y: 1800 },
      camera: [{ t: 0, x: 0, y: 0, zoom: 0.96, rotateZ: 0 }],
      items: [
        {
          id: `${id}_card`,
          type: "torn_paper",
          variant: "light",
          label: "NEW CHAPTER",
          headline: "EDIT THIS HEADLINE.",
          x: 0,
          y: 0,
          width: 720,
          height: 220,
          rest_rotate: -1,
          enter_at: 0.2,
          enter: { style: "slam" },
          sfx: "paper_slap",
        },
      ],
    });
    state.selectedChapterId = id;
    pushLiveUpdate();
    renderChaptersView();
    toast(`Added chapter ${idx}`);
  });
  $("#export-workers").addEventListener("change", renderExportView);
  $("#export-seg-seconds").addEventListener("change", renderExportView);
  $("#btn-download-episode").addEventListener("click", () => {
    downloadBlob("tabletopx-episode.json", JSON.stringify(state.raw, null, 2));
    toast("Downloaded episode JSON");
  });
  $("#btn-download-manifest").addEventListener("click", () => {
    const workers = $("#export-workers").value;
    const seg = $("#export-seg-seconds").value;
    window.location.href = `/api/render-manifest?path=${encodeURIComponent(state.currentPath)}&workers=${workers}&segmentSeconds=${seg}`;
    toast("Render manifest download started");
  });
  $("#btn-record-draft").addEventListener("click", async () => {
    const status = $("#draft-status");
    try {
      // Pure browser canvas summary reel draft (works cleanly inside sandboxed iframes!)
      const canvas = document.createElement("canvas");
      canvas.width = 960;
      canvas.height = 540;
      const ctx = canvas.getContext("2d");
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm" });
      const chunks = [];
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "tabletopx-chapter-draft.webm";
        a.click();
        status.textContent = `Draft saved (${Math.round(blob.size / 1024)} KB)`;
        toast("WebM draft storyboard exported");
      };
      status.textContent = "Recording chapter summary draft…";
      recorder.start();
      const chapters = state.compiled?.chapters || [];
      for (const ch of chapters) {
        const start = performance.now();
        while (performance.now() - start < 900) {
          ctx.fillStyle = "#172c3a";
          ctx.fillRect(0, 0, 960, 540);
          ctx.strokeStyle = "rgba(220,234,241,0.14)";
          for (let gx = 0; gx < 960; gx += 60) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, 540); ctx.stroke(); }
          for (let gy = 0; gy < 540; gy += 60) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(960, gy); ctx.stroke(); }
          ctx.fillStyle = "#F1EEE5";
          ctx.fillRect(110, 150, 740, 230);
          ctx.fillStyle = "#D82937";
          ctx.font = "800 18px monospace";
          ctx.fillText(`${fmtTime(ch.start)}–${fmtTime(ch.end)} · ${ch.itemCount} BEATS`, 150, 210);
          ctx.fillStyle = "#151A1C";
          ctx.font = "900 42px sans-serif";
          ctx.fillText(ch.title, 150, 280);
          ctx.fillStyle = "#D9A936";
          ctx.fillRect(0, 520, 960, 20);
          await new Promise((r) => setTimeout(r, 33));
        }
      }
      recorder.stop();
    } catch {
      status.textContent = "Browser draft recording unavailable — download the render manifest instead.";
    }
  });

  frameWrap?.addEventListener("click", () => setPlaying(!state.playing));

  window.addEventListener("error", (e) => {
    setStageStatus(`Stage error: ${e.message || "Unexpected runtime error"}`, true);
  });
  window.addEventListener("unhandledrejection", (e) => {
    const msg = e.reason?.message || String(e.reason || "Unhandled error");
    setStageStatus(`Stage error: ${msg}`, true);
  });

  if (typeof ResizeObserver !== "undefined" && stageShell) {
    new ResizeObserver(scaleStage).observe(stageShell);
  }

  window.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    if (e.code === "Space") {
      e.preventDefault();
      setPlaying(!state.playing);
    } else if (e.code === "ArrowLeft") {
      e.preventDefault();
      setPlaying(false);
      setPlayhead(state.playhead - (e.shiftKey ? 1 : 1 / state.fps), true);
    } else if (e.code === "ArrowRight") {
      e.preventDefault();
      setPlaying(false);
      setPlayhead(state.playhead + (e.shiftKey ? 1 : 1 / state.fps), true);
    }
  });

  window.addEventListener("resize", scaleStage);

  (async function init() {
    try {
      scaleStage();
      await loadEpisodeList();
      await loadEpisode(state.currentPath);
      scaleStage();
    } catch (err) {
      setStageStatus(`Startup error: ${err.message || err}`, true);
    }
  })();
})();
