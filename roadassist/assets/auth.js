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

function clearFieldErrors() {
  for (const id of ["auth-name", "auth-email", "auth-password"]) {
    const field = $(id);
    if (!field) continue;
    field.classList.remove("is-invalid");
    field.removeAttribute("aria-invalid");
  }
}

function markFieldInvalid(id) {
  const field = $(id);
  if (!field) return;
  field.classList.add("is-invalid");
  field.setAttribute("aria-invalid", "true");
}

function showError(msg, { allowSwitchToLogin = false, focusBanner = false } = {}) {
  const el = $("auth-error");
  const textEl = $("auth-error-text");
  const switchBtn = $("auth-error-switch");
  if (!el || !textEl) return;

  if (!msg) {
    el.hidden = true;
    textEl.textContent = "";
    if (switchBtn) switchBtn.hidden = true;
    return;
  }

  textEl.textContent = msg;
  if (switchBtn) {
    switchBtn.hidden = !allowSwitchToLogin;
  }
  el.hidden = false;
  if (focusBanner) {
    el.focus({ preventScroll: true });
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
  clearFieldErrors();
  showError("");
}

function getFriendlyAuthError(status, serverError, currentMode) {
  const raw = typeof serverError === "string" ? serverError.trim() : "";

  if (status === 409) {
    return {
      message: "An account with this email already exists. Please sign in instead or use a different email.",
      allowSwitchToLogin: currentMode === "register",
      invalidField: "auth-email",
    };
  }
  if (status === 401) {
    if (raw.toLowerCase().includes("google")) {
      return {
        message: "This account is linked to Google Sign-In. Click \"Continue with Google\" below to sign in.",
        allowSwitchToLogin: false,
      };
    }
    return {
      message: raw || "Incorrect email or password. Please check your details and try again.",
      allowSwitchToLogin: false,
      invalidField: "auth-password",
    };
  }
  if (status >= 500) {
    return {
      message:
        currentMode === "register"
          ? "We couldn't create your account right now due to a server issue. Please try again in a moment."
          : "We couldn't sign you in right now due to a server issue. Please try again in a moment.",
      allowSwitchToLogin: false,
    };
  }
  return {
    message: raw || "Authentication failed. Please check your details and try again.",
    allowSwitchToLogin: false,
  };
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
  google_not_configured: "Google Sign-In is not configured yet. Please sign in with email and password or configure Google OAuth in .env.",
  google_access_denied: "Google Sign-In was cancelled. You can try again or sign in with email and password.",
  oauth_state_mismatch: "Security check failed (OAuth state mismatch). Please try signing in again.",
  google_missing_code: "Google did not return an authorization code. Please try again.",
  google_missing_token: "Google did not return an ID token. Please try again.",
  google_email_unverified: "Your Google account email is not verified. Please verify it with Google or use email login.",
  db_not_configured: "Database connection is not configured yet. Set DATABASE_URL in .env.",
  google_auth_failed: "Google Sign-In failed. Please check your OAuth credentials and try again.",
};

const urlErr = new URLSearchParams(window.location.search).get("error");
if (urlErr && oauthErrorMap[urlErr]) {
  showError(oauthErrorMap[urlErr]);
}

$("tab-login")?.addEventListener("click", () => setMode("login"));
$("tab-register")?.addEventListener("click", () => setMode("register"));

$("auth-error-close")?.addEventListener("click", () => showError(""));
$("auth-error-switch")?.addEventListener("click", () => {
  setMode("login");
  $("auth-password")?.focus();
});

for (const id of ["auth-name", "auth-email", "auth-password"]) {
  $(id)?.addEventListener("input", () => {
    const field = $(id);
    field?.classList.remove("is-invalid");
    field?.removeAttribute("aria-invalid");
  });
}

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
  clearFieldErrors();
  showError("");

  const name = $("auth-name").value.trim();
  const email = $("auth-email").value.trim();
  const password = $("auth-password").value;
  const remember = $("auth-remember").checked;

  if (mode === "register" && name.length < 2) {
    markFieldInvalid("auth-name");
    showError("Please enter your full name (at least 2 characters).");
    $("auth-name").focus();
    return;
  }
  if (!EMAIL_RE.test(email)) {
    markFieldInvalid("auth-email");
    showError("Please enter a valid email address.");
    $("auth-email").focus();
    return;
  }
  if (password.length < 8) {
    markFieldInvalid("auth-password");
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
      const friendly = getFriendlyAuthError(res.status, data.error, mode);
      if (friendly.invalidField) {
        markFieldInvalid(friendly.invalidField);
      }
      showError(friendly.message, {
        allowSwitchToLogin: friendly.allowSwitchToLogin,
        focusBanner: true,
      });
      submitBtn.disabled = false;
      submitLabel.textContent = prevLabel;
      return;
    }
    window.location.assign(getSafeNextUrl());
  } catch {
    showError("Unable to reach the authentication server. Please check your connection and try again.", {
      focusBanner: true,
    });
    submitBtn.disabled = false;
    submitLabel.textContent = prevLabel;
  }
});

checkExistingSession();
