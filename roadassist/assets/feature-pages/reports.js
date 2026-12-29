import { initProtectedShell, fetchIncidents, esc } from "/roadassist/assets/shell.js";

export async function mount(pageRoot, signal) {


    const raPageRoot = pageRoot;
    const $ = (id) => raPageRoot.querySelector("#" + CSS.escape(id));
    await initProtectedShell({ isCurrent: () => !signal.aborted, activeRoute: "/reports", pageTitle: "Detection Reports" });

    let allReports = [];
    let selectedReport = null;
    let nrGpsAccuracy = null;
    let nrPhotoDataUrl = null;

    function badge(status) {
      const s = String(status || "Needs review").toLowerCase();
      if (s === "verified") return `<span class="badge verified">Verified</span>`;
      if (s === "resolved") return `<span class="badge resolved">Resolved</span>`;
      if (s === "rejected") return `<span class="badge rejected">Rejected</span>`;
      return `<span class="badge pending">Pending</span>`;
    }

    function compressImageFile(file, maxWidth = 720, quality = 0.78) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(url);
          const scale = Math.min(1, maxWidth / (img.naturalWidth || 1));
          const c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.naturalWidth * scale));
          c.height = Math.max(1, Math.round(img.naturalHeight * scale));
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          let out = c.toDataURL("image/jpeg", quality);
          if (out.length > 640000) out = c.toDataURL("image/jpeg", 0.56);
          if (out.length > 640000) out = c.toDataURL("image/jpeg", 0.38);
          resolve(out);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error("Could not read image file."));
        };
        img.src = url;
      });
    }

    function render() {
      const q = $("search-input").value.trim().toLowerCase();
      const filter = $("status-filter").value;

      const rows = allReports.filter((r) => {
        const s = String(r.status || "Needs review").toLowerCase();
        if (filter === "active" && ["resolved", "rejected"].includes(s)) return false;
        if (filter === "pending" && ["verified", "resolved", "rejected"].includes(s)) return false;
        if (!["all", "active", "pending"].includes(filter) && s !== filter) return false;
        if (!q) return true;
        return (
          String(r.id).toLowerCase().includes(q) ||
          String(r.label || "").toLowerCase().includes(q) ||
          String(r.notes || "").toLowerCase().includes(q)
        );
      });

      if (!rows.length) {
        $("reports-body").innerHTML = `<tr><td colspan="8" class="empty-state">No matching pothole reports found.</td></tr>`;
        return;
      }

      $("reports-body").innerHTML = rows
        .map((r) => `
          <tr>
            <td style="font-family:monospace;">${esc(r.id)}</td>
            <td>${esc(new Date(r.created_at).toLocaleDateString())}</td>
            <td><strong>${esc(r.label || "Pothole")}</strong></td>
            <td>${esc(r.size_label || "Medium")}</td>
            <td>${Number(r.latitude).toFixed(4)}, ${Number(r.longitude).toFixed(4)}</td>
            <td>${r.confidence != null ? Math.round(Number(r.confidence) * 100) + "%" : "—"}</td>
            <td>${badge(r.status)}</td>
            <td><button class="btn view-btn" type="button" data-id="${esc(r.id)}" style="min-height:32px;padding:0 12px;">Manage</button></td>
          </tr>
        `)
        .join("");
    }

    async function load() {
      $("rep-banner").hidden = true;
      try {
        allReports = await fetchIncidents();
        render();
      } catch (err) {
        allReports = [];
        render();
        $("rep-banner").textContent = err.code === "DB_NOT_CONFIGURED"
          ? "DATABASE_URL is not configured in .env. Connect Neon PostgreSQL to manage saved reports."
          : err.message;
        $("rep-banner").hidden = false;
      }
    }

    raPageRoot.addEventListener("click", (e) => {
      const btn = e.target.closest(".view-btn");
      if (!btn) return;
      const item = allReports.find((r) => String(r.id) === String(btn.dataset.id));
      if (!item) return;
      selectedReport = item;
      $("det-title").textContent = item.label || "Pothole Report";
      $("det-id").textContent = item.id;
      $("det-status-select").value = ["Needs review", "Verified", "Resolved", "Rejected"].includes(item.status)
        ? item.status
        : "Needs review";
      $("det-status-msg").hidden = true;
      $("det-grid").innerHTML = `
        <div style="padding:10px;border-radius:10px;background:var(--bg-page);"><div class="card-sub">Status</div><strong>${esc(item.status)}</strong></div>
        <div style="padding:10px;border-radius:10px;background:var(--bg-page);"><div class="card-sub">Confidence</div><strong>${item.confidence != null ? Math.round(Number(item.confidence) * 100) + "%" : "—"}</strong></div>
        <div style="padding:10px;border-radius:10px;background:var(--bg-page);"><div class="card-sub">Coordinates</div><strong>${Number(item.latitude).toFixed(5)}, ${Number(item.longitude).toFixed(5)}</strong></div>
        <div style="padding:10px;border-radius:10px;background:var(--bg-page);"><div class="card-sub">Source</div><strong>${esc(item.source)}${item.location_accuracy ? ` (±${Math.round(item.location_accuracy)} m)` : ""}</strong></div>
        <div style="padding:10px;border-radius:10px;background:var(--bg-page);grid-column:1/-1;"><div class="card-sub">Notes</div><strong>${esc(item.notes || "No notes")}</strong></div>
      `;
      const img = $("det-photo");
      if (item.photo) {
        img.src = item.photo.startsWith("data:") ? item.photo : `data:image/jpeg;base64,${item.photo}`;
        img.hidden = false;
      } else {
        img.hidden = true;
      }
      $("det-map-link").href = `/map?lat=${encodeURIComponent(item.latitude)}&lon=${encodeURIComponent(item.longitude)}`;
      $("detail-modal").hidden = false;
    });

    $("det-status-save").addEventListener("click", async () => {
      if (!selectedReport) return;
      const msg = $("det-status-msg");
      msg.hidden = true;
      $("det-status-save").disabled = true;
      try {
        const res = await fetch("/api/incidents", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            id: selectedReport.id,
            action: "update_status",
            status: $("det-status-select").value,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Failed to update status.");
        selectedReport = data.incident;
        allReports = allReports.map((r) => (String(r.id) === String(data.incident.id) ? data.incident : r));
        render();
        msg.textContent = `Status updated to "${data.incident.status}".`;
        msg.className = "banner is-success";
        msg.hidden = false;
      } catch (err) {
        msg.textContent = err.message;
        msg.className = "banner is-error";
        msg.hidden = false;
      } finally {
        $("det-status-save").disabled = false;
      }
    });

    $("open-new-report-btn").addEventListener("click", () => {
      $("nr-err").hidden = true;
      $("nr-form").reset();
      $("nr-label").value = "Pothole";
      $("nr-acc").value = "Not captured via GPS yet";
      nrGpsAccuracy = null;
      nrPhotoDataUrl = null;
      $("nr-photo-wrap").hidden = true;
      $("new-report-modal").hidden = false;
    });
    $("nr-close").addEventListener("click", () => ($("new-report-modal").hidden = true));

    $("nr-gps-btn").addEventListener("click", () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(
        (p) => {
          $("nr-lat").value = p.coords.latitude.toFixed(6);
          $("nr-lon").value = p.coords.longitude.toFixed(6);
          nrGpsAccuracy = Number.isFinite(p.coords.accuracy) ? Math.round(p.coords.accuracy) : null;
          $("nr-acc").value = nrGpsAccuracy ? `±${nrGpsAccuracy} m` : "Captured via GPS";
        },
        () => {
          $("nr-err").textContent = "GPS permission denied or unavailable.";
          $("nr-err").hidden = false;
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });

    $("nr-photo").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        nrPhotoDataUrl = await compressImageFile(file);
        $("nr-photo-img").src = nrPhotoDataUrl;
        $("nr-photo-wrap").hidden = false;
      } catch (err) {
        $("nr-err").textContent = err.message;
        $("nr-err").hidden = false;
      }
    });
    $("nr-photo-clear").addEventListener("click", () => {
      nrPhotoDataUrl = null;
      $("nr-photo").value = "";
      $("nr-photo-wrap").hidden = true;
    });

    $("nr-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      $("nr-err").hidden = true;
      if (!$("nr-confirm").checked) {
        $("nr-err").textContent = "Please confirm the pothole location before saving.";
        $("nr-err").hidden = false;
        return;
      }
      $("nr-submit").disabled = true;
      try {
        const res = await fetch("/api/incidents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            confirmed: true,
            latitude: Number($("nr-lat").value),
            longitude: Number($("nr-lon").value),
            location_accuracy: nrGpsAccuracy,
            label: $("nr-label").value.trim() || "Pothole",
            size_label: $("nr-size").value,
            notes: $("nr-notes").value.trim(),
            source: "user-report",
            photo: nrPhotoDataUrl,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Unable to save report.");
        $("new-report-modal").hidden = true;
        await load();
        $("rep-banner").textContent = `Saved pothole report ${data.incident.id}.`;
        $("rep-banner").className = "banner is-success";
        $("rep-banner").hidden = false;
      } catch (err) {
        $("nr-err").textContent = err.message;
        $("nr-err").hidden = false;
      } finally {
        $("nr-submit").disabled = false;
      }
    });

    $("det-close").addEventListener("click", () => ($("detail-modal").hidden = true));
    $("search-input").addEventListener("input", render);
    $("status-filter").addEventListener("change", render);
    $("refresh-btn").addEventListener("click", load);

    await load();
  
}
