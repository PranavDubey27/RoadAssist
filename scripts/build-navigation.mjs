import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "roadassist/assets/feature-pages");
fs.mkdirSync(output, { recursive: true });

for (const name of ["dashboard", "reports", "alerts", "analytics", "settings", "inbox"]) {
  let source;
  if (name === "dashboard") {
    source = fs.readFileSync(path.join(root, "roadassist/assets/dashboard.js"), "utf8");
  } else {
    const html = fs.readFileSync(path.join(root, name + ".html"), "utf8");
    const match = html.match(/<script type="module"\s*>([\s\S]*?)<\/script>/);
    if (!match) throw new Error("Missing module in " + name);
    source = match[1];
  }
  const imports = [];
  source = source.replace(/^\s*import[^\n]*;[ \t]*$/gm, (line) => {
    imports.push(line.trim());
    return "";
  });
  source = source
    .replaceAll('const raPageRoot = document.getElementById("page-content");', "const raPageRoot = pageRoot;")
    .replaceAll("document.getElementById(id)", 'pageRoot.querySelector("#" + CSS.escape(id))')
    .replaceAll('document.addEventListener("click",', 'pageRoot.addEventListener("click",')
    .replaceAll("await initProtectedShell({", "await initProtectedShell({ isCurrent: () => !signal.aborted,")
    .replaceAll("const incidents = await fetchIncidents();", "const incidents = await fetchIncidents();\n    if (signal.aborted) return;");
  fs.writeFileSync(path.join(output, name + ".js"),
    imports.join("\n") + "\n\nexport async function mount(pageRoot, signal) {\n" + source + "\n}\n");
}
console.log("RoadAssist feature modules built.");
