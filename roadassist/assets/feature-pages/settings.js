import { initProtectedShell, getPrefs, savePrefs } from "/roadassist/assets/shell.js";

export async function mount(pageRoot, signal) {


    const raPageRoot = pageRoot;
    const $ = (id) => raPageRoot.querySelector("#" + CSS.escape(id));
    const auth = await initProtectedShell({ isCurrent: () => !signal.aborted, activeRoute: "/settings", pageTitle: "Settings" });

    $("set-name").textContent = auth.user.name || "Operator";
    $("set-email").textContent = auth.user.email || "";
    $("set-role").textContent = auth.user.role || "operator";
    $("set-mode").textContent = auth.mode === "neon" ? "Neon PostgreSQL" : "Local Demo Store";

    const prefs = getPrefs();
    $("set-map-style").value = prefs.mapStyle === "satellite" ? "satellite" : "street";
    $("set-autosave").checked = prefs.autoSave !== false;
    $("set-autoclean").checked = prefs.autoClean !== false;

    $("save-set-btn").addEventListener("click", () => {
      savePrefs({
        mapStyle: $("set-map-style").value,
        autoSave: $("set-autosave").checked,
        autoClean: $("set-autoclean").checked,
      });
      $("set-saved").hidden = false;
      setTimeout(() => ($("set-saved").hidden = true), 2500);
    });

    $("set-logout-btn").addEventListener("click", async () => {
      try {
        await fetch("/api/auth?action=logout", { method: "POST", credentials: "same-origin" });
      } finally {
        window.location.replace("/login");
      }
    });
  
}
