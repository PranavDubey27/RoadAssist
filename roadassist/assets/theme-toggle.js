const KEY = "roadassist_theme";
const root = document.documentElement;

function setTheme(theme) {
  const next = theme === "light" ? "light" : "dark";
  root.dataset.theme = next;
  localStorage.setItem(KEY, next);
  document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
    button.setAttribute("aria-pressed", String(next === "dark"));
    button.setAttribute("title", `Switch to ${next === "dark" ? "light" : "dark"} theme`);
    button.querySelector(".theme-toggle-label")?.replaceChildren(document.createTextNode(next === "dark" ? "Light" : "Dark"));
  });
}

setTheme(localStorage.getItem(KEY) || "dark");

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-theme-toggle]");
  if (button) setTheme(root.dataset.theme === "dark" ? "light" : "dark");
});

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".pub-actions, .app-topbar-actions, .topbar-actions, .m-nav").forEach((container) => {
    if (container.querySelector("[data-theme-toggle]")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "theme-toggle";
    button.dataset.themeToggle = "";
    button.innerHTML = '<span aria-hidden="true">◐</span><span class="theme-toggle-label">Light</span>';
    container.append(button);
  });
  setTheme(root.dataset.theme);
});
