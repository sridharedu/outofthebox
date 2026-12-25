// Zero-dependency static preview host for the offline TabletopX engine (port 3000).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(__dirname, "out-of-the-x-box-youtube-kit", "tabletopx-engine");
const PORT = Number(process.env.PORT) || 3000;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".srt": "text/plain; charset=utf-8",
  ".ssml": "application/xml; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function listEpisodes() {
  const dir = path.join(ENGINE_ROOT, "episodes");
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory());
  const out = [];
  for (const entry of entries) {
    const epDir = path.join(dir, entry.name);
    let relJson = null;
    if (fs.existsSync(path.join(epDir, "episode.json"))) {
      relJson = `/episodes/${entry.name}/episode.json`;
    } else if (fs.existsSync(path.join(epDir, "storyboard.json"))) {
      relJson = `/episodes/${entry.name}/storyboard.json`;
    }
    if (!relJson) continue;
    let title = entry.name;
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(ENGINE_ROOT, relJson.slice(1)), "utf-8"));
      if (parsed && parsed.meta && parsed.meta.title) title = `${entry.name} — ${parsed.meta.title}`;
    } catch {
      // Keep folder name fallback
    }
    out.push({ id: entry.name, title, storyboard: relJson });
  }
  return out.sort((a, b) => b.id.localeCompare(a.id));
}

function safeResolve(urlPathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPathname);
  } catch {
    return null;
  }
  const normalized = path.posix.normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, "");
  const full = path.resolve(ENGINE_ROOT, "." + normalized);
  if (!full.startsWith(ENGINE_ROOT + path.sep) && full !== ENGINE_ROOT) return null;
  return full;
}

function serveStatic(req, res, filePath) {
  let stat;
  try {
    stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME[ext] || "application/octet-stream";
  const range = req.headers.range;

  if (range && (ext === ".mp4" || ext === ".webm" || ext === ".wav" || ext === ".mp3" || ext === ".m4a")) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m) {
      const start = m[1] ? parseInt(m[1], 10) : 0;
      const end = m[2] ? Math.min(stat.size - 1, parseInt(m[2], 10)) : stat.size - 1;
      if (start <= end && start < stat.size) {
        res.writeHead(206, {
          "Content-Type": mime,
          "Content-Range": `bytes ${start}-${end}/${stat.size}`,
          "Accept-Ranges": "bytes",
          "Content-Length": end - start + 1,
          "Cache-Control": "no-store",
        });
        if (req.method === "HEAD") return res.end();
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }

  res.writeHead(200, {
    "Content-Type": mime,
    "Content-Length": stat.size,
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-store",
  });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || `127.0.0.1:${PORT}`}`);
  if (url.pathname === "/" || url.pathname === "/index.html") {
    res.writeHead(302, { Location: "/engine/preview.html" });
    return res.end();
  }
  if (url.pathname === "/api/episodes") {
    return sendJson(res, 200, listEpisodes());
  }
  if (url.pathname === "/api/catalog") {
    const catalogPath = path.join(ENGINE_ROOT, "engine", "plugins", "catalog.json");
    if (!fs.existsSync(catalogPath)) return sendJson(res, 404, { error: "catalog.json missing" });
    return serveStatic(req, res, catalogPath);
  }
  if (url.pathname === "/api/catalog-index") {
    const indexPath = path.join(ENGINE_ROOT, "engine", "plugins", "catalog_index.json");
    if (!fs.existsSync(indexPath)) return sendJson(res, 404, { error: "catalog_index.json missing" });
    return serveStatic(req, res, indexPath);
  }
  if (url.pathname === "/api/health") {
    return sendJson(res, 200, { ok: true, engine: "tabletopx-offline" });
  }
  const target = safeResolve(url.pathname);
  if (!target) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Forbidden");
  }
  return serveStatic(req, res, target);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`TabletopX offline previewer running at http://localhost:${PORT}/engine/preview.html`);
});
