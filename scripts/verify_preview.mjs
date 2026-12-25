// Zero-dependency build/lint check for the offline TabletopX engine & previewer.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENGINE_ROOT = path.join(ROOT, "out-of-the-x-box-youtube-kit", "tabletopx-engine");
const ENGINE_DIR = path.join(ENGINE_ROOT, "engine");

const REQUIRED_FILES = [
  "server.mjs",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/AGENTS.md",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/preview.html",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/preview.css",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/preview.js",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/renderer.html",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/renderer.js",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/styles.css",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/motion.js",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/audio.js",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/components.js",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/fonts/fonts.css",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/plugins/registry.js",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/plugins/utils.js",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/plugins/manifest.js",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/plugins/presets_500.js",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/plugins/catalog.json",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/plugins/catalog_index.json",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/themes/out_of_the_x_box.json",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/themes/slate_newsroom.json",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/themes/warm_archive.json",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/themes/themes.js",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/cli.py",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/render.py",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/validate.py",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/ssml_parser.py",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/prep_media.py",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/new_episode.py",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/build_presets.py",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/catalog.py",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/foley_synth.py",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/vendor/vendors.js",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/vendor/icons-core.json",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/vendor/maps/world-110m.json",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/vendor/maps/india-states.json",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/search_anim.py",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/icon_tools.py",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/remove_bg.py",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/extract_docs.py",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/export_subs.py",
  "out-of-the-x-box-youtube-kit/tabletopx-engine/engine/fetch_vendors.py",
];

let errors = 0;
function fail(msg) {
  console.error("FAIL:", msg);
  errors++;
}

for (const rel of REQUIRED_FILES) {
  if (!fs.existsSync(path.join(ROOT, rel))) fail(`Missing required file: ${rel}`);
}

// Verify JSON files parse cleanly
const jsonPaths = [
  path.join(ENGINE_DIR, "plugins", "catalog.json"),
  path.join(ENGINE_DIR, "plugins", "catalog_index.json"),
  path.join(ENGINE_DIR, "plugins", "TOP_100_ROADMAP.json"),
  path.join(ENGINE_DIR, "vendor", "icons-core.json"),
  path.join(ENGINE_DIR, "vendor", "maps", "world-110m.json"),
  path.join(ENGINE_DIR, "vendor", "maps", "india-states.json"),
  path.join(ENGINE_DIR, "themes", "out_of_the_x_box.json"),
  path.join(ENGINE_DIR, "themes", "slate_newsroom.json"),
  path.join(ENGINE_DIR, "themes", "warm_archive.json"),
  path.join(ENGINE_ROOT, "episodes", "ep01_opening_preview", "storyboard.json"),
  path.join(ENGINE_ROOT, "episodes", "ep02_reference_showcase", "episode.json"),
];
for (const jp of jsonPaths) {
  try {
    JSON.parse(fs.readFileSync(jp, "utf-8"));
  } catch (err) {
    fail(`Invalid JSON in ${path.relative(ROOT, jp)}: ${err.message}`);
  }
}

// Verify 50 engines & 500 presets
try {
  const cat = JSON.parse(fs.readFileSync(path.join(ENGINE_DIR, "plugins", "catalog.json"), "utf-8"));
  const idx = JSON.parse(fs.readFileSync(path.join(ENGINE_DIR, "plugins", "catalog_index.json"), "utf-8"));
  if (cat.pluginCount !== 50) fail(`Expected 50 engines in catalog.json, found ${cat.pluginCount}`);
  if (cat.presetCount !== 500) fail(`Expected 500 presets in catalog.json, found ${cat.presetCount}`);
  if (!Array.isArray(idx.items) || idx.items.length !== 500) fail(`Expected 500 items in catalog_index.json, found ${idx.items?.length}`);
} catch (err) {
  fail(`Catalog count verification failed: ${err.message}`);
}

// Verify 16 offline fonts and 11 WAV cues
const fonts = fs.existsSync(path.join(ENGINE_DIR, "fonts"))
  ? fs.readdirSync(path.join(ENGINE_DIR, "fonts")).filter((f) => f.endsWith(".woff2"))
  : [];
if (fonts.length < 16) fail(`Expected >= 16 offline .woff2 fonts, found ${fonts.length}`);

const wavs = fs.existsSync(path.join(ENGINE_DIR, "sfx"))
  ? fs.readdirSync(path.join(ENGINE_DIR, "sfx")).filter((f) => f.endsWith(".wav"))
  : [];
if (wavs.length !== 11) fail(`Expected 11 WAV foley cues, found ${wavs.length}`);

// Syntax-check all JS & MJS files with node --check
function collectJs(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectJs(full));
    else if (entry.name.endsWith(".js") || entry.name.endsWith(".mjs")) out.push(full);
  }
  return out;
}

const jsFiles = [path.join(ROOT, "server.mjs"), path.join(ROOT, "scripts", "verify_preview.mjs"), ...collectJs(ENGINE_DIR)];
for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  } catch (err) {
    fail(`Syntax error in ${path.relative(ROOT, file)}: ${err.stderr?.toString() || err.message}`);
  }
}

if (errors > 0) {
  console.error(`\nVerification failed with ${errors} error(s).`);
  process.exit(1);
}

console.log(`OK: Verified ${REQUIRED_FILES.length} required files, ${jsFiles.length} JS/MJS files, ${fonts.length} fonts, ${wavs.length} WAV cues.`);
