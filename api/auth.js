import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";

const COOKIE_NAME = "roadassist_session";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const API_DIR = import.meta.url ? path.dirname(fileURLToPath(import.meta.url)) : process.cwd();
const LOCAL_USERS_FILE = path.join(path.dirname(API_DIR), ".roadassist-local-users.json");

function getAuthSecret() {
  const secret = process.env.SESSION_SECRET || process.env.AUTH_SECRET;
  if (secret && secret.length >= 16) {
    return secret;
  }
  // Fallback ephemeral secret for local development when SESSION_SECRET/AUTH_SECRET is not set
  if (!globalThis.__roadassistEphemeralSecret) {
    globalThis.__roadassistEphemeralSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalThis.__roadassistEphemeralSecret;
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
      if (size > 64 * 1024) {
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

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const parts = String(storedHash || "").split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function signSession(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getAuthSecret())
    .update(data)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (!payload || typeof payload.exp !== "number" || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== "string") return cookies;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    cookies[key] = val;
  }
  return cookies;
}

export function setSessionCookie(response, token, maxAgeSeconds) {
  const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isProd) parts.push("Secure");
  response.setHeader("Set-Cookie", parts.join("; "));
}

function clearSessionCookie(response) {
  const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
  const parts = [
    `${COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isProd) parts.push("Secure");
  response.setHeader("Set-Cookie", parts.join("; "));
}

function readLocalUsers() {
  try {
    if (!fs.existsSync(LOCAL_USERS_FILE)) return [];
    const raw = fs.readFileSync(LOCAL_USERS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalUsers(users) {
  fs.writeFileSync(LOCAL_USERS_FILE, JSON.stringify(users, null, 2), "utf8");
}

let usersSchemaReady = false;

export async function ensureUsersTable(sql) {
  if (usersSchemaReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      google_id TEXT UNIQUE,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT,
      picture TEXT,
      role TEXT NOT NULL DEFAULT 'operator',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id TEXT UNIQUE`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS picture TEXT`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`;
  await sql`ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL`;
  await sql`CREATE INDEX IF NOT EXISTS idx_users_email ON users (LOWER(email))`;
  await sql`CREATE INDEX IF NOT EXISTS idx_users_google_id ON users (google_id)`;
  usersSchemaReady = true;
}

async function findUserByEmail(email) {
  const normalized = email.toLowerCase();
  if (process.env.DATABASE_URL) {
    const sql = neon(process.env.DATABASE_URL);
    await ensureUsersTable(sql);
    const rows = await sql`
      SELECT id, email, name, password_hash, role, created_at
      FROM users
      WHERE LOWER(email) = ${normalized}
      LIMIT 1
    `;
    return rows[0] || null;
  }
  const users = readLocalUsers();
  return users.find((u) => String(u.email).toLowerCase() === normalized) || null;
}

async function createUser({ email, name, password }) {
  const normalized = email.toLowerCase();
  const id = `usr-${crypto.randomUUID()}`;
  const password_hash = hashPassword(password);
  const role = "operator";

  if (process.env.DATABASE_URL) {
    const sql = neon(process.env.DATABASE_URL);
    await ensureUsersTable(sql);
    const rows = await sql`
      INSERT INTO users (id, email, name, password_hash, role)
      VALUES (${id}, ${normalized}, ${name}, ${password_hash}, ${role})
      RETURNING id, email, name, role, created_at
    `;
    return rows[0];
  }

  const users = readLocalUsers();
  if (users.some((u) => String(u.email).toLowerCase() === normalized)) {
    const err = new Error("DUPLICATE_EMAIL");
    err.code = "23505";
    throw err;
  }
  const user = {
    id,
    email: normalized,
    name,
    password_hash,
    role,
    created_at: new Date().toISOString(),
  };
  users.push(user);
  writeLocalUsers(users);
  return { id: user.id, email: user.email, name: user.name, role: user.role, created_at: user.created_at };
}

export default async function handler(request, response) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Cache-Control", "no-store");

  const url = new URL(request.url || "/api/auth", "http://localhost");
  const queryAction = url.searchParams.get("action") || "";
  const mode = process.env.DATABASE_URL ? "neon" : "local-demo";

  if (request.method === "GET") {
    const cookies = parseCookies(request.headers.cookie);
    const session = verifySessionToken(cookies[COOKIE_NAME]);
    if (!session) {
      return response.status(401).json({ authenticated: false, error: "Not authenticated." });
    }
    let liveRole = session.role || "operator";
    let liveName = session.name;
    let livePicture = session.picture || null;
    if (process.env.DATABASE_URL) {
      try {
        const sql = neon(process.env.DATABASE_URL);
        await ensureUsersTable(sql);
        const rows = await sql`
          SELECT name, picture, role
          FROM users
          WHERE id = ${String(session.sub)}
          LIMIT 1
        `;
        if (rows.length) {
          liveRole = rows[0].role || "operator";
          liveName = rows[0].name || liveName;
          livePicture = rows[0].picture || livePicture;
        }
      } catch {
        // Keep signed session fields if DB read transiently fails
      }
    }
    return response.status(200).json({
      authenticated: true,
      mode,
      user: {
        id: session.sub,
        email: session.email,
        name: liveName,
        picture: livePicture,
        googleConnected: Boolean(session.googleId),
        role: liveRole,
      },
    });
  }

  if (request.method !== "POST") {
    response.setHeader("Allow", "GET, POST");
    return response.status(405).json({ error: "Method not allowed." });
  }

  let body = {};
  try {
    body = await parseJsonBody(request);
  } catch {
    return response.status(400).json({ error: "Invalid JSON request body." });
  }

  const action = String(body.action || queryAction || "login").toLowerCase();

  if (action === "logout") {
    clearSessionCookie(response);
    return response.status(200).json({ ok: true });
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const remember = Boolean(body.remember);

  if (!EMAIL_RE.test(email)) {
    return response.status(400).json({ error: "Please enter a valid email address." });
  }
  if (password.length < 8) {
    return response.status(400).json({ error: "Password must be at least 8 characters long." });
  }

  if (action === "register") {
    const rawName = typeof body.name === "string" ? body.name.trim() : "";
    const name = rawName || email.split("@")[0];
    try {
      const existing = await findUserByEmail(email);
      if (existing) {
        return response.status(409).json({ error: "An account with this email already exists." });
      }
      const user = await createUser({ email, name: name.slice(0, 80), password });
      const ttlSeconds = remember ? 30 * 24 * 3600 : 24 * 3600;
      const token = signSession({
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        exp: Date.now() + ttlSeconds * 1000,
      });
      setSessionCookie(response, token, ttlSeconds);
      return response.status(201).json({
        ok: true,
        mode,
        user: { id: user.id, email: user.email, name: user.name, role: user.role },
      });
    } catch (err) {
      if (err?.code === "23505" || err?.message === "DUPLICATE_EMAIL") {
        return response.status(409).json({ error: "An account with this email already exists." });
      }
      console.error("Auth register failed:", err?.message || err);
      return response.status(500).json({ error: "Unable to create account right now." });
    }
  }

  if (action === "login") {
    try {
      const user = await findUserByEmail(email);
      if (!user) {
        return response.status(401).json({ error: "Invalid email or password." });
      }
      if (!user.password_hash) {
        return response.status(401).json({
          error: "This account uses Google Sign-In. Please click Continue with Google.",
        });
      }
      if (!verifyPassword(password, user.password_hash)) {
        return response.status(401).json({ error: "Invalid email or password." });
      }
      const ttlSeconds = remember ? 30 * 24 * 3600 : 24 * 3600;
      const token = signSession({
        sub: user.id,
        email: user.email,
        name: user.name,
        picture: user.picture || null,
        googleId: user.google_id || null,
        role: user.role || "operator",
        exp: Date.now() + ttlSeconds * 1000,
      });
      setSessionCookie(response, token, ttlSeconds);
      return response.status(200).json({
        ok: true,
        mode,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          picture: user.picture || null,
          role: user.role || "operator",
        },
      });
    } catch (err) {
      console.error("Auth login failed:", err?.message || err);
      return response.status(500).json({ error: "Authentication service unavailable." });
    }
  }

  return response.status(400).json({ error: "Unsupported auth action." });
}
