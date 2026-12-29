import { initProtectedShell, fetchIncidents, esc } from "/roadassist/assets/shell.js";

export async function mount(pageRoot, signal) {


const raPageRoot = pageRoot;
const $ = (id) => raPageRoot.querySelector("#" + CSS.escape(id));

await initProtectedShell({ isCurrent: () => !signal.aborted, activeRoute: "/dashboard", pageTitle: "Dashboard" });

const map = L.map("dash-map").setView([22.729, 75.88], 12);
window.addEventListener("ra:pageleave", () => map.remove(), { once: true });
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "© OpenStreetMap contributors",
  maxZoom: 19,
}).addTo(map);
const markers = L.layerGroup().addTo(map);

function statusBadge(status) {
  const s = String(status || "Needs review").toLowerCase();
  if (s === "verified") return `<span class="badge verified">Verified</span>`;
  if (s === "resolved") return `<span class="badge resolved">Resolved</span>`;
  if (s === "rejected") return `<span class="badge rejected">Rejected</span>`;
  return `<span class="badge pending">Needs review</span>`;
}

function renderTimeline(incidents) {
  const wrap = $("activity-chart");
  if (!incidents.length) {
    wrap.innerHTML = `<div class="empty-state">No saved reports yet. Submit a report or run detection to see timeline activity.</div>`;
    return;
  }

  const days = [];
  const counts = new Map();
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    days.push({ key, label: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) });
    counts.set(key, 0);
  }
  for (const r of incidents) {
    const d = new Date(r.created_at);
    if (Number.isNaN(d.getTime())) continue;
    const key = new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString().slice(0, 10);
    if (counts.has(key)) counts.set(key, counts.get(key) + 1);
  }

  const values = days.map((d) => counts.get(d.key) || 0);
  const maxVal = Math.max(1, ...values);
  const W = 560, H = 190, padL = 20, padR = 20, padT = 22, padB = 30;
  const slotW = (W - padL - padR) / days.length;
  const barW = Math.min(40, slotW * 0.56);

  const bars = days
    .map((d, i) => {
      const val = values[i];
      const h = Math.max(val > 0 ? 8 : 3, (val / maxVal) * (H - padT - padB));
      const x = padL + i * slotW + (slotW - barW) / 2;
      const y = padT + (H - padT - padB) - h;
      return `
        <g>
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="5" fill="${val > 0 ? "#0b0d10" : "#e5e7eb"}" />
          <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" fill="#0b0d10" font-size="11" font-weight="700">${val}</text>
          <text x="${(x + barW / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#6b7280" font-size="11">${esc(d.label)}</text>
        </g>
      `;
    })
    .join("");

  wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:190px;display:block;" role="img" aria-label="7-day detection timeline">${bars}</svg>`;
}

async function loadData() {
  const banner = $("dash-banner");
  banner.hidden = true;
  markers.clearLayers();

  try {
    const incidents = await fetchIncidents();
    if (signal.aborted) return;
    const sLow = (r) => String(r.status || "Needs review").toLowerCase();
    const pending = incidents.filter((r) => !["verified", "resolved", "rejected"].includes(sLow(r))).length;
    const verified = incidents.filter((r) => sLow(r) === "verified").length;
    const resolved = incidents.filter((r) => sLow(r) === "resolved").length;
    const open = incidents.filter((r) => !["resolved", "rejected"].includes(sLow(r)));

    $("kpi-total").textContent = String(incidents.length);
    $("kpi-pending").textContent = String(pending);
    $("kpi-verified").textContent = String(verified);
    $("kpi-resolved").textContent = String(resolved);
    $("open-summary").textContent = `${open.length} open report(s)`;
    $("map-summary").textContent = `${incidents.length} report(s) stored in Neon DB`;

    const bounds = [];
    for (const r of incidents) {
      const lat = Number(r.latitude);
      const lon = Number(r.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      bounds.push([lat, lon]);
      const st = sLow(r);
      const cls = st === "verified" ? "verified" : st === "resolved" ? "resolved" : "";
      L.marker([lat, lon], {
        icon: L.divIcon({
          className: "",
          html: `<div class="ra-pin ${cls}">!</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        }),
      })
        .addTo(markers)
        .bindPopup(`<strong>${esc(r.label || "Pothole")}</strong><br/>${esc(r.status)} · ${esc(r.size_label || "Medium")}`);
    }
    if (bounds.length) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });

    if (!open.length) {
      $("open-list").innerHTML = `<div class="empty-state">No open reports in database.</div>`;
    } else {
      $("open-list").innerHTML = open
        .slice(0, 6)
        .map(
          (r) => `
          <a href="/map?lat=${encodeURIComponent(r.latitude)}&lon=${encodeURIComponent(r.longitude)}" style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;background:#f7f8fa;border:1px solid #e5e7eb;">
            <div style="min-width:0;">
              <strong style="font-size:13px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(r.label || "Pothole")}</strong>
              <span style="font-size:11.5px;color:#6b7280;">${Number(r.latitude).toFixed(4)}, ${Number(r.longitude).toFixed(4)}</span>
            </div>
            ${statusBadge(r.status)}
          </a>`
        )
        .join("");
    }

    renderTimeline(incidents);

    const recent = incidents.slice(0, 6);
    $("recent-body").innerHTML = recent.length
      ? recent
          .map(
            (r) => `
          <tr>
            <td style="font-family:monospace;">${esc(String(r.id).slice(0, 12))}</td>
            <td>${esc(new Date(r.created_at).toLocaleDateString())}</td>
            <td>${esc(r.label || "Pothole")}</td>
            <td>${statusBadge(r.status)}</td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="4" class="empty-state">No saved reports yet.</td></tr>`;
  } catch (err) {
    $("kpi-total").textContent = "0";
    $("kpi-pending").textContent = "0";
    $("kpi-verified").textContent = "0";
    $("kpi-resolved").textContent = "0";
    $("open-list").innerHTML = `<div class="empty-state">Database unavailable.</div>`;
    $("recent-body").innerHTML = `<tr><td colspan="4" class="empty-state">Database unavailable.</td></tr>`;
    renderTimeline([]);
    banner.textContent = err.message;
    banner.className = "banner is-error";
    banner.hidden = false;
  }
}

$("refresh-btn").addEventListener("click", loadData);
await loadData();

}
