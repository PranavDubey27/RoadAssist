import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT_DIR = path.join(ROOT, "dist-assets");

fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

// Copy all top-level HTML pages
for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith(".html")) {
    fs.copyFileSync(path.join(ROOT, entry.name), path.join(OUT_DIR, entry.name));
  }
}

// Copy public frontend assets (CSS, JS, SVGs, images, ONNX model, GLB 3D model, vendor libs)
const srcAssets = path.join(ROOT, "roadassist");
const destAssets = path.join(OUT_DIR, "roadassist");
fs.cpSync(srcAssets, destAssets, { recursive: true });

console.log(`Built Cloudflare Workers static assets in ${OUT_DIR}`);
