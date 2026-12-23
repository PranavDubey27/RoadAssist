/* RoadAssist cinematic split-R brand intro using SVG mask. Include with a deferred script tag. */
(() => {
  "use strict";
  const options = window.RoadAssistIntroOptions || {};
  if (window.__roadAssistIntroLoaded) return;
  window.__roadAssistIntroLoaded = true;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    if (options.once !== false && sessionStorage.getItem("roadassist-intro-seen")) return;
  } catch {}

  function start() {
    const style = document.createElement("style");
    style.textContent = `
      .ra-intro{
        position:fixed;inset:0;z-index:2147483000;
        display:grid;place-items:center;
        overflow:hidden;background:#050608;color:#f5f6f7;
        opacity:1;transition:opacity .55s cubic-bezier(.22,1,.36,1);
        font-family:Inter,Arial,Helvetica,sans-serif;
        isolation:isolate;
      }
      .ra-intro.ra-out{opacity:0;pointer-events:none}
      .ra-intro-ambient{
        position:absolute;inset:0;pointer-events:none;
        background:
          radial-gradient(ellipse 52% 40% at 50% 48%, rgba(255,255,255,0.08), transparent 72%),
          radial-gradient(ellipse 36% 24% at 50% 50%, rgba(250,204,21,0.05), transparent 75%);
      }
      .ra-intro-stage{
        position:relative;z-index:2;
        width:min(94vw,1120px);
        height:clamp(280px,48vw,460px);
        display:grid;
        place-items:center;
      }
      .ra-r-svg{
        width:clamp(220px,32vw,340px);
        height:auto;
        display:block;
        filter:drop-shadow(0 14px 28px rgba(0,0,0,0.75));
        animation:ra-r-in 1.15s cubic-bezier(.22,1,.36,1) both;
      }
      /* Horizontally centered wordmark placed squarely inside the SVG-masked empty band */
      .ra-word-band{
        position:absolute;
        left:0;right:0;top:50%;
        transform:translateY(-50%);
        display:grid;
        place-items:center;
        pointer-events:none;
        overflow:hidden;
        padding:6px 0;
      }
      .ra-word{
        font-weight:800;
        font-size:clamp(26px,6.8vw,86px);
        letter-spacing:0.18em;
        padding-left:0.18em;
        line-height:1;
        white-space:nowrap;
        background:linear-gradient(100deg,#7a8086 0%,#f5f6f7 22%,#ffffff 48%,#b9bfc6 74%,#626870 100%);
        -webkit-background-clip:text;
        background-clip:text;
        color:transparent;
        animation:ra-word-in 1s .2s cubic-bezier(.22,1,.36,1) both;
      }
      .ra-sweep{
        position:absolute;
        inset:0;
        background:linear-gradient(105deg,transparent 30%,rgba(255,255,255,0.22) 50%,transparent 70%);
        transform:translateX(-120%);
        animation:ra-sweep 2.4s .35s ease-in-out both;
        pointer-events:none;
      }
      .ra-caption{
        position:absolute;
        bottom:clamp(14px,3vw,26px);
        font-size:11px;
        font-weight:600;
        letter-spacing:0.38em;
        padding-left:0.38em;
        text-transform:uppercase;
        color:#9ca3af;
        animation:ra-caption-in .9s .55s both;
      }
      .ra-skip{
        position:fixed;right:24px;bottom:24px;z-index:3;
        background:rgba(255,255,255,0.06);
        color:#f5f6f7;
        border:1px solid rgba(255,255,255,0.24);
        border-radius:999px;
        padding:9px 18px;
        font:600 12.5px Inter,Arial,sans-serif;
        cursor:pointer;
        transition:background-color .2s ease,border-color .2s ease,color .2s ease;
      }
      .ra-skip:hover{
        background:#facc15;
        border-color:#facc15;
        color:#0a0b0e;
      }
      .ra-skip:focus-visible{outline:2px solid #facc15;outline-offset:4px}

      @keyframes ra-r-in{
        from{opacity:0;transform:scale(0.88) translateY(14px)}
        to{opacity:1;transform:scale(1) translateY(0)}
      }
      @keyframes ra-word-in{
        from{opacity:0;letter-spacing:0.28em;filter:blur(6px)}
        to{opacity:1;letter-spacing:0.18em;filter:blur(0)}
      }
      @keyframes ra-sweep{
        0%{transform:translateX(-120%);opacity:0}
        20%{opacity:1}
        80%{opacity:.9}
        100%{transform:translateX(120%);opacity:0}
      }
      @keyframes ra-caption-in{
        from{opacity:0;transform:translateY(6px)}
        to{opacity:0.9;transform:translateY(0)}
      }
      @media(max-width:560px){
        .ra-word{font-size:clamp(22px,7.5vw,38px);letter-spacing:0.12em;padding-left:0.12em}
        .ra-skip{right:16px;bottom:16px}
      }
      @media(prefers-reduced-motion:reduce){
        .ra-intro *{animation:none!important;transition:none!important}
      }
    `;
    document.head.append(style);

    const overlay = document.createElement("div");
    overlay.className = "ra-intro";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "RoadAssist introduction");
    overlay.innerHTML = `
      <div class="ra-intro-ambient" aria-hidden="true"></div>
      <div class="ra-intro-stage">
        <svg class="ra-r-svg" viewBox="0 0 320 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="ra-chrome" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="16%" stop-color="#7c848d"/>
              <stop offset="32%" stop-color="#eef2f6"/>
              <stop offset="48%" stop-color="#1b2026"/>
              <stop offset="62%" stop-color="#ffffff"/>
              <stop offset="78%" stop-color="#6b727a"/>
              <stop offset="92%" stop-color="#e5e9ee"/>
              <stop offset="100%" stop-color="#3c4248"/>
            </linearGradient>
            <linearGradient id="ra-rim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="45%" stop-color="#9ca3af"/>
              <stop offset="55%" stop-color="#facc15" stop-opacity="0.72"/>
              <stop offset="100%" stop-color="#f3f4f6"/>
            </linearGradient>
            <!-- SVG Mask removes a genuine 112px horizontal band (y=144..256) so ROADASSIST sits in clear empty space -->
            <mask id="ra-split-mask">
              <rect x="0" y="0" width="320" height="400" fill="white"/>
              <rect x="0" y="144" width="320" height="112" fill="black"/>
            </mask>
          </defs>
          <g mask="url(#ra-split-mask)">
            <path fill="url(#ra-chrome)" stroke="url(#ra-rim)" stroke-width="2.5"
              d="M54 20 H206 C258 20 288 48 288 96 C288 134 268 162 232 174 L294 380 H224 L170 200 H122 V380 H54 Z
                 M122 76 V138 H194 C216 138 226 126 226 107 C226 88 216 76 194 76 Z"
              fill-rule="evenodd"/>
          </g>
        </svg>

        <div class="ra-word-band">
          <div class="ra-word">ROADASSIST</div>
          <div class="ra-sweep" aria-hidden="true"></div>
        </div>

        <div class="ra-caption">ROAD INTELLIGENCE</div>
      </div>
      <button class="ra-skip" type="button">Skip Intro</button>
    `;

    const previousFocus = document.activeElement;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.append(overlay);
    const skip = overlay.querySelector("button");
    skip.focus({ preventScroll: true });

    let closing = false;
    let timer;
    function close() {
      if (closing) return;
      closing = true;
      clearTimeout(timer);
      try { sessionStorage.setItem("roadassist-intro-seen", "1"); } catch {}
      overlay.classList.add("ra-out");
      document.removeEventListener("keydown", keyHandler);
      setTimeout(() => {
        overlay.remove();
        style.remove();
        document.body.style.overflow = oldOverflow;
        if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
          previousFocus.focus({ preventScroll: true });
        }
      }, 550);
    }

    function keyHandler(event) {
      if (event.key === "Escape") close();
      if (event.key === "Tab") { event.preventDefault(); skip.focus(); }
    }

    skip.addEventListener("click", close);
    document.addEventListener("keydown", keyHandler);
    const duration = Number(options.duration);
    timer = setTimeout(close, Number.isFinite(duration) && duration >= 1500 ? duration : 3200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
