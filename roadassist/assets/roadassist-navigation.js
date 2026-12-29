// Switch lightweight workspace pages inside the existing document.
// Camera, map, detection and 3D pages retain their own document lifecycle.
const fastPages = new Set(["/dashboard", "/reports", "/alerts", "/analytics", "/settings", "/inbox"]);
const mediaPages = new Set(["/detection", "/camera", "/map", "/scanner"]);
const prefetchedPages = new Set();
const pages = new Map();
let activeController;
let navigationId = 0;
let leafletPromise;

document.head.querySelectorAll("style").forEach((style) => style.dataset.raPageStyle = "");

function prepare(path) {
  if (!pages.has(path)) {
    const pending = Promise.all([
      fetch(path, { credentials: "same-origin" }).then(async (response) => {
        if (!response.ok || response.redirected) throw new Error("Page unavailable");
        const html = new DOMParser().parseFromString(await response.text(), "text/html");
        const content = html.getElementById("page-content");
        if (!content) throw new Error("Page content unavailable");
        return { content, title: html.title, styles: [...html.head.querySelectorAll("style")].map((s) => s.textContent) };
      }),
      import("./feature-pages/" + path.slice(1) + ".js"),
    ]).catch((error) => {
      pages.delete(path);
      throw error;
    });
    pages.set(path, pending);
  }
  return pages.get(path);
}

function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (!leafletPromise) {
    leafletPromise = new Promise((resolve, reject) => {
      if (!document.querySelector('link[href*="leaflet.css"]')) {
        const css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = "/roadassist/assets/vendor/leaflet/leaflet.css";
        document.head.append(css);
      }
      const script = document.createElement("script");
      script.src = "/roadassist/assets/vendor/leaflet/leaflet.js";
      script.onload = resolve;
      script.onerror = () => { leafletPromise = null; script.remove(); reject(new Error("Map library unavailable")); };
      document.head.append(script);
    });
  }
  return leafletPromise;
}

function setStyles(styles) {
  document.head.querySelectorAll("[data-ra-page-style]").forEach((style) => style.remove());
  for (const text of styles) {
    const style = document.createElement("style");
    style.dataset.raPageStyle = "";
    style.textContent = text;
    document.head.append(style);
  }
}

async function navigate(path, push = true) {
  const id = ++navigationId;
  document.documentElement.dataset.navigationMode = "client";

  // Immediate visual feedback before any async work
  document.querySelectorAll(".sidebar-nav a[href]").forEach((link) => {
    if (link.getAttribute("href") === path) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  document.getElementById("feature-navigation-progress")?.remove();
  const bar = document.createElement("div");
  bar.id = "feature-navigation-progress";
  bar.setAttribute("aria-hidden", "true");
  bar.style.cssText = "position:fixed;top:0;left:0;height:2px;width:65%;background:#F5F5F5;z-index:99999;pointer-events:none;transition:width 150ms ease,opacity 150ms ease;";
  document.body.append(bar);
  try {
    const [page, module] = await prepare(path);
    if (path === "/dashboard") await loadLeaflet();
    if (id !== navigationId) return;
    const oldContent = document.getElementById("page-content");
    if (!oldContent) throw new Error("Workspace unavailable");
    activeController?.abort();
    window.dispatchEvent(new Event("ra:pageleave"));
    activeController = new AbortController();
    const signal = activeController.signal;
    const content = document.importNode(page.content, true);
    content.hidden = false;
    content.classList.remove("ra-fade", "m-page-exit");
    content.classList.add("m-page-enter");
    const finishEnter = (event) => {
      if (event.target === content) {
        content.classList.remove("m-page-enter");
        content.removeEventListener("animationend", finishEnter);
      }
    };
    content.addEventListener("animationend", finishEnter);
    oldContent.replaceWith(content);
    setStyles(page.styles);
    document.title = page.title;
    if (push) history.pushState({}, "", path);
    const title = document.querySelector(".page-title");
    if (title) title.textContent = page.title.replace(/^RoadAssist\s*·\s*/, "");
    window.scrollTo(0, 0);
    bar.style.width = "100%";
    signal.addEventListener("abort", () => bar.remove(), { once: true });
    void module.mount(content, signal).catch(() => {
      if (!signal.aborted) location.assign(path);
    }).finally(() => {
      bar.style.opacity = "0";
      setTimeout(() => bar.remove(), 120);
    });
  } catch {
    bar.remove();
    if (id === navigationId) location.assign(path);
  }
}

function featurePath(link) {
  if (!link || link.target || link.hasAttribute("download")) return null;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || url.search || url.hash) return null;
  return fastPages.has(url.pathname) ? url.pathname : null;
}

document.addEventListener("click", (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (!(event.target instanceof Element)) return;
  const path = featurePath(event.target.closest("a[href]"));
  if (!path || !fastPages.has(location.pathname) || path === location.pathname) return;
  event.preventDefault();
  void navigate(path);
});
window.addEventListener("popstate", () => {
  if (fastPages.has(location.pathname)) void navigate(location.pathname, false);
  else location.reload();
});

function warmIntent(event) {
  if (document.prerendering || navigator.connection?.saveData || !(event.target instanceof Element)) return;
  const link = event.target.closest("a[href]");
  const path = featurePath(link);
  if (path) void prepare(path).catch(() => {});
  if (!link || link.target || link.hasAttribute("download")) return;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || url.search || url.hash || !mediaPages.has(url.pathname) || prefetchedPages.has(url.pathname)) return;
  prefetchedPages.add(url.pathname);
  const hint = document.createElement("link");
  hint.rel = "prefetch";
  hint.href = url.pathname;
  document.head.append(hint);
}
for (const type of ["pointerover", "focusin", "touchstart"]) document.addEventListener(type, warmIntent, { passive: true });
function warmNearby() {
  if (document.prerendering || document.hidden || navigator.connection?.saveData) return;
  const paths = ["/dashboard", "/reports", "/alerts", "/analytics", "/settings"].filter((p) => p !== location.pathname);
  paths.forEach((path) => void prepare(path).catch(() => {}));
}
if ("requestIdleCallback" in window) window.requestIdleCallback(warmNearby, { timeout: 2500 });
else setTimeout(warmNearby, 1000);
