import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import incidentsHandler from "./api/incidents.js";
import authHandler, { parseCookies, verifySessionToken } from "./api/auth.js";
import googleAuthHandler from "./api/google-auth.js";
import contactHandler from "./api/contact.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));

function loadEnvFile() {
  const envPath = path.join(ROOT, ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

const PORT = Number(process.env.PORT) || 3003;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".onnx": "application/octet-stream",
  ".glb": "model/gltf-binary",
};

const ROUTE_MAP = new Map([
  ["/", "/index.html"],
  ["/login", "/login.html"],
  ["/dashboard", "/dashboard.html"],
  ["/detection", "/detection.html"],
  ["/camera", "/camera.html"],
  ["/map", "/map.html"],
  ["/scanner", "/scanner.html"],
  ["/reports", "/reports.html"],
  ["/alerts", "/alerts.html"],
  ["/analytics", "/analytics.html"],
  ["/settings", "/settings.html"],
  ["/about", "/about.html"],
  ["/contact", "/contact.html"],
  ["/faq", "/faq.html"],
  ["/privacy", "/privacy.html"],
  ["/inbox", "/inbox.html"],
]);

const PROTECTED_PAGES = new Set([
  "/dashboard.html",
  "/detection.html",
  "/camera.html",
  "/map.html",
  "/scanner.html",
  "/reports.html",
  "/alerts.html",
  "/analytics.html",
  "/settings.html",
  "/inbox.html",
]);

function wrapResponse(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (obj) => {
    if (!res.getHeader("Content-Type")) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
    }
    res.end(JSON.stringify(obj));
    return res;
  };
  return res;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const rawPathname = decodeURIComponent(url.pathname);
  const cleanPath = rawPathname.length > 1 && rawPathname.endsWith("/")
    ? rawPathname.slice(0, -1)
    : rawPathname;

  if (cleanPath === "/api/incidents") {
    return incidentsHandler(req, wrapResponse(res));
  }
  if (cleanPath === "/api/auth") {
    return authHandler(req, wrapResponse(res));
  }
  if (cleanPath === "/api/contact") {
    return contactHandler(req, wrapResponse(res));
  }
  if (
    cleanPath === "/auth/google" ||
    cleanPath === "/auth/google/callback" ||
    cleanPath === "/api/google-auth"
  ) {
    return googleAuthHandler(req, wrapResponse(res));
  }

  const mapped = ROUTE_MAP.get(cleanPath) || cleanPath;

  if (PROTECTED_PAGES.has(mapped)) {
    const cookies = parseCookies(req.headers.cookie);
    const session = verifySessionToken(cookies.roadassist_session);
    if (!session) {
      res.statusCode = 302;
      res.setHeader("Location", `/login?next=${encodeURIComponent(cleanPath + url.search)}`);
      res.end();
      return;
    }
  }

  const safePath = path.normalize(path.join(ROOT, mapped));
  if (!safePath.startsWith(ROOT)) {
    res.statusCode = 403;
    res.end("Forbidden");
    return;
  }

  fs.stat(safePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.statusCode = 404;
      res.end("Not found");
      return;
    }
    const ext = path.extname(safePath).toLowerCase();
    res.setHeader("Content-Type", MIME_TYPES[ext] || "application/octet-stream");
    if (mapped.startsWith("/roadassist/assets/")) {
      res.setHeader("Cache-Control", "public, max-age=30");
    }
    fs.createReadStream(safePath).pipe(res);
  });
});

server.listen(PORT, () => {
  console.log(`RoadAssist server running at http://localhost:${PORT}`);
});
