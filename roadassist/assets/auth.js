const $ = (id) => document.getElementById(id);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
let mode = "login";

function getSafeNextUrl() {
  const params = new URLSearchParams(window.location.search);
  const next = params.get("next");
  if (next && next.startsWith("/") && !next.startsWith("//")) {
    return next;
  }
  return "/dashboard";
}

function showError(msg) {
  const el = $("auth-error");
  if (!el) return;
  if (!msg) {
    el.hidden = true;
    el.textContent = "";
  } else {
    el.textContent = msg;
    el.hidden = false;
  }
}

function setMode(nextMode) {
  mode = nextMode;
  const isRegister = mode === "register";
  $("tab-login").setAttribute("aria-selected", String(!isRegister));
  $("tab-register").setAttribute("aria-selected", String(isRegister));
  $("name-field").hidden = !isRegister;
  $("auth-heading").textContent = isRegister ? "Create an account" : "Welcome back";
  $("auth-subheading").textContent = isRegister
    ? "Register an operator account to manage RoadAssist pothole reports."
    : "Sign in to access the RoadAssist safety dashboard and pothole reports.";
  $("auth-submit-label").textContent = isRegister ? "Create Account & Continue" : "Sign In to Dashboard";
  $("auth-password").setAttribute("autocomplete", isRegister ? "new-password" : "current-password");
  showError("");
}

async function checkExistingSession() {
  try {
    const res = await fetch("/api/auth?action=me", { credentials: "same-origin" });
    if (res.ok) {
      window.location.replace(getSafeNextUrl());
    }
  } catch {
    // Stay on login page
  }
}

const googleBtn = $("google-login-btn");
if (googleBtn) {
  googleBtn.href = `/auth/google?next=${encodeURIComponent(getSafeNextUrl())}`;
}

const oauthErrorMap = {
  google_not_configured: "Google Sign-In is not configured yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.",
  google_access_denied: "Google Sign-In was cancelled.",
  oauth_state_mismatch: "Security check failed (OAuth state mismatch). Please try again.",
  google_missing_code: "Google did not return an authorization code.",
  google_missing_token: "Google did not return an ID token.",
  google_email_unverified: "Your Google account email is not verified.",
  db_not_configured: "DATABASE_URL is not configured in .env.",
  google_auth_failed: "Google Sign-In failed. Please check your OAuth credentials and try again.",
};

const urlErr = new URLSearchParams(window.location.search).get("error");
if (urlErr && oauthErrorMap[urlErr]) {
  showError(oauthErrorMap[urlErr]);
}

$("tab-login")?.addEventListener("click", () => setMode("login"));
$("tab-register")?.addEventListener("click", () => setMode("register"));

$("pw-toggle")?.addEventListener("click", () => {
  const input = $("auth-password");
  const btn = $("pw-toggle");
  const isHidden = input.type === "password";
  input.type = isHidden ? "text" : "password";
  btn.setAttribute("aria-pressed", String(isHidden));
  btn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
});

$("auth-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  showError("");

  const name = $("auth-name").value.trim();
  const email = $("auth-email").value.trim();
  const password = $("auth-password").value;
  const remember = $("auth-remember").checked;

  if (mode === "register" && name.length < 2) {
    showError("Please enter your full name (at least 2 characters).");
    $("auth-name").focus();
    return;
  }
  if (!EMAIL_RE.test(email)) {
    showError("Please enter a valid email address.");
    $("auth-email").focus();
    return;
  }
  if (password.length < 8) {
    showError("Password must be at least 8 characters long.");
    $("auth-password").focus();
    return;
  }

  const submitBtn = $("auth-submit");
  const submitLabel = $("auth-submit-label");
  const prevLabel = submitLabel.textContent;
  submitBtn.disabled = true;
  submitLabel.textContent = mode === "register" ? "Creating account…" : "Signing in…";

  try {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ action: mode, name, email, password, remember }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showError(data.error || "Authentication failed. Please check your credentials.");
      submitBtn.disabled = false;
      submitLabel.textContent = prevLabel;
      return;
    }
    window.location.assign(getSafeNextUrl());
  } catch {
    showError("Unable to reach the authentication server. Please try again.");
    submitBtn.disabled = false;
    submitLabel.textContent = prevLabel;
  }
});

checkExistingSession();
