import crypto from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { neon } from "@neondatabase/serverless";
import {
  ensureUsersTable,
  parseCookies,
  setSessionCookie,
  signSession,
} from "./auth.js";

const STATE_COOKIE = "roadassist_oauth_state";
const NEXT_COOKIE = "roadassist_oauth_next";

function getOAuthConfig(request) {
  const clientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();
  const proto = request.headers["x-forwarded-proto"] || "http";
  const host = request.headers["x-forwarded-host"] || request.headers.host || `localhost:${process.env.PORT || 3001}`;
  const fallbackUri = `${proto}://${host}/auth/google/callback`;
  const redirectUri = (process.env.GOOGLE_REDIRECT_URI || "").trim() || fallbackUri;
  return { clientId, clientSecret, redirectUri };
}

function appendCookie(response, cookieStr) {
  const existing = response.getHeader("Set-Cookie");
  if (!existing) {
    response.setHeader("Set-Cookie", [cookieStr]);
  } else if (Array.isArray(existing)) {
    response.setHeader("Set-Cookie", [...existing, cookieStr]);
  } else {
    response.setHeader("Set-Cookie", [existing, cookieStr]);
  }
}

function redirect(response, location) {
  response.statusCode = 302;
  response.setHeader("Location", location);
  response.end();
}

function safeNextPath(raw) {
  if (typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//")) {
    return raw;
  }
  return "/dashboard";
}

async function upsertGoogleUser({ googleId, email, name, picture }) {
  if (!process.env.DATABASE_URL) {
    const err = new Error("DATABASE_URL is not configured.");
    err.code = "DB_NOT_CONFIGURED";
    throw err;
  }

  const sql = neon(process.env.DATABASE_URL);
  await ensureUsersTable(sql);

  const normalizedEmail = email.toLowerCase();
  const displayName = (name || email.split("@")[0]).slice(0, 80);

  // 1. Returning Google user by google_id
  const byGoogle = await sql`
    SELECT id, google_id, email, name, picture, role
    FROM users
    WHERE google_id = ${googleId}
    LIMIT 1
  `;
  if (byGoogle.length) {
    const updated = await sql`
      UPDATE users
      SET name = ${displayName},
          picture = ${picture || byGoogle[0].picture},
          email = ${normalizedEmail},
          updated_at = NOW()
      WHERE id = ${byGoogle[0].id}
      RETURNING id, google_id, email, name, picture, role
    `;
    return updated[0];
  }

  // 2. Existing email account -> safely link google_id without creating duplicates
  const byEmail = await sql`
    SELECT id, google_id, email, name, picture, role
    FROM users
    WHERE LOWER(email) = ${normalizedEmail}
    LIMIT 1
  `;
  if (byEmail.length) {
    const updated = await sql`
      UPDATE users
      SET google_id = ${googleId},
          name = COALESCE(NULLIF(name, ''), ${displayName}),
          picture = COALESCE(${picture || null}, picture),
          updated_at = NOW()
      WHERE id = ${byEmail[0].id}
      RETURNING id, google_id, email, name, picture, role
    `;
    return updated[0];
  }

  // 3. First-time Google user -> create new record
  const newId = `usr-${crypto.randomUUID()}`;
  const inserted = await sql`
    INSERT INTO users (id, google_id, email, name, picture, role)
    VALUES (${newId}, ${googleId}, ${normalizedEmail}, ${displayName}, ${picture || null}, 'operator')
    RETURNING id, google_id, email, name, picture, role
  `;
  return inserted[0];
}

export default async function handler(request, response) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Cache-Control", "no-store");

  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed." });
  }

  const url = new URL(request.url || "/auth/google", "http://localhost");
  const isCallback = url.pathname.endsWith("/callback") || url.searchParams.get("action") === "callback";
  const { clientId, clientSecret, redirectUri } = getOAuthConfig(request);

  if (!clientId || !clientSecret) {
    return redirect(response, "/login?error=google_not_configured");
  }

  const oauth2Client = new OAuth2Client(clientId, clientSecret, redirectUri);
  const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
  const secFlag = isProd ? "; Secure" : "";

  if (!isCallback) {
    const state = crypto.randomBytes(24).toString("hex");
    const nextUrl = safeNextPath(url.searchParams.get("next"));

    appendCookie(
      response,
      `${STATE_COOKIE}=${encodeURIComponent(state)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${secFlag}`
    );
    appendCookie(
      response,
      `${NEXT_COOKIE}=${encodeURIComponent(nextUrl)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${secFlag}`
    );

    const authUrl = oauth2Client.generateAuthUrl({
      access_type: "online",
      scope: ["openid", "email", "profile"],
      state,
      prompt: "select_account",
    });

    return redirect(response, authUrl);
  }

  // OAuth 2.0 Callback
  const oauthError = url.searchParams.get("error");
  if (oauthError) {
    return redirect(response, "/login?error=google_access_denied");
  }

  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  const cookies = parseCookies(request.headers.cookie);
  const storedState = cookies[STATE_COOKIE] || "";
  const nextUrl = safeNextPath(cookies[NEXT_COOKIE]);

  // Clear temporary OAuth cookies
  appendCookie(response, `${STATE_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secFlag}`);
  appendCookie(response, `${NEXT_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secFlag}`);

  const stateBuf = Buffer.from(state);
  const storedBuf = Buffer.from(storedState);
  if (!state || !storedState || stateBuf.length !== storedBuf.length || !crypto.timingSafeEqual(stateBuf, storedBuf)) {
    return redirect(response, "/login?error=oauth_state_mismatch");
  }

  if (!code) {
    return redirect(response, "/login?error=google_missing_code");
  }

  try {
    const { tokens } = await oauth2Client.getToken(code);
    if (!tokens.id_token) {
      return redirect(response, "/login?error=google_missing_token");
    }

    const ticket = await oauth2Client.verifyIdToken({
      idToken: tokens.id_token,
      audience: clientId,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.sub || !payload.email || !payload.email_verified) {
      return redirect(response, "/login?error=google_email_unverified");
    }

    const user = await upsertGoogleUser({
      googleId: payload.sub,
      email: payload.email,
      name: payload.name || payload.email.split("@")[0],
      picture: payload.picture || null,
    });

    const ttlSeconds = 30 * 24 * 3600;
    const sessionToken = signSession({
      sub: user.id,
      email: user.email,
      name: user.name,
      picture: user.picture || null,
      googleId: user.google_id || payload.sub,
      role: user.role || "operator",
      exp: Date.now() + ttlSeconds * 1000,
    });

    setSessionCookie(response, sessionToken, ttlSeconds);
    return redirect(response, nextUrl);
  } catch (err) {
    console.error("Google OAuth callback failed:", err?.message || err);
    if (err?.code === "DB_NOT_CONFIGURED") {
      return redirect(response, "/login?error=db_not_configured");
    }
    return redirect(response, "/login?error=google_auth_failed");
  }
}
