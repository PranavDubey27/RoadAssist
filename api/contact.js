import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { ensureUsersTable, parseCookies, verifySessionToken } from "./auth.js";

const COOKIE_NAME = "roadassist_session";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_STATUSES = new Set(["new", "read", "resolved"]);

// Simple in-memory rate limiter for public contact submissions (per IP hash)
const rateBuckets = new Map();
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;

let contactSchemaReady = false;

export async function ensureContactTable(sql) {
  if (contactSchemaReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL CHECK (char_length(name) <= 100),
      email TEXT NOT NULL CHECK (char_length(email) <= 160),
      message TEXT NOT NULL CHECK (char_length(message) <= 2000),
      status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'resolved')),
      ip_hash TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_contact_messages_status_created
      ON contact_messages (status, created_at DESC)
  `;
  contactSchemaReady = true;
}

function parseJsonBody(request) {
  if (request.body && typeof request.body === "object") {
    return Promise.resolve(request.body);
  }
  if (typeof request.body === "string") {
    try {
      return Promise.resolve(JSON.parse(request.body));
    } catch {
      return Promise.reject(new Error("INVALID_JSON"));
    }
  }
  return new Promise((resolve, reject) => {
    let raw = "";
    let size = 0;
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > 32 * 1024) {
        reject(new Error("PAYLOAD_TOO_LARGE"));
        request.destroy();
        return;
      }
      raw += chunk;
    });
    request.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("INVALID_JSON"));
      }
    });
    request.on("error", () => reject(new Error("READ_ERROR")));
  });
}

function getClientIpHash(request) {
  const fwd = String(request.headers["x-forwarded-for"] || "").split(",")[0].trim();
  const ip = fwd || request.socket?.remoteAddress || "unknown";
  return crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
}

function isRateLimited(ipHash) {
  const now = Date.now();
  const bucket = (rateBuckets.get(ipHash) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (bucket.length >= RATE_MAX) {
    rateBuckets.set(ipHash, bucket);
    return true;
  }
  bucket.push(now);
  rateBuckets.set(ipHash, bucket);
  return false;
}

async function requireAdmin(request, sql) {
  const cookies = parseCookies(request.headers.cookie);
  const session = verifySessionToken(cookies[COOKIE_NAME]);
  if (!session?.sub) {
    return { ok: false, status: 401, error: "Authentication required." };
  }
  await ensureUsersTable(sql);
  const rows = await sql`
    SELECT id, role
    FROM users
    WHERE id = ${String(session.sub)}
    LIMIT 1
  `;
  const role = String(rows[0]?.role || "").toLowerCase();
  if (!rows.length || role !== "admin") {
    return { ok: false, status: 403, error: "Admin access required." };
  }
  return { ok: true, userId: rows[0].id };
}

export default async function handler(request, response) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Cache-Control", "no-store");

  if (!["GET", "POST", "PATCH"].includes(request.method)) {
    response.setHeader("Allow", "GET, POST, PATCH");
    return response.status(405).json({ error: "Method not allowed." });
  }

  const dbUrl = (process.env.DATABASE_URL || "").trim();
  if (!dbUrl || !/^postgres(?:ql)?:\/\//i.test(dbUrl)) {
    return response.status(503).json({
      error: "Database is not configured. Set DATABASE_URL in .env.",
      code: "DB_NOT_CONFIGURED",
    });
  }

  const sql = neon(dbUrl);
  try {
    await ensureContactTable(sql);
  } catch (err) {
    console.error("Contact table init failed:", err?.message || err);
    return response.status(503).json({
      error: "Could not connect to Neon PostgreSQL.",
      code: "DB_CONNECTION_FAILED",
    });
  }

  // Public contact message submission with spam protection + rate limiting
  if (request.method === "POST") {
    let body;
    try {
      body = await parseJsonBody(request);
    } catch {
      return response.status(400).json({ error: "Invalid request payload." });
    }

    // Honeypot field: silently accept bots without storing spam
    if (typeof body.website === "string" && body.website.trim().length > 0) {
      return response.status(201).json({ ok: true, id: "received" });
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (name.length < 2 || name.length > 100) {
      return response.status(400).json({ error: "Please enter your name (2–100 characters)." });
    }
    if (!EMAIL_RE.test(email) || email.length > 160) {
      return response.status(400).json({ error: "Please enter a valid email address." });
    }
    if (message.length < 10 || message.length > 2000) {
      return response.status(400).json({ error: "Message must be between 10 and 2000 characters." });
    }

    const ipHash = getClientIpHash(request);
    if (isRateLimited(ipHash)) {
      return response.status(429).json({
        error: "Too many messages sent recently. Please wait a few minutes and try again.",
      });
    }

    const id = `msg-${crypto.randomUUID()}`;
    try {
      const inserted = await sql`
        INSERT INTO contact_messages (id, name, email, message, status, ip_hash)
        VALUES (${id}, ${name}, ${email}, ${message}, 'new', ${ipHash})
        RETURNING id, status, created_at
      `;
      return response.status(201).json({ ok: true, message: inserted[0] });
    } catch (err) {
      console.error("Contact insert failed:", err?.message || err);
      return response.status(503).json({ error: "Unable to save your message right now." });
    }
  }

  // Admin-only inbox retrieval
  if (request.method === "GET") {
    const auth = await requireAdmin(request, sql);
    if (!auth.ok) {
      return response.status(auth.status).json({ error: auth.error });
    }

    const url = new URL(request.url || "/api/contact", "http://localhost");
    const statusParam = (url.searchParams.get("status") || "all").toLowerCase();
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 25));
    const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);

    try {
      const rows = ALLOWED_STATUSES.has(statusParam)
        ? await sql`
            SELECT id, name, email, message, status, created_at, updated_at
            FROM contact_messages
            WHERE status = ${statusParam}
            ORDER BY created_at DESC
            LIMIT ${limit} OFFSET ${offset}
          `
        : await sql`
            SELECT id, name, email, message, status, created_at, updated_at
            FROM contact_messages
            ORDER BY created_at DESC
            LIMIT ${limit} OFFSET ${offset}
          `;

      const countRows = ALLOWED_STATUSES.has(statusParam)
        ? await sql`SELECT COUNT(*)::int AS total FROM contact_messages WHERE status = ${statusParam}`
        : await sql`SELECT COUNT(*)::int AS total FROM contact_messages`;

      return response.status(200).json({
        messages: rows,
        total: countRows[0]?.total || 0,
        limit,
        offset,
      });
    } catch (err) {
      console.error("Inbox query failed:", err?.message || err);
      return response.status(503).json({ error: "Could not load contact messages." });
    }
  }

  // Admin-only status update (Mark as Read, Resolve, Reopen)
  if (request.method === "PATCH") {
    const auth = await requireAdmin(request, sql);
    if (!auth.ok) {
      return response.status(auth.status).json({ error: auth.error });
    }

    let body;
    try {
      body = await parseJsonBody(request);
    } catch {
      return response.status(400).json({ error: "Invalid JSON body." });
    }

    const id = typeof body.id === "string" ? body.id.trim() : "";
    const status = typeof body.status === "string" ? body.status.trim().toLowerCase() : "";
    if (!id) {
      return response.status(400).json({ error: "Message ID is required." });
    }
    if (!ALLOWED_STATUSES.has(status)) {
      return response.status(400).json({ error: "Status must be new, read, or resolved." });
    }

    try {
      const updated = await sql`
        UPDATE contact_messages
        SET status = ${status}, updated_at = NOW()
        WHERE id = ${id}
        RETURNING id, name, email, message, status, created_at, updated_at
      `;
      if (!updated.length) {
        return response.status(404).json({ error: "Message not found." });
      }
      return response.status(200).json({ ok: true, message: updated[0] });
    } catch (err) {
      console.error("Inbox status update failed:", err?.message || err);
      return response.status(503).json({ error: "Could not update message status." });
    }
  }
}
