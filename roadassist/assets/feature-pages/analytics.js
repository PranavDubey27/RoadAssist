import { initProtectedShell, fetchIncidents, esc } from "/roadassist/assets/shell.js";

export async function mount(pageRoot, signal) {


    const raPageRoot = pageRoot;
    const $ = (id) => raPageRoot.querySelector("#" + CSS.escape(id));
    await initProtectedShell({ isCurrent: () => !signal.aborted, activeRoute: "/analytics", pageTitle: "Analytics" });

    function renderBarRow(label, count, total, color) {
      const pct = total ? Math.round((count / total) * 100) : 0;
      return `
        <div>
          <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:600;margin-bottom:6px;">
            <span>${esc(label)}</span>
            <span>${count} (${pct}%)</span>
          </div>
          <div style="height:10px;border-radius:999px;background:var(--bg-page);overflow:hidden;">
            <div style="height:100%;width:${pct}%;background:${color};border-radius:999px;"></div>
          </div>
        </div>
      `;
    }

    function renderTrend(incidents) {
      const wrap = $("trend-chart");
      if (!incidents.length) {
        wrap.innerHTML = `<div class="empty-state">No saved reports available for trend analysis.</div>`;
        return;
      }
      const days = [];
      const counts = new Map();
      const now = new Date();
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        days.push({ key, label: d.toLocaleDateString(undefined, { weekday: "short" }) });
        counts.set(key, 0);
      }
      for (const r of incidents) {
        const d = new Date(r.created_at);
        if (Number.isNaN(d.getTime())) continue;
        const key = new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString().slice(0, 10);
        if (counts.has(key)) counts.set(key, counts.get(key) + 1);
      }
      const maxVal = Math.max(1, ...days.map((d) => counts.get(d.key) || 0));
      const W = 520, H = 190, padL = 20, padR = 20, padT = 20, padB = 30;
      const slotW = (W - padL - padR) / days.length;
      const barW = Math.min(36, slotW * 0.56);
      const bars = days.map((d, i) => {
        const val = counts.get(d.key) || 0;
        const h = Math.max(val > 0 ? 8 : 3, (val / maxVal) * (H - padT - padB));
        const x = padL + i * slotW + (slotW - barW) / 2;
        const y = padT + (H - padT - padB) - h;
        return `
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="${val > 0 ? "#1835ff" : "#e2e4e8"}" />
          <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" fill="#5e605c" font-size="11" font-weight="600">${val}</text>
          <text x="${(x + barW / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#80827e" font-size="11">${esc(d.label)}</text>
        `;
      }).join("");
      wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:190px;display:block;">${bars}</svg>`;
    }

    try {
      const incidents = await fetchIncidents();
    if (signal.aborted) return;
      const total = incidents.length;
      const confItems = incidents.filter((r) => Number.isFinite(Number(r.confidence)));
      const avgConf = confItems.length
        ? Math.round((confItems.reduce((a, r) => a + Number(r.confidence), 0) / confItems.length) * 100)
        : 0;
      const camCount = incidents.filter((r) => r.source === "camera-confirmed").length;
      const resolvedCount = incidents.filter((r) => String(r.status || "").toLowerCase() === "resolved").length;
      const rate = total ? Math.round((resolvedCount / total) * 100) : 0;

      $("ana-total").textContent = String(total);
      $("ana-conf").textContent = `${avgConf}%`;
      $("ana-cam").textContent = String(camCount);
      $("ana-rate").textContent = `${rate}%`;

      renderTrend(incidents);

      const large = incidents.filter((r) => String(r.size_label).toLowerCase() === "large").length;
      const medium = incidents.filter((r) => String(r.size_label).toLowerCase() === "medium").length;
      const small = incidents.filter((r) => String(r.size_label).toLowerCase() === "small").length;

      $("severity-bars").innerHTML =
        renderBarRow("Large (High Severity)", large, total, "#e11d48") +
        renderBarRow("Medium Severity", medium, total, "#d97706") +
        renderBarRow("Small (Low Severity)", small, total, "#1835ff");
    } catch (err) {
      $("ana-total").textContent = "0";
      $("ana-conf").textContent = "0%";
      $("ana-cam").textContent = "0";
      $("ana-rate").textContent = "0%";
      renderTrend([]);
      $("severity-bars").innerHTML = `<div class="empty-state">No data available.</div>`;
      $("ana-banner").textContent = err.code === "DB_NOT_CONFIGURED"
        ? "DATABASE_URL is not configured in .env. Connect Neon PostgreSQL to view live analytics."
        : err.message;
      $("ana-banner").hidden = false;
    }
  
}
