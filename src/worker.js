import incidentsHandler from "../api/incidents.js";
import authHandler, { parseCookies, verifySessionToken } from "../api/auth.js";
import googleAuthHandler from "../api/google-auth.js";
import contactHandler from "../api/contact.js";

const ROUTE_MAP = new Map([
  ["/", "/index.html"],
  ["/login", "/login.html"],
  ["/dashboard", "/dashboard.html"],
  ["/detection", "/detection.html"],
  ["/camera", "/camera.html"],
  ["/map", "/map.html"],
  ["/scanner", "/scanner.html"],
  ["/reports", "/reports.html"],
  ["/alerts", "/alerts.html"],
  ["/analytics", "/analytics.html"],
  ["/settings", "/settings.html"],
  ["/about", "/about.html"],
  ["/contact", "/contact.html"],
  ["/faq", "/faq.html"],
  ["/privacy", "/privacy.html"],
  ["/inbox", "/inbox.html"],
]);

const PROTECTED_PAGES = new Set([
  "/dashboard.html",
  "/detection.html",
  "/camera.html",
  "/map.html",
  "/scanner.html",
  "/reports.html",
  "/alerts.html",
  "/analytics.html",
  "/settings.html",
  "/inbox.html",
]);

function syncEnvBindings(env, url) {
  const keys = [
    "DATABASE_URL",
    "AUTH_SECRET",
    "SESSION_SECRET",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "GOOGLE_REDIRECT_URI",
  ];
  for (const k of keys) {
    if (typeof env?.[k] === "string" && env[k].length > 0) {
      process.env[k] = env[k];
    }
  }
  // Treat HTTPS requests as production for Secure session cookies
  if (url.protocol === "https:") {
    process.env.VERCEL = "1";
  } else {
    delete process.env.VERCEL;
  }
}

async function runNodeHandler(handler, request) {
  const headersObj = {};
  request.headers.forEach((value, key) => {
    headersObj[key.toLowerCase()] = value;
  });

  let bodyText = undefined;
  if (!["GET", "HEAD"].includes(request.method)) {
    bodyText = await request.text();
  }

  const reqAdapter = {
    method: request.method,
    url: request.url,
    headers: headersObj,
    body: bodyText,
    socket: {
      remoteAddress: headersObj["cf-connecting-ip"] || "unknown",
    },
  };

  let statusCode = 200;
  const outHeaders = new Headers();
  let responseBody = null;

  const resAdapter = {
    get statusCode() {
      return statusCode;
    },
    set statusCode(code) {
      statusCode = Number(code) || 200;
    },
    setHeader(name, value) {
      if (Array.isArray(value)) {
        outHeaders.delete(name);
        for (const v of value) outHeaders.append(name, String(v));
      } else {
        outHeaders.set(name, String(value));
      }
    },
    getHeader(name) {
      if (name.toLowerCase() === "set-cookie") {
        const list = outHeaders.getSetCookie?.() || [];
        return list.length ? list : undefined;
      }
      return outHeaders.get(name) ?? undefined;
    },
    status(code) {
      statusCode = Number(code) || 200;
      return resAdapter;
    },
    json(obj) {
      if (!outHeaders.has("Content-Type")) {
        outHeaders.set("Content-Type", "application/json; charset=utf-8");
      }
      responseBody = JSON.stringify(obj);
      return resAdapter;
    },
    end(chunk) {
      if (chunk !== undefined) {
        responseBody = typeof chunk === "string" ? chunk : String(chunk);
      }
      return resAdapter;
    },
  };

  await handler(reqAdapter, resAdapter);
  return new Response(responseBody, { status: statusCode, headers: outHeaders });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    syncEnvBindings(env, url);

    const rawPathname = decodeURIComponent(url.pathname);
    const cleanPath = rawPathname.length > 1 && rawPathname.endsWith("/")
      ? rawPathname.slice(0, -1)
      : rawPathname;

    if (cleanPath === "/api/incidents") {
      return runNodeHandler(incidentsHandler, request);
    }
    if (cleanPath === "/api/auth") {
      return runNodeHandler(authHandler, request);
    }
    if (cleanPath === "/api/contact") {
      return runNodeHandler(contactHandler, request);
    }
    if (
      cleanPath === "/auth/google" ||
      cleanPath === "/auth/google/callback" ||
      cleanPath === "/api/google-auth"
    ) {
      return runNodeHandler(googleAuthHandler, request);
    }

    const mapped = ROUTE_MAP.get(cleanPath) || cleanPath;

    if (PROTECTED_PAGES.has(mapped)) {
      const cookies = parseCookies(request.headers.get("cookie") || "");
      const session = verifySessionToken(cookies.roadassist_session);
      if (!session) {
        const loginUrl = new URL(`/login?next=${encodeURIComponent(cleanPath + url.search)}`, url.origin);
        return Response.redirect(loginUrl.toString(), 302);
      }
    }

    const assetUrl = new URL(mapped + url.search, url.origin);
    const assetResponse = await env.ASSETS.fetch(new Request(assetUrl.toString(), request));

    if (assetResponse.status === 200 && mapped.startsWith("/roadassist/assets/")) {
      const isImmutable = /^\/roadassist\/assets\/(models|vendor|samples)\//.test(mapped);
      if (isImmutable) {
        const headers = new Headers(assetResponse.headers);
        headers.set("Cache-Control", "public, max-age=31536000, immutable");
        return new Response(assetResponse.body, { status: assetResponse.status, headers });
      }
    }

    return assetResponse;
  },
};
