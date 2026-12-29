import { initProtectedShell, getPrefs, savePrefs } from "/roadassist/assets/shell.js";

export async function mount(pageRoot, signal) {


    const raPageRoot = pageRoot;
    const $ = (id) => raPageRoot.querySelector("#" + CSS.escape(id));
    await initProtectedShell({ isCurrent: () => !signal.aborted, activeRoute: "/alerts", pageTitle: "Driver Alerts" });

    const prefs = getPrefs();
    $("pref-voice").checked = prefs.voiceEnabled;
    $("pref-far").value = String(prefs.farAlertMeters);
    $("pref-near").checked = prefs.nearAlertEnabled;
    $("preview-dist").textContent = `${prefs.farAlertMeters} m`;

    $("pref-far").addEventListener("change", () => {
      $("preview-dist").textContent = `${$("pref-far").value} m`;
    });

    $("save-prefs-btn").addEventListener("click", () => {
      savePrefs({
        voiceEnabled: $("pref-voice").checked,
        farAlertMeters: Number($("pref-far").value),
        nearAlertEnabled: $("pref-near").checked,
      });
      $("alert-saved").hidden = false;
      setTimeout(() => ($("alert-saved").hidden = true), 2500);
    });

    $("test-voice-btn").addEventListener("click", () => {
      const dist = $("pref-far").value;
      if (!("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(`Caution. Pothole reported ${dist} meters ahead.`);
      u.lang = "en-IN";
      window.speechSynthesis.speak(u);
    });
  
}
