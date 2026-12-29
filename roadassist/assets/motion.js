/* RoadAssist Reusable Motion Controllers */

export function animateCountUp(el, target, { duration = 900, suffix = "" } = {}) {
  if (!el) return;
  const end = Number(target);
  if (!Number.isFinite(end)) {
    el.textContent = String(target);
    return;
  }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = `${end}${suffix}`;
    return;
  }
  const startTime = performance.now();
  function tick(now) {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = `${Math.round(end * eased)}${suffix}`;
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

export function initScrollReveals() {
  const nodes = document.querySelectorAll(".m-reveal");
  if (!nodes.length) return;
  if (!("IntersectionObserver" in window)) {
    nodes.forEach((n) => n.classList.add("is-visible"));
    return;
  }
  const obs = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const idx = Number(entry.target.dataset.stagger || 0);
        setTimeout(() => entry.target.classList.add("is-visible"), idx * 100);
        obs.unobserve(entry.target);
      });
    },
    { threshold: 0.2 }
  );
  nodes.forEach((n) => obs.observe(n));
}

let pageTransitionsBound = false;

export function initPageTransitions() {
  const mainSlot = document.getElementById("page-content") || document.querySelector("main");
  if (mainSlot) {
    mainSlot.classList.remove("m-page-exit");
    if (!mainSlot.classList.contains("m-page-enter")) {
      mainSlot.classList.add("m-page-enter");
    }
  }

  // Bind at most once per document and never delay navigation with setTimeout.
  // Workspace route switches are handled instantly by roadassist-navigation.js.
  if (pageTransitionsBound) return;
  pageTransitionsBound = true;

  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest?.("a[href]");
    if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
    const rawHref = link.getAttribute("href") || "";
    if (rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("http")) return;
    link.dataset.raNavigating = "1";
    setTimeout(() => delete link.dataset.raNavigating, 400);
  });
}

export function initSplitToDashboard({ shellEl, openTriggerEl, closeTriggerEl, onExpand }) {
  if (!shellEl) return;
  let timer = null;

  function open() {
    if (shellEl.classList.contains("is-expanding") || shellEl.classList.contains("is-expanded")) return;
    clearTimeout(timer);
    shellEl.classList.add("is-expanding");
    if (typeof onExpand === "function") onExpand();
    timer = setTimeout(() => {
      shellEl.classList.add("is-expanded");
    }, 900);
  }

  function close() {
    clearTimeout(timer);
    shellEl.classList.remove("is-expanded", "is-expanding");
  }

  openTriggerEl?.addEventListener("click", (e) => {
    e.preventDefault();
    open();
  });
  closeTriggerEl?.addEventListener("click", close);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && (shellEl.classList.contains("is-expanded") || shellEl.classList.contains("is-expanding"))) {
      close();
    }
  });

  return { open, close };
}
