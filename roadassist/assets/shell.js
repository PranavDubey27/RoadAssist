import "./roadassist-navigation.js?v=tab-motion-1";
const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>`,
  },
  {
    href: "/detection",
    label: "Pothole Detection",
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  },
  {
    href: "/camera",
    label: "Live Camera",
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`,
  },
  {
    href: "/map",
    label: "Live Map",
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>`,
  },
  {
    href: "/scanner",
    label: "3D Scanner",
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
  },
  {
    href: "/reports",
    label: "Detection Reports",
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
  },
  {
    href: "/alerts",
    label: "Driver Alerts",
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  },
  {
    href: "/analytics",
    label: "Analytics",
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
  },
  {
    href: "/settings",
    label: "Settings",
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  },
  {
    href: "/inbox",
    label: "Contact Inbox",
    adminOnly: true,
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
  },
];

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

export function getPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem("roadassist_prefs_v1") || "{}");
    return {
      voiceEnabled: raw.voiceEnabled !== false,
      farAlertMeters: Number(raw.farAlertMeters) || 150,
      nearAlertEnabled: raw.nearAlertEnabled !== false,
      mapStyle: raw.mapStyle || "street",
      autoSave: raw.autoSave !== false,
      autoClean: raw.autoClean !== false,
    };
  } catch {
    return { voiceEnabled: true, farAlertMeters: 150, nearAlertEnabled: true, mapStyle: "street", autoSave: true, autoClean: true };
  }
}

export function savePrefs(partial) {
  const next = { ...getPrefs(), ...partial };
  try {
    localStorage.setItem("roadassist_prefs_v1", JSON.stringify(next));
  } catch {}
  return next;
}

function getInitials(name, email) {
  const src = (name || email || "RA").trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

const AUTH_CACHE_TTL_MS = 30000;
let cachedAuth = null;
let cachedAuthAt = 0;
let authInFlight = null;

const INCIDENTS_CACHE_TTL_MS = 3000;
let cachedIncidents = null;
let cachedIncidentsAt = 0;
let incidentsInFlight = null;

async function fetchAuthSession() {
  const now = Date.now();
  if (cachedAuth && now - cachedAuthAt < AUTH_CACHE_TTL_MS) {
    return cachedAuth;
  }
  if (!authInFlight) {
    authInFlight = fetch("/api/auth?action=me", { credentials: "same-origin" })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json().catch(() => null);
        if (data?.authenticated && data.user) {
          cachedAuth = data;
          cachedAuthAt = Date.now();
          return data;
        }
        return null;
      })
      .finally(() => {
        authInFlight = null;
      });
  }
  return authInFlight;
}

export function clearAuthCache() {
  cachedAuth = null;
  cachedAuthAt = 0;
  cachedIncidents = null;
  cachedIncidentsAt = 0;
}

export async function initProtectedShell({ activeRoute, pageTitle, isCurrent = () => true }) {
  const auth = await fetchAuthSession();
  if (!isCurrent()) throw new DOMException("Navigation cancelled", "AbortError");
  if (!auth?.authenticated || !auth.user) {
    clearAuthCache();
    window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    throw new Error("UNAUTHENTICATED");
  }

  // Fast path: if the shell is already mounted (client-side route switch), update active nav & title in place
  const existingSidebar = document.getElementById("app-sidebar");
  if (existingSidebar) {
    const titleEl = document.querySelector(".page-title");
    if (titleEl) titleEl.textContent = pageTitle;
    existingSidebar.querySelectorAll(".sidebar-nav a[href]").forEach((link) => {
      if (link.getAttribute("href") === activeRoute) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    const content = document.getElementById("page-content");
    if (content) content.hidden = false;
    return auth;
  }

  const root = document.getElementById("app-shell");
  if (!root) return auth;

  const user = auth.user;
  const isAdmin = String(user.role || "").toLowerCase() === "admin";
  const initials = getInitials(user.name, user.email);
  const avatarHtml = user.picture
    ? `<img class="user-avatar" src="${esc(user.picture)}" alt="" referrerpolicy="no-referrer" style="object-fit:cover;" />`
    : `<div class="user-avatar" aria-hidden="true">${esc(initials)}</div>`;

  const navHtml = NAV_ITEMS
    .filter((item) => !item.adminOnly || isAdmin)
    .map(
      (item) => `
        <a class="nav-link" href="${item.href}" ${item.href === activeRoute ? 'aria-current="page"' : ""}>
          ${item.icon}
          <span>${item.label}</span>
        </a>
      `
    )
    .join("");

  const shellWrap = document.createElement("div");
  shellWrap.className = "app-shell";
  shellWrap.innerHTML = `
    <div id="sidebar-backdrop" class="sidebar-backdrop"></div>
    <aside id="app-sidebar" class="app-sidebar" aria-label="Primary navigation">
      <a class="sidebar-brand" href="/" aria-label="RoadAssist Home">
        <img src="/roadassist/assets/roadassist-logo.png?v=2" alt="RoadAssist" class="brand-logo-img" />
      </a>
      <nav class="sidebar-nav">${navHtml}</nav>
      <div class="sidebar-footer">
        <a class="nav-link" href="/">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          <span>Home Landing</span>
        </a>
        <button id="shell-logout-btn" class="logout-btn" type="button">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          <span>Logout</span>
        </button>
      </div>
    </aside>
    <div class="app-main">
      <header class="app-topbar">
        <div class="topbar-left">
          <button id="mobile-menu-btn" class="mobile-menu-btn" type="button" aria-label="Toggle menu" aria-expanded="false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
          </button>
          <h1 class="page-title">${esc(pageTitle)}</h1>
        </div>
        <div class="user-pill">
          ${avatarHtml}
          <div class="user-meta">
            <span class="user-name">${esc(user.name || "Operator")}</span>
            <span class="user-email">${esc(user.email || "")}</span>
          </div>
        </div>
      </header>
      <main id="page-slot" class="page-content ra-fade"></main>
    </div>
  `;

  const existingContent = document.getElementById("page-content");
  root.replaceChildren(shellWrap);
  if (existingContent) {
    existingContent.hidden = false;
    document.getElementById("page-slot").replaceWith(existingContent);
  }

  const sidebar = document.getElementById("app-sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");
  const menuBtn = document.getElementById("mobile-menu-btn");

  function setMenuOpen(open) {
    sidebar.classList.toggle("is-open", open);
    backdrop.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
  }

  menuBtn?.addEventListener("click", () => setMenuOpen(!sidebar.classList.contains("is-open")));
  backdrop?.addEventListener("click", () => setMenuOpen(false));

  document.getElementById("shell-logout-btn")?.addEventListener("click", async () => {
    clearAuthCache();
    try {
      await fetch("/api/auth?action=logout", { method: "POST", credentials: "same-origin" });
    } finally {
      window.location.replace("/login");
    }
  });

  // Ensure unified monochrome theme + landing motion CSS are loaded on all authenticated routes
  for (const href of ["/roadassist/assets/motion.css", "/roadassist/assets/roadassist-theme.css?v=1"]) {
    const base = href.split("?")[0];
    if (!document.querySelector(`link[href*="${base}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      document.head.appendChild(link);
    }
  }
  import("/roadassist/assets/motion.js")
    .then(({ initPageTransitions, initScrollReveals }) => {
      initPageTransitions();
      initScrollReveals();
    })
    .catch(() => {});

  return auth;
}

export async function fetchIncidents({ force = false } = {}) {
  const now = Date.now();
  if (!force && cachedIncidents && now - cachedIncidentsAt < INCIDENTS_CACHE_TTL_MS) {
    return cachedIncidents;
  }
  if (!force && incidentsInFlight) return incidentsInFlight;
  incidentsInFlight = fetch("/api/incidents?include_resolved=true&limit=500", {
    credentials: "same-origin",
  })
    .then(async (res) => {
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(payload.error || "Unable to fetch pothole reports.");
        err.code = payload.code;
        throw err;
      }
      const list = Array.isArray(payload.incidents) ? payload.incidents : [];
      cachedIncidents = list;
      cachedIncidentsAt = Date.now();
      return list;
    })
    .finally(() => {
      incidentsInFlight = null;
    });
  return incidentsInFlight;
}
