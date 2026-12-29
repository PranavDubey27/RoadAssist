import { initProtectedShell, esc } from "/roadassist/assets/shell.js";

export async function mount(pageRoot, signal) {


    const raPageRoot = pageRoot;
    const $ = (id) => raPageRoot.querySelector("#" + CSS.escape(id));
    const auth = await initProtectedShell({ isCurrent: () => !signal.aborted, activeRoute: "/inbox", pageTitle: "Contact Inbox" });

    const banner = $("inbox-banner");
    const isAdmin = String(auth.user?.role || "").toLowerCase() === "admin";
    if (!isAdmin) {
      banner.textContent = "Access denied: Administrator privileges (role = 'admin') are required to view contact messages.";
      banner.className = "banner is-error";
      banner.hidden = false;
    } else {
      $("inbox-admin-area").hidden = false;
      const PAGE_SIZE = 20;
      let offset = 0;
      let messages = [];
      let total = 0;

      function statusBadge(s) {
        if (s === "resolved") return `<span class="badge resolved">Resolved</span>`;
        if (s === "read") return `<span class="badge read">Read</span>`;
        return `<span class="badge new">New</span>`;
      }

      function render() {
        $("inbox-count").textContent = `${total} total message(s)`;
        const list = $("messages-list");
        if (!messages.length) {
          list.innerHTML = `<div class="card empty-state">No contact messages found for this filter.</div>`;
          $("load-more-btn").hidden = true;
          return;
        }
        list.innerHTML = messages
          .map(
            (m) => `
          <article class="card" style="display:grid;gap:12px;">
            <div class="card-head" style="margin-bottom:0;">
              <div>
                <h3 style="margin:0;font-size:15.5px;">${esc(m.name)} <span class="card-sub" style="font-weight:500;">&lt;${esc(m.email)}&gt;</span></h3>
                <div class="card-sub">${esc(new Date(m.created_at).toLocaleString())}</div>
              </div>
              ${statusBadge(m.status)}
            </div>
            <p style="margin:0;font-size:14px;line-height:1.6;white-space:pre-wrap;color:var(--text-ink);">${esc(m.message)}</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:4px;">
              ${m.status === "new" ? `<button class="btn act-btn" data-id="${esc(m.id)}" data-status="read" type="button" style="min-height:34px;padding:0 12px;">Mark as Read</button>` : ""}
              ${m.status !== "resolved" ? `<button class="btn btn-dark act-btn" data-id="${esc(m.id)}" data-status="resolved" type="button" style="min-height:34px;padding:0 12px;">Resolve</button>` : `<button class="btn act-btn" data-id="${esc(m.id)}" data-status="new" type="button" style="min-height:34px;padding:0 12px;">Reopen</button>`}
              <a class="btn" href="mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Re: RoadAssist Inquiry")}" style="min-height:34px;padding:0 12px;">Reply by Email</a>
            </div>
          </article>`
          )
          .join("");
        $("load-more-btn").hidden = messages.length >= total;
      }

      async function fetchMessages(append = false) {
        if (!append) offset = 0;
        const status = $("status-filter").value;
        try {
          const res = await fetch(
            `/api/contact?status=${encodeURIComponent(status)}&limit=${PAGE_SIZE}&offset=${offset}`,
            { credentials: "same-origin" }
          );
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || "Unable to load inbox.");
          total = data.total || 0;
          messages = append ? [...messages, ...(data.messages || [])] : data.messages || [];
          offset = messages.length;
          banner.hidden = true;
          render();
        } catch (err) {
          banner.textContent = err.message;
          banner.className = "banner is-error";
          banner.hidden = false;
        }
      }

      raPageRoot.addEventListener("click", async (e) => {
        const btn = e.target.closest(".act-btn");
        if (!btn) return;
        btn.disabled = true;
        try {
          const res = await fetch("/api/contact", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ id: btn.dataset.id, status: btn.dataset.status }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || "Failed to update status.");
          messages = messages.map((m) => (m.id === data.message.id ? data.message : m));
          render();
        } catch (err) {
          banner.textContent = err.message;
          banner.className = "banner is-error";
          banner.hidden = false;
        } finally {
          btn.disabled = false;
        }
      });

      $("status-filter").addEventListener("change", () => fetchMessages(false));
      $("refresh-btn").addEventListener("click", () => fetchMessages(false));
      $("load-more-btn").addEventListener("click", () => fetchMessages(true));
      await fetchMessages(false);
    }
  
}
