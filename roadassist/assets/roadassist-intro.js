/* Chrome Split introduction with a masked RoadAssist wordmark. */
(() => {
  'use strict';
  const options = window.RoadAssistIntroOptions || {};
  if (window.__roadAssistIntroLoaded) return;
  window.__roadAssistIntroLoaded = true;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const key = 'roadassist-intro-chrome-split-seen';
  const replay = new URLSearchParams(location.search).get('intro') === '1';
  try { if (!replay && options.once !== false && sessionStorage.getItem(key)) return; } catch {}

  function start() {
    const style = document.createElement('style');
    style.textContent = `
      .ra-intro{position:fixed;inset:0;z-index:2147483000;overflow:hidden;background:#0b0e0f;color:#f5f6f7;isolation:isolate;opacity:1;transition:opacity 150ms ease}
      .ra-intro.ra-out{opacity:0;pointer-events:none}
      .ra-intro-art{position:absolute;left:50%;top:50%;width:max(100vw,177.7778vh);aspect-ratio:16/9;transform:translate(-50%,-50%);container-type:inline-size}
      .ra-intro-art picture,.ra-intro-art img{display:block;width:100%;height:100%}
      .ra-intro-word{position:absolute;left:50%;top:49.5%;transform:translate(-50%,-50%);margin:0;white-space:nowrap;font:900 6.05cqw/1 'Segoe UI',Arial,sans-serif;letter-spacing:.14em;color:#d7dfe1;isolation:isolate;cursor:default}
      .ra-intro-word-text,.ra-intro-word-light{display:block;background-image:linear-gradient(165deg,#f5f8f9 0%,#a7b2b8 23%,#eef2f3 42%,#657078 64%,#d9e1e4 85%,#9aa5ab 100%),url('/roadassist/assets/chrome-letter-texture.png');background-size:100% 100%,cover;background-blend-mode:normal; background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent;-webkit-text-stroke:1px #c8d0d3}
      .ra-intro-word-light{position:absolute;inset:0;filter:brightness(1.35);mask-image:radial-gradient(circle 110px at var(--ra-x,35%) var(--ra-y,50%),black,transparent);pointer-events:none}
      .ra-skip{position:fixed;right:24px;bottom:24px;z-index:3;background:#17191b;color:#f5f6f7;border:1px solid #8b8e90;border-radius:999px;padding:10px 20px;font:600 14px 'Segoe UI',Arial,sans-serif;cursor:pointer;transition:background-color 150ms,color 150ms,border-color 150ms}
      .ra-skip:hover{background:#facc15;border-color:#facc15;color:#101112}
      .ra-skip:focus-visible{outline:2px solid #facc15;outline-offset:4px}
      html:has(.ra-intro){overflow:hidden}
      @media(max-aspect-ratio:1/1){.ra-intro-art{width:min(100vw,75vh);aspect-ratio:3/4}.ra-intro-word{top:46%;font-size:9cqw;letter-spacing:.12em}}
      @media(min-aspect-ratio:9/4){.ra-intro-art{width:min(100vw,177.7778vh)}}
      @media(max-width:560px){.ra-skip{right:16px;bottom:16px}}
    `;
    document.head.append(style);
    const overlay = document.createElement('div');
    overlay.className = 'ra-intro';
    overlay.setAttribute('role','dialog');
    overlay.setAttribute('aria-modal','true');
    overlay.setAttribute('aria-label','RoadAssist introduction');
    overlay.innerHTML = `<div class="ra-intro-art"><picture><source media="(max-aspect-ratio: 1/1)" srcset="/roadassist/assets/chrome-split-portrait-masked.png"><img src="/roadassist/assets/chrome-split-masked.png" alt=""></picture><h1 class="ra-intro-word" aria-label="RoadAssist"><span class="ra-intro-word-text" aria-hidden="true">ROADASSIST</span><span class="ra-intro-word-light" aria-hidden="true">ROADASSIST</span></h1></div><button class="ra-skip" type="button">Skip Intro</button>`;
    const word = overlay.querySelector('.ra-intro-word');
    const previousFocus = document.activeElement;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.append(overlay);
    const skip = overlay.querySelector('button');
    skip.focus({preventScroll:true});
    let closing = false, timer, tween;
    const animate = () => {
      if (!closing && window.gsap) tween = window.gsap.fromTo(word, {opacity:0, scale:.96, clipPath:'inset(0 100% 0 0)'}, {opacity:1, scale:1, clipPath:'inset(0 0% 0 0)', duration:.8, ease:'power3.out', clearProps:'transform,opacity,clipPath'});
    };
    if (window.gsap) animate();
    else {
      const script = document.createElement('script');
      script.src = '/roadassist/assets/vendor/gsap.min.js';
      script.onload = animate;
      document.head.append(script);
    }
    word.addEventListener('pointermove', event => {
      const r = word.getBoundingClientRect();
      word.style.setProperty('--ra-x', `${event.clientX-r.left}px`);
      word.style.setProperty('--ra-y', `${event.clientY-r.top}px`);
    });
    word.addEventListener('pointerleave', () => { word.style.removeProperty('--ra-x'); word.style.removeProperty('--ra-y'); });
    function close() {
      if (closing) return;
      closing = true;
      clearTimeout(timer);
      tween?.kill();
      try { sessionStorage.setItem(key,'1'); } catch {}
      overlay.classList.add('ra-out');
      document.removeEventListener('keydown', keyHandler);
      setTimeout(() => {
        overlay.remove(); style.remove(); document.body.style.overflow = oldOverflow;
        if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({preventScroll:true});
      }, 150);
    }
    function keyHandler(event) {
      if (event.key === 'Escape') close();
      if (event.key === 'Tab') { event.preventDefault(); skip.focus(); }
    }
    skip.addEventListener('click', close);
    document.addEventListener('keydown', keyHandler);
    const duration = Number(options.duration);
    timer = setTimeout(close, Number.isFinite(duration) && duration >= 1500 ? duration : 3200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();
