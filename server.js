import crypto from "node:crypto";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
const PUBLIC_DIR = path.resolve(__dirname, "public");
const PROJECT_ROOT = path.resolve(__dirname, "out-of-the-x-box-youtube-kit", "tabletopx-engine");
const EPISODES_DIR = path.join(PROJECT_ROOT, "episodes");
const DEFAULT_EPISODE = "/episodes/ep02_reference_showcase/episode.json";

function loadMotionModule() {
  const code = fs.readFileSync(path.join(PROJECT_ROOT, "engine", "motion.js"), "utf-8");
  const mod = { exports: {} };
  const sandbox = { module: mod, exports: mod.exports, globalThis: {} };
  vm.runInNewContext(code, sandbox, { filename: "motion.js" });
  return sandbox.module.exports || sandbox.globalThis.TabletopMotion;
}
const TabletopMotion = loadMotionModule();

const MOTION_PRESETS = {
  throw: 0.38,
  slam: 0.24,
  place: 0.3,
  slide: 0.45,
  coin: 0.55,
  pop: 0.26,
};

const SFX_SPECS = {
  paper_slap: 0.12,
  card_thud: 0.14,
  marker_swipe: 0.32,
  mouse_click: 0.045,
  soft_whoosh: 0.55,
  coin_clink: 0.24,
  switch_click: 0.095,
};

const VALID_ITEM_TYPES = new Set([
  "torn_paper",
  "sticker",
  "clipping",
  "terminal_card",
  "price_tag",
  "counter",
  "calendar",
  "stopwatch",
  "switch",
  "wallet_slot",
  "candlestick_chart",
  "conveyor_belt",
]);

function motionDuration(item) {
  const enter = item.enter || {};
  const style = String(enter.style || "throw");
  return Number(enter.duration ?? MOTION_PRESETS[style] ?? 0.38);
}

function landingTime(item) {
  return Number(item.enter_at ?? 0) + motionDuration(item);
}

function resolveInsideRoot(baseDir, relPath) {
  const resolved = path.resolve(baseDir, relPath);
  const rootWithSep = PROJECT_ROOT.endsWith(path.sep) ? PROJECT_ROOT : PROJECT_ROOT + path.sep;
  if (resolved !== PROJECT_ROOT && !resolved.startsWith(rootWithSep)) {
    throw new Error(`Path escapes TabletopX project root: ${relPath}`);
  }
  return resolved;
}

function validateCompiledEpisode(compiled) {
  const meta = compiled.meta || {};
  for (const key of ["width", "height", "fps", "duration", "world_width", "world_height"]) {
    if (!(key in meta) || Number(meta[key]) <= 0 || !Number.isFinite(Number(meta[key]))) {
      throw new Error(`episode.meta.${key} must be a positive number`);
    }
  }
  const ids = new Set();
  for (const item of compiled.items || []) {
    const id = String(item.id || "");
    if (!id || ids.has(id)) throw new Error(`Duplicate or empty item id: ${id}`);
    ids.add(id);
    if (!VALID_ITEM_TYPES.has(item.type)) {
      throw new Error(`Unsupported item type "${item.type}" on ${id}`);
    }
    if (Number(item.enter_at ?? 0) < 0) {
      throw new Error(`${id}.enter_at cannot be negative`);
    }
    if (item.sfx && !(item.sfx in SFX_SPECS)) {
      throw new Error(`Unknown SFX "${item.sfx}" on item ${id}`);
    }
  }
  return compiled;
}

function collectAudioEvents(compiled) {
  const events = [];
  for (const item of compiled.items || []) {
    if (item.sfx) {
      events.push({
        at: landingTime(item),
        name: item.sfx,
        source: item.id,
        url: `/engine/sfx/${item.sfx}.wav`,
      });
    }
    if (item.type === "switch" && item.toggle_at !== undefined) {
      events.push({
        at: Number(item.toggle_at),
        name: "switch_click",
        source: `${item.id}.toggle`,
        url: `/engine/sfx/switch_click.wav`,
      });
    }
    if (item.type === "calendar" && item.flip_at !== undefined) {
      events.push({
        at: Number(item.flip_at),
        name: "paper_slap",
        source: `${item.id}.flip`,
        url: `/engine/sfx/paper_slap.wav`,
      });
    }
    if (item.center_strip && item.center_strip.enter_at !== undefined) {
      events.push({
        at: Number(item.center_strip.enter_at) + 0.16,
        name: "paper_slap",
        source: `${item.id}.strip`,
        url: `/engine/sfx/paper_slap.wav`,
      });
    }
    for (const pt of item.cursor_path || []) {
      if (pt.click) {
        events.push({
          at: Number(pt.t),
          name: "mouse_click",
          source: `${item.id}.cursor`,
          url: "/engine/sfx/mouse_click.wav",
        });
      }
    }
  }
  for (const tr of compiled.transfers || []) {
    events.push({
      at: Number(tr.at) + Number(tr.duration ?? 0.55),
      name: tr.sfx || "coin_clink",
      source: tr.id || "transfer",
      url: `/engine/sfx/${tr.sfx || "coin_clink"}.wav`,
    });
  }
  for (const pile of compiled.coin_piles || []) {
    const tmpl = pile.item || {};
    const sound = tmpl.sfx ?? pile.sfx ?? "coin_clink";
    const enter = { style: "coin", ...(tmpl.enter || {}) };
    const count = Math.trunc(Number(pile.count ?? 0));
    const base = Number(pile.enter_at ?? 0);
    const stagger = Number(pile.stagger ?? 0.06);
    for (let i = 0; i < count; i++) {
      events.push({
        at: landingTime({ enter_at: base + i * stagger, enter }),
        name: sound,
        source: `${pile.id}_${i}`,
        url: `/engine/sfx/${sound}.wav`,
      });
    }
  }
  for (const key of compiled.camera || []) {
    if (key.sfx) {
      events.push({
        at: Number(key.t),
        name: key.sfx,
        source: "camera",
        url: `/engine/sfx/${key.sfx}.wav`,
      });
    }
  }
  for (const act of compiled.actions || []) {
    if (act.sfx) {
      events.push({
        at: Number(act.enter_at ?? 0),
        name: act.sfx,
        source: act.target_id || "action",
        url: `/engine/sfx/${act.sfx}.wav`,
      });
    }
  }
  events.sort((a, b) => a.at - b.at || a.name.localeCompare(b.name) || a.source.localeCompare(b.source));
  return events;
}

function buildSegments(compiled, segmentSeconds = 20, dirtyChapters = []) {
  const fps = Math.trunc(Number(compiled.meta.fps || 60));
  const duration = Number(compiled.meta.duration || 10);
  const totalFrames = Math.round(duration * fps);
  const segFrames = Math.max(fps, Math.round(segmentSeconds * fps));
  const dirtySet = new Set(dirtyChapters);
  const segments = [];

  for (let start = 0, idx = 0; start < totalFrames; start += segFrames, idx++) {
    const frames = Math.min(segFrames, totalFrames - start);
    const tStart = start / fps;
    const tEnd = (start + frames) / fps;
    const overlappingChapters = (compiled.chapters || []).filter(
      (ch) => ch.end > tStart && ch.start < tEnd
    );
    const payload = {
      index: idx,
      start,
      frames,
      chapters: overlappingChapters.map((c) => c.id),
      items: (compiled.items || []).filter(
        (it) => Number(it.enter_at ?? 0) <= tEnd + 0.5 && (it.exit_at === undefined || Number(it.exit_at) + 0.6 >= tStart)
      ),
      cutaways: (compiled.cutaways || []).filter((cw) => cw.end_at >= tStart && cw.start_at <= tEnd),
    };
    const hash = crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex").slice(0, 12);
    const invalidated = overlappingChapters.some((c) => dirtySet.has(c.id));
    segments.push({
      index: idx,
      startFrame: start,
      frameCount: frames,
      tStart: Number(tStart.toFixed(2)),
      tEnd: Number(tEnd.toFixed(2)),
      chapters: overlappingChapters.map((c) => ({ id: c.id, title: c.title })),
      hash,
      status: dirtySet.size === 0 ? "cached" : invalidated ? "needs_render" : "reusable",
    });
  }
  return segments;
}

function listEpisodes() {
  const results = [];
  if (!fs.existsSync(EPISODES_DIR)) return results;
  for (const entry of fs.readdirSync(EPISODES_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    for (const filename of ["episode.json", "storyboard.json"]) {
      const candidate = path.join(EPISODES_DIR, entry.name, filename);
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        try {
          const data = JSON.parse(fs.readFileSync(candidate, "utf-8"));
          const compiled = TabletopMotion.normalizeEpisode(data);
          results.push({
            path: `/episodes/${entry.name}/${filename}`,
            folder: entry.name,
            title: compiled.meta.title || entry.name,
            duration: compiled.meta.duration,
            fps: compiled.meta.fps,
            chapters: compiled.chapters.length,
            isChaptered: compiled.isChaptered,
          });
        } catch {
          // Skip malformed episode files in listing
        }
      }
    }
  }
  return results.sort((a, b) => b.path.localeCompare(a.path));
}

function loadEpisode(rawParam) {
  const rel = String(rawParam || DEFAULT_EPISODE).replace(/^\/+/, "");
  const fullPath = resolveInsideRoot(PROJECT_ROOT, rel);
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    const err = new Error(`Episode not found: /${rel}`);
    err.status = 404;
    throw err;
  }
  const raw = JSON.parse(fs.readFileSync(fullPath, "utf-8"));
  const compiled = validateCompiledEpisode(TabletopMotion.normalizeEpisode(raw));
  return { path: `/${rel}`, fullPath, raw, compiled };
}

function writeAtomicJson(fullPath, data) {
  const tmp = `${fullPath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tmp, fullPath);
}

function scanAssets() {
  const textures = [];
  const texDir = path.join(PROJECT_ROOT, "engine", "textures");
  if (fs.existsSync(texDir)) {
    for (const f of fs.readdirSync(texDir)) {
      if (/\.(webp|png|jpg|jpeg)$/i.test(f)) {
        textures.push({ name: f, url: `/engine/textures/${f}`, type: "texture", size: fs.statSync(path.join(texDir, f)).size });
      }
    }
  }

  const sfx = Object.entries(SFX_SPECS).map(([name, duration]) => {
    const wavPath = path.join(PROJECT_ROOT, "engine", "sfx", `${name}.wav`);
    const fileBacked = fs.existsSync(wavPath);
    return {
      name,
      duration,
      source: fileBacked ? "wav" : "procedural",
      url: fileBacked ? `/engine/sfx/${name}.wav` : null,
    };
  });

  const media = [];
  if (fs.existsSync(EPISODES_DIR)) {
    for (const ep of fs.readdirSync(EPISODES_DIR, { withFileTypes: true })) {
      if (!ep.isDirectory()) continue;
      const assetsDir = path.join(EPISODES_DIR, ep.name, "assets");
      if (!fs.existsSync(assetsDir)) continue;
      for (const f of fs.readdirSync(assetsDir)) {
        if (/\.(jpg|jpeg|png|webp|mp4|webm|svg)$/i.test(f)) {
          media.push({
            episode: ep.name,
            name: f,
            url: `/episodes/${ep.name}/assets/${f}`,
            kind: /\.(mp4|webm)$/i.test(f) ? "video" : "image",
            size: fs.statSync(path.join(assetsDir, f)).size,
          });
        }
      }
    }
  }

  return { textures, sfx, media };
}

const app = express();
app.use(express.json({ limit: "8mb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    engine: "TabletopX Studio",
    episodes: listEpisodes().length,
    sfx: Object.keys(SFX_SPECS),
  });
});

app.get("/api/episodes", (_req, res) => {
  res.json({ episodes: listEpisodes(), defaultEpisode: DEFAULT_EPISODE });
});

app.get("/api/storyboards", (_req, res) => {
  res.json({ storyboards: listEpisodes().map((e) => e.path) });
});

app.get("/api/episode", (req, res) => {
  try {
    const loaded = loadEpisode(req.query.path || req.query.storyboard);
    const segmentSeconds = Math.max(5, Number(req.query.segmentSeconds || 20));
    res.json({
      path: loaded.path,
      raw: loaded.raw,
      compiled: loaded.compiled,
      audioEvents: collectAudioEvents(loaded.compiled),
      segments: buildSegments(loaded.compiled, segmentSeconds),
    });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

app.get("/api/storyboard", (req, res) => {
  try {
    const loaded = loadEpisode(req.query.path || req.query.storyboard);
    res.json({ path: loaded.path, storyboard: loaded.compiled });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

app.put("/api/episode", (req, res) => {
  try {
    const rel = String(req.query.path || DEFAULT_EPISODE).replace(/^\/+/, "");
    const fullPath = resolveInsideRoot(PROJECT_ROOT, rel);
    const body = req.body;
    if (!body || typeof body !== "object") {
      return res.status(400).json({ error: "Request body must be an episode JSON object" });
    }
    const compiled = validateCompiledEpisode(TabletopMotion.normalizeEpisode(body));
    writeAtomicJson(fullPath, body);
    res.json({
      ok: true,
      path: `/${rel}`,
      compiled,
      audioEvents: collectAudioEvents(compiled),
      segments: buildSegments(compiled, 20),
    });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

app.post("/api/episode/chapter/duplicate", (req, res) => {
  try {
    const loaded = loadEpisode(req.body.path);
    const chapterId = String(req.body.chapterId || "");
    if (!Array.isArray(loaded.raw.chapters)) {
      return res.status(400).json({ error: "Only chaptered episodes support chapter duplication" });
    }
    const idx = loaded.raw.chapters.findIndex((c) => c.id === chapterId);
    if (idx === -1) return res.status(404).json({ error: `Chapter not found: ${chapterId}` });
    const clone = JSON.parse(JSON.stringify(loaded.raw.chapters[idx]));
    const suffix = `_copy_${Date.now().toString(36).slice(-4)}`;
    clone.id = `${clone.id}${suffix}`;
    clone.title = `${clone.title} (Copy)`;
    clone.worldOrigin = {
      x: (clone.worldOrigin?.x || 0) + 1800,
      y: clone.worldOrigin?.y || 0,
    };
    if (Array.isArray(clone.items)) {
      clone.items = clone.items.map((it) => ({ ...it, id: `${it.id}${suffix}` }));
    }
    if (Array.isArray(clone.transfers)) {
      clone.transfers = clone.transfers.map((tr) => ({ ...tr, id: `${tr.id}${suffix}` }));
    }
    if (Array.isArray(clone.cutaways)) {
      clone.cutaways = clone.cutaways.map((cw) => ({ ...cw, id: `${cw.id}${suffix}` }));
    }
    loaded.raw.chapters.splice(idx + 1, 0, clone);
    const compiled = validateCompiledEpisode(TabletopMotion.normalizeEpisode(loaded.raw));
    writeAtomicJson(loaded.fullPath, loaded.raw);
    res.json({ ok: true, raw: loaded.raw, compiled, duplicatedId: clone.id });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

app.get("/api/audio-events", (req, res) => {
  try {
    const loaded = loadEpisode(req.query.storyboard || req.query.path);
    res.json({ path: loaded.path, events: collectAudioEvents(loaded.compiled) });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

app.get("/api/assets", (_req, res) => {
  res.json(scanAssets());
});

app.post("/api/segment-plan", (req, res) => {
  try {
    const loaded = loadEpisode(req.body.path);
    const segmentSeconds = Math.max(5, Math.min(120, Number(req.body.segmentSeconds || 20)));
    const dirtyChapters = Array.isArray(req.body.dirtyChapters) ? req.body.dirtyChapters : [];
    const segments = buildSegments(loaded.compiled, segmentSeconds, dirtyChapters);
    const needsRender = segments.filter((s) => s.status === "needs_render").length;
    res.json({
      path: loaded.path,
      segmentSeconds,
      totalDuration: loaded.compiled.meta.duration,
      totalFrames: Math.round(loaded.compiled.meta.duration * loaded.compiled.meta.fps),
      segments,
      needsRender: dirtyChapters.length ? needsRender : segments.length,
      reusable: dirtyChapters.length ? segments.length - needsRender : 0,
    });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

app.get("/api/render-manifest", (req, res) => {
  try {
    const loaded = loadEpisode(req.query.path);
    const segmentSeconds = Math.max(5, Number(req.query.segmentSeconds || 20));
    const workers = Math.max(1, Math.min(16, Number(req.query.workers || 4)));
    const manifest = {
      schema: 2,
      generatedAt: new Date().toISOString(),
      episodePath: loaded.path,
      title: loaded.compiled.meta.title,
      output: { width: loaded.compiled.meta.width, height: loaded.compiled.meta.height, fps: loaded.compiled.meta.fps, codec: "libx264", pix_fmt: "yuv420p", crf: 18, audio: "aac_48k_stereo" },
      workers,
      segmentSeconds,
      segments: buildSegments(loaded.compiled, segmentSeconds),
      audioEvents: collectAudioEvents(loaded.compiled),
    };
    res.setHeader("Content-Disposition", `attachment; filename="tabletopx-render-manifest.json"`);
    res.json(manifest);
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

app.post("/api/render", (_req, res) => {
  res.status(501).json({
    error: "Server-side FFmpeg rendering runs in your local or cloud worker. Download the render manifest from the Export tab.",
  });
});

app.post("/api/keyframes", (_req, res) => {
  res.status(501).json({
    error: "Use the Export tab render manifest for headless batch keyframe capture.",
  });
});

// Serve TabletopX Studio workbench at /
app.use(express.static(PUBLIC_DIR, { etag: true, lastModified: true }));

// Serve TabletopX engine & episode media with HTTP Range streaming support
app.use(
  express.static(PROJECT_ROOT, {
    etag: true,
    lastModified: true,
    acceptRanges: true,
    maxAge: 0,
  })
);

app.listen(PORT, HOST, () => {
  console.log(`TabletopX Studio listening on http://${HOST}:${PORT}`);
});
