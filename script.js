/* ══════════════════════════════════════════════════════════════════
   KORA — The First Drop

   Peaceful arrival, not a performance. The mark comes into focus where
   it lives (opacity + a barely-there scale settle), KORA™ follows one
   breath later with a 5px fade-up, then the mark takes one small breath
   (1.4% larger, 3px higher, once) and rests.

   Predetermined entrance → WAAPI on the SVG lockup itself. Only opacity
   and transform are animated; they run on the compositor, and the curve
   and durations come from the stylesheet tokens. Reduced motion keeps a
   short opacity-only fade, with no scale, rise or breath.

   Timeline (milliseconds):
     0    → 880    mark: opacity 0 → 1, scale 0.985 → 1
     380  → 1150   KORA™: opacity 0 → 1, rise 5px → 0
     720  → 2220   one small breath on the mark
     2320          film rests
   ══════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const params = new URLSearchParams(window.location.search);
  const CAPTURE = params.has('capture');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const markEl = document.getElementById('mark');
  const wordEl = document.getElementById('word');
  const supportsAnimate = !!(markEl && wordEl && typeof markEl.animate === 'function' && typeof wordEl.animate === 'function');

  /* ── Timeline (ms): arrival, one breath apart, then stillness ─ */
  const FLOW = {
    markStart: 0,
    markDur: 880,     // mark arrives by 1.00s
    wordStart: 380,
    wordDur: 770,     // KORA™ settles by 1.15s
    breathStart: 720,
    breathDur: 1500,  // breath peaks at 1.47s, back by 2.22s
    end: 2320
  };
  const VIDEO_HOLD = 4.0; // capture-only hold + fade window (seconds)

  // Settle amounts: mark starts at 98.5% and rises 5px; one breath is +1.4%
  // and a 3px lift.
  const MARK_SCALE_FROM = 0.985;
  const WORD_RISE = 5;
  const BREATH_SCALE = 0.014;
  const BREATH_LIFT = 3;

  // Curves come from the stylesheet tokens — one source of truth.
  const rootStyle = window.getComputedStyle(document.documentElement);
  const EASE_OUT = rootStyle.getPropertyValue('--ease-out').trim() || 'cubic-bezier(0.23, 1, 0.32, 1)';
  const EASE_IN_OUT = rootStyle.getPropertyValue('--ease-in-out').trim() || 'cubic-bezier(0.77, 0, 0.175, 1)';

  let anims = [];
  let filmActive = false;
  let endTimer = 0;

  /* ── Build the animation set ───────────────────────────────── */
  function buildAnimations(gentle) {
    if (gentle) {
      // Reduced motion: keep the gentle opacity fade, drop every transform.
      return [
        markEl.animate(
          [{ opacity: 0 }, { opacity: 1 }],
          { duration: 300, delay: 0, easing: EASE_OUT, fill: 'both' }
        ),
        wordEl.animate(
          [{ opacity: 0 }, { opacity: 1 }],
          { duration: 300, delay: 140, easing: EASE_OUT, fill: 'both' }
        )
      ];
    }

    const list = [];

    // Mark — comes into focus where it lives, with a barely-there settle.
    list.push(markEl.animate(
      [
        { opacity: 0, transform: `scale(${MARK_SCALE_FROM})` },
        { opacity: 1, transform: 'scale(1)' }
      ],
      { duration: FLOW.markDur, delay: FLOW.markStart, easing: EASE_OUT, fill: 'both' }
    ));

    // KORA™ — one breath later: fades in while rising 5px to rest.
    list.push(wordEl.animate(
      [
        { opacity: 0, transform: `translateY(${WORD_RISE}px)` },
        { opacity: 1, transform: 'translateY(0px)' }
      ],
      { duration: FLOW.wordDur, delay: FLOW.wordStart, easing: EASE_OUT, fill: 'both' }
    ));

    // One small breath on the mark only. fill:'none' means it never touches
    // transform during its delay and releases cleanly when it lands.
    list.push(markEl.animate(
      [
        { transform: 'translateY(0px) scale(1)', offset: 0, easing: EASE_IN_OUT },
        { transform: `translateY(${-BREATH_LIFT}px) scale(${1 + BREATH_SCALE})`, offset: 0.5, easing: EASE_IN_OUT },
        { transform: 'translateY(0px) scale(1)', offset: 1 }
      ],
      { duration: FLOW.breathDur, delay: FLOW.breathStart, fill: 'none' }
    ));

    return list;
  }

  /* ── Playback ──────────────────────────────────────────────── */
  function finishEarly() {
    if (!filmActive) return;
    filmActive = false;
    if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
    anims.forEach((a) => { try { a.cancel(); } catch (err) { /* noop */ } });
    anims = [];
  }

  window.addEventListener('keydown', (event) => {
    if (CAPTURE) return;
    if (event.key === 'Escape' && filmActive) {
      event.preventDefault();
      finishEarly();
    }
  });

  if (typeof reducedMotion.addEventListener === 'function') {
    reducedMotion.addEventListener('change', (event) => {
      if (CAPTURE) return;
      if (event.matches && filmActive) finishEarly();
    });
  }

  /* ── Boot ──────────────────────────────────────────────────── */
  if (!supportsAnimate) {
    // No WAAPI: the untouched SVG lockup stays visible and at rest.
    if (CAPTURE) {
      window.__koraFilm = { duration: FLOW.end / 1000, videoDuration: VIDEO_HOLD, seek() {} };
    }
    return;
  }

  if (CAPTURE) {
    anims = buildAnimations(false);
    anims.forEach((a) => { a.pause(); a.currentTime = 0; });
    window.__koraFilm = {
      duration: FLOW.end / 1000,
      videoDuration: VIDEO_HOLD,
      seek(seconds) {
        const ms = Math.max(0, Math.min(VIDEO_HOLD, Number(seconds) || 0)) * 1000;
        anims.forEach((a) => { a.currentTime = ms; });
      }
    };
    return;
  }

  // End keyframes equal the natural SVG state, so fill:'both' can hold the
  // finished frames without a teardown step (which would cost a repaint).
  anims = buildAnimations(reducedMotion.matches);

  if (!reducedMotion.matches) {
    filmActive = true;
    endTimer = window.setTimeout(() => {
      endTimer = 0;
      filmActive = false;
    }, FLOW.end);
  }
})();

/* ══════════════════════════════════════════════════════════════════
   FOOTER — KORA drawn as a dot field in the exact letterforms.
   One soft glint greets the footer when it enters view; the pointer
   makes a ripple that settles when it stops, and a click/tap sends a
   single ring outward.
   ══════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const wrap = document.getElementById('footerWordmark');
  const canvas = document.getElementById('wordmarkCanvas');
  if (!wrap || !canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const VB = { x: 804.9, y: 692.8, w: 315.8, h: 76.4 };
  const PATHS = [{"m":[1.0,0.0,0.0,-1.0,866.0866,753.1739],"d":"M0 0-26.149 28.853C-17.826 35.959-11.043 41.466-5.803 45.379-.564 49.29 3.673 52.125 6.905 53.884 10.137 55.643 13.318 57.023 16.453 58.029V59.106H-11.899V58.029C-9.843 57.526-8.814 56.486-8.814 54.908-8.814 52.896-10.209 50.277-13.001 47.047-15.792 43.818-19.588 39.906-24.386 35.313L-36.726 23.577V38.112C-36.726 43.638-36.457 47.747-35.918 50.439-35.38 53.131-34.5 54.978-33.273 55.984-32.05 56.988-30.166 57.669-27.618 58.029V59.106H-61.111V58.029C-58.566 57.669-56.682 56.988-55.455 55.984-54.232 54.978-53.351 53.131-52.812 50.439-52.274 47.747-52.004 43.638-52.004 38.112V6.89C-52.004 1.362-52.274-2.746-52.812-5.437-53.351-8.129-54.232-9.977-55.455-10.982-56.682-11.988-58.566-12.669-61.111-13.027V-14.104H-29.087V-13.027C-31.143-12.596-32.686-11.88-33.714-10.874-34.742-9.87-35.502-8.021-35.992-5.329-36.482-2.638-36.726 1.435-36.726 6.89V20.24L-16.894-2.369C-13.272-6.532-11.458-9.331-11.458-10.766-11.458-11.988-12.537-12.741-14.69-13.027V-14.104H16.453V-13.027C14.103-12.453 11.727-11.197 9.328-9.259 6.928-7.321 3.819-4.236 0 0"},{"m":[1.0,0.0,0.0,-1.0,934.4687,757.9651],"d":"M0 0C-3.966-5.419-9.034-8.128-15.205-8.128-21.374-8.128-26.442-5.419-30.408 0-34.375 5.418-36.359 14.443-36.359 27.077-36.359 39.708-34.375 48.733-30.408 54.154-26.442 59.572-21.374 62.282-15.205 62.282-9.034 62.282-3.966 59.572 0 54.154 3.967 48.733 5.949 39.708 5.949 27.077 5.949 14.443 3.967 5.418 0 0M4.775 60.398C-1.005 63.52-7.664 65.082-15.205 65.082-22.746 65.082-29.405 63.52-35.183 60.398-40.962 57.276-45.418 52.844-48.55 47.102-51.687 41.359-53.251 34.684-53.251 27.077-53.251 19.468-51.687 12.775-48.55 6.998-45.418 1.22-40.962-3.23-35.183-6.352-29.405-9.474-22.746-11.035-15.205-11.035-7.664-11.035-1.005-9.474 4.775-6.352 10.552-3.23 15.007 1.22 18.142 6.998 21.276 12.775 22.843 19.468 22.843 27.077 22.843 34.684 21.276 41.359 18.142 47.102 15.007 52.844 10.552 57.276 4.775 60.398"},{"m":[1.0,0.0,0.0,-1.0,1061.55,740.57766],"d":"M0 0C.682 1.712 1.485 3.613 2.412 5.706 4.625 10.705 8.096 17.93 12.797 27.337L25.231 0ZM-69.717 10.981H-73.095V43.818C-66.73 43.818-61.784 43.565-58.259 43.064-54.732 42.561-51.845 41.181-49.591 38.919-47.339 36.658-46.212 33.052-46.212 28.1-46.212 21.209-48.514 16.634-53.117 14.373-57.721 12.111-63.253 10.981-69.717 10.981M49.421-16.472C47.754-13.53 45.649-9.331 43.104-3.876L19.453 47.371H17.689L-7.137-4.629C-9.685-9.942-11.888-14.033-13.748-16.903-15.609-19.774-17.347-21.838-18.962-23.093-19.985-23.888-21.106-24.498-22.305-24.963-24.011-24.925-25.426-24.615-26.527-24.008-27.703-23.362-28.731-22.215-29.612-20.563-30.493-18.913-31.425-16.472-32.404-13.242L-34.166-7.213C-35.341-3.338-36.469-.414-37.544 1.561-38.623 3.534-40.435 5.203-42.98 6.568-45.528 7.93-49.347 8.936-54.438 9.581-47.291 10.586-41.342 12.865-36.59 16.418-31.841 19.972-29.465 24.294-29.465 29.391-29.465 35.922-32.55 40.408-38.72 42.849-44.89 45.289-53.362 46.51-64.134 46.51H-97.481V45.541C-94.836 45.11-92.927 44.481-91.752 43.657-90.576 42.83-89.72 41.181-89.181 38.705-88.643 36.227-88.373 32.226-88.373 26.7V-7.859C-88.373-13.027-88.643-16.778-89.181-19.11-89.72-21.443-90.576-23.004-91.752-23.793-92.927-24.584-94.836-25.193-97.481-25.623V-26.7H-63.84V-25.623C-66.485-25.193-68.394-24.584-69.57-23.793-70.745-23.004-71.626-21.443-72.214-19.11-72.801-16.778-73.095-13.027-73.095-7.859V8.075H-71.039C-66.925 8.075-63.62 7.805-61.122 7.267-58.625 6.728-56.398 5.4-54.438 3.284-52.481 1.166-51.011-2.083-50.031-6.46L-48.268-14.104C-47.387-17.909-46.409-20.778-45.331-22.717-44.254-24.655-42.884-25.984-41.217-26.7-39.553-27.416-37.302-27.777-34.46-27.777-32.601-27.777-30.446-27.615-27.996-27.292-26.694-27.12-25.525-26.921-24.472-26.698V-26.7H5.496V-25.623C3.146-25.48 1.064-24.672-.747-23.201-2.56-21.73-3.464-19.272-3.464-15.826-3.464-12.741-3.098-9.762-2.363-6.89-2.124-5.959-1.786-4.872-1.367-3.661H26.895L27.532-5.06C31.154-12.957 32.968-17.801 32.968-19.595 32.968-21.532 32.428-22.95 31.351-23.847 30.272-24.745 28.363-25.337 25.622-25.623V-26.7H59.116V-25.623C57.255-25.265 55.591-24.385 54.122-22.985 52.653-21.586 51.085-19.416 49.421-16.472"}];
  const TAU = Math.PI * 2;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  const GLINT_DUR = 2400;      // ms for the one diagonal light pass per view
  const GLINT_FIRST = 420;     // ms after the footer enters view
  const PRESS_LIFE = 1900;     // ms for a press ring
  const PRESS_SPEED = 260;     // px per second
  const PRESS_BAND = 34;       // px half-width of the ring
  const MOVE_IDLE = 140;       // ms without pointer movement before the water settles
  const STIPPLE_DUR = 2000;    // ms for the wordmark to develop as a stipple print on first view
  const STIPPLE_GLINT_DELAY = 240; // ms after the print settles before the glint begins

  let state = null;
  let running = false;
  let raf = 0;
  let visible = false;
  let glintStart = -1e9;
  let glintTimer = 0;
  let presses = [];
  let lastPointerType = 'mouse';
  const stipple = { active: false, t: 0 };
  let stippled = false;

  const ptr = { x: 0, y: 0, tx: 0, ty: 0, inside: false, energy: 0, last: 0, lastMove: 0 };

  function mulberry32(seed) {
    let a = seed;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ── Build the dot field from the wordmark outline ─────────── */
  function build() {
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    if (!w || !h) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    const gap = Math.max(4.4, Math.min(9.4, w * 0.0068));
    const pad = gap * 0.95;
    const sx = (w - pad * 2) / VB.w;
    const sy = (h - pad * 2) / VB.h;

    // Exact KORA letterforms (K, O, R/A) mapped into CSS pixels.
    const shapes = new Path2D();
    for (let i = 0; i < PATHS.length; i++) {
      const p = PATHS[i];
      const tx = p.m[4];
      const ty = p.m[5];
      const M = new DOMMatrix([
        sx, 0, 0, -sy,
        pad + sx * (tx - VB.x),
        pad + sy * (ty - VB.y)
      ]);
      shapes.addPath(new Path2D(p.d), M);
    }

    const cols = Math.max(2, Math.floor((w - pad * 2) / gap) + 1);
    const rows = Math.max(2, Math.floor((h - pad * 2) / gap) + 1);
    const startX = w / 2 - ((cols - 1) * gap) / 2;
    const startY = h / 2 - ((rows - 1) * gap) / 2;

    const rand = mulberry32(20261221);
    const dots = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0); // hit-test in CSS-pixel coordinates
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = startX + i * gap;
        const y = startY + j * gap;
        const r1 = rand();
        const r2 = rand();
        const r3 = rand();
        if (!ctx.isPointInPath(shapes, x, y)) continue;
        let size = 0.78 + r1 * 0.44;
        if (r3 > 0.915) size += 0.22 + r2 * 0.16; // sparse fuller dots
        // Hash-based stipple schedule (independent of the dot-pattern RNG):
        // a soft left-to-right print wave with organic jitter. Each dot has
        // its own start time (t0) and grow window (fade), both in 0..1.
        const h1 = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const nA = h1 - Math.floor(h1);
        const h2 = Math.sin(x * 39.3467 + y * 11.1351 + 4.123) * 24634.6345;
        const nB = h2 - Math.floor(h2);
        const fade = 0.10 + nB * 0.08;
        const fx = Math.min(1, Math.max(0, (x - pad) / (w - pad * 2)));
        const t0 = (1 - fade) * (fx * 0.68 + nA * 0.32);
        dots.push({
          x,
          y,
          r: gap * 0.3 * size,
          a: 0.58 + r2 * 0.42,
          t0,
          fade
        });
      }
    }

    state = { dpr, w, h, gap, dots };
    presses = [];
    wrap.classList.add('has-dots');
    buildButterflies();
    paint(performance.now());
  }

  /* ── Paint one frame of dots ───────────────────────────────── */
  function paint(now) {
    const S = state;
    if (!S) return;
    const { dpr, w, h, gap, dots } = S;
    const t = now / 1000;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgb(249, 245, 237)';

    // Pointer ripple
    const pe = ptr.energy;
    const pOn = pe > 0.003;
    const px = ptr.x;
    const py = ptr.y;
    const pRad = Math.max(86, Math.min(176, w * 0.096));

    // One diagonal glint per view
    const gp = (now - glintStart) / GLINT_DUR;
    const glintOn = gp >= 0 && gp <= 1;
    let gx = 0;
    let gSig = 1;
    let gEnv = 0;
    if (glintOn) {
      const slope = 0.42;
      const band = 76;
      gx = -band + (w + h * slope + band * 2) * gp;
      gSig = Math.max(36, gap * 6);
      gEnv = Math.sin(Math.PI * gp);
    }

    // Press rings
    const livePresses = [];
    for (let k = 0; k < presses.length; k++) {
      const d = presses[k];
      const age = (now - d.t0) / 1000;
      if (age >= 0 && age < PRESS_LIFE / 1000) {
        const env = Math.pow(1 - age / (PRESS_LIFE / 1000), 2) * d.strength;
        livePresses.push({ x: d.x, y: d.y, ring: age * PRESS_SPEED, env });
      }
    }
    const hasPresses = livePresses.length > 0;

    const stippleOn = stipple.active && !reduce.matches;
    const stipplePending = !stippled && !stipple.active && !reduce.matches;

    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      let dg = 1;
      if (stippleOn) {
        const q = (stipple.t / STIPPLE_DUR - d.t0) / d.fade;
        if (q <= 0) continue;
        dg = q >= 1 ? 1 : 1 - Math.pow(1 - q, 3);
      } else if (stipplePending) {
        continue;
      }
      let rr = d.r * (0.28 + 0.72 * dg);
      let aa = d.a * dg;

      if (pOn) {
        const dx = d.x - px;
        const dy = d.y - py;
        const d2 = dx * dx + dy * dy;
        if (d2 < pRad * pRad) {
          const dist = Math.sqrt(d2);
          const fall = 1 - dist / pRad;           // 1 at the pointer → 0 at the edge
          const f = fall * fall * (3 - 2 * fall); // smooth falloff
          const wave = 0.5 + 0.5 * Math.sin(dist * 0.115 - t * 5.0);
          rr *= 1 + pe * f * (0.26 + 0.30 * wave);
          aa += pe * f * 0.24;
        }
      }

      if (hasPresses) {
        for (let k = 0; k < livePresses.length; k++) {
          const dr = livePresses[k];
          const dx = d.x - dr.x;
          const dy = d.y - dr.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const diff = Math.abs(dist - dr.ring);
          if (diff < PRESS_BAND) {
            const f = 1 - diff / PRESS_BAND;
            const f2 = f * f * (3 - 2 * f);
            rr *= 1 + dr.env * f2 * 0.5;
            aa += dr.env * f2 * 0.4;
          }
        }
      }

      if (glintOn) {
        const coord = d.x - d.y * 0.42;
        const diff = coord - gx;
        const reach = gSig * 2.4;
        if (diff > -reach && diff < reach) {
          const g = gEnv * Math.exp(-(diff * diff) / (2 * gSig * gSig));
          rr *= 1 + g * 0.2;
          aa += g * 0.26;
        }
      }

      ctx.globalAlpha = aa > 1 ? 1 : aa;
      ctx.beginPath();
      ctx.arc(d.x, d.y, rr, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawButterflies(now);
  }

  /* ── Butterflies ──────────────────────────────────────────────
     Three small butterflies live in the footer: they rest on the
     dotted letters, take off, weave around, and settle again.

     Motion is springs, not keyframes:
       · flight is a critically damped 2D spring toward a waypoint,
         with a flutter force across the line of travel;
       · landing is the same spring settling onto a real dot (angle
         and wing fold relax through springs too — never a snap);
       · the pointer is wind: a flick sweeps nearby butterflies and
         startles perched ones with momentum projected forward from
         the pointer's velocity; a press ring wakes them as it passes;
       · any state is interruptible — a startle mid-landing carries
         the live velocity into a new target (velocity handoff);
       · departures reverse along the direction they arrived from;
       · footer edges rubber-band instead of clamping;
       · off-screen the simulation stops; reduced motion shows them
         perched and still, painted once.                            */
  const footerEl = wrap.closest('.footer') || wrap.parentElement;
  const flyCanvas = document.getElementById('footerFlies');
  const fctx = flyCanvas ? flyCanvas.getContext('2d') : null;
  let flight = null;
  let pressSeq = 0;

  const WINGS = [
    { fore: '#F2D7A0', edge: '#D49A48', hind: '#EBC06F', hindEdge: '#BF8238', body: '#4D3A22', spot: '#F9F5ED', accent: '#7BADA6', alpha: 0.95 },
    { fore: '#A6D0CA', edge: '#5C9992', hind: '#7FB4AD', hindEdge: '#4A817C', body: '#22332D', spot: '#F9F5ED', accent: '#E8C07D', alpha: 0.93 },
    { fore: '#EFEAD5', edge: '#AEC19A', hind: '#D6DEC1', hindEdge: '#91A97D', body: '#3B3A2C', spot: '#E8B27A', accent: '#F9F5ED', alpha: 0.94 }
  ];
  const PERCH_ZONES = [0.12, 0.36, 0.58, 0.86]; // K, O, R, A
  const LAUNCH_DRAG = 0.998;                    // Apple's scroll-style projection rate

  // The pointer's wake, in footer-local coordinates.
  const wind = { x: 0, y: 0, ex: 0, ey: 0, vx: 0, vy: 0, pulse: 0, lastEvt: 0, last: 0 };

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  // Apple's momentum projection: (v/1000)·d/(1−d).
  function project(velocity, decel) {
    return (velocity / 1000) * decel / (1 - decel);
  }

  // Asymptotic edge resistance: the further past the bound, the less it moves.
  function rubberBand(overshoot, dim) {
    return (overshoot * dim * 0.55) / (dim + 0.55 * Math.abs(overshoot));
  }
  function softBound(v, lo, hi, dim) {
    if (v < lo) return lo - rubberBand(lo - v, dim);
    if (v > hi) return hi + rubberBand(v - hi, dim);
    return v;
  }

  // Wing finish: original flat vector wings (default) or the ASCII glyph
  // mosaic. Flip GLYPH_WINGS to true for the glyph version (and enlarge the
  // butterfly size below to Math.max(13, Math.min(20.5, fw * 0.0144)) so the
  // glyph cells stay legible).
  const GLYPH_WINGS = false;
  const WING_BOUNDS = { x0: -0.62, x1: 0.86, y0: -1.08, y1: 1.08 };
  const GLYPH_LETTERS = 'KORASM';

  // Pre-render one butterfly's pair of glyph-mosaic wings into an offscreen
  // canvas at device resolution. The loop only ever blits this sprite — text
  // is never laid out per frame, so the flapping stays cheap and crisp.
  function buildWingSprite(pal, s, dpr, seed) {
    const { x0, x1, y0, y1 } = WING_BOUNDS;
    const res = Math.max(1, dpr);
    const scalePx = s * res;
    const W = Math.max(8, Math.round((x1 - x0) * scalePx));
    const H = Math.max(8, Math.round((y1 - y0) * scalePx));
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const g = cv.getContext('2d');
    if (!g) return null;

    // Wing outlines in local units, mapped into sprite pixels for both sides.
    const foreLocal = new Path2D();
    foreLocal.moveTo(0.08, 0.04);
    foreLocal.bezierCurveTo(0.4, 0.1, 0.78, 0.38, 0.74, 0.72);
    foreLocal.bezierCurveTo(0.71, 0.9, 0.46, 0.95, 0.22, 0.84);
    foreLocal.bezierCurveTo(0.03, 0.75, -0.06, 0.42, -0.02, 0.1);
    foreLocal.closePath();
    const hindLocal = new Path2D();
    hindLocal.moveTo(-0.02, 0.06);
    hindLocal.bezierCurveTo(0.16, 0.28, 0.2, 0.64, 0.03, 0.82);
    hindLocal.bezierCurveTo(-0.16, 1.0, -0.5, 0.86, -0.53, 0.56);
    hindLocal.bezierCurveTo(-0.55, 0.32, -0.32, 0.1, -0.02, 0.06);
    hindLocal.closePath();
    const fore = new Path2D();
    const hind = new Path2D();
    for (let side = -1; side <= 1; side += 2) {
      const M = new DOMMatrix([
        scalePx, 0, 0, side * scalePx,
        -x0 * scalePx, -y0 * scalePx
      ]);
      fore.addPath(foreLocal, M);
      hind.addPath(hindLocal, M);
    }

    const rand = mulberry32(seed);
    const cell = Math.max(3, s * 0.2) * res;
    g.font = '700 ' + (cell * 1.18).toFixed(2) + 'px ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';

    const cols = Math.ceil(W / cell);
    const rows = Math.ceil(H / cell);
    const offX = (cols * cell - W) / 2;
    const offY = (rows * cell - H) / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = c * cell + cell / 2 - offX;
        const cy = r * cell + cell / 2 - offY;
        if (cx < 0 || cy < 0 || cx > W || cy > H) continue;
        const inFore = g.isPointInPath(fore, cx, cy);
        if (!inFore && !g.isPointInPath(hind, cx, cy)) continue;
        const ux = x0 + cx / scalePx;
        const uy = Math.abs(y0 + cy / scalePx);
        let col;
        if (inFore) {
          col = pal.fore;
          if (Math.hypot(ux - 0.46, uy - 0.52) < 0.145) col = pal.spot;
          else if (Math.hypot(ux - 0.62, uy - 0.7) < 0.1) col = pal.accent;
          else if (rand() < 0.22) col = pal.edge;
          else if (rand() < 0.16) col = pal.spot;
        } else {
          col = pal.hind;
          if (Math.hypot(ux + 0.3, uy - 0.68) < 0.1) col = pal.spot;
          else if (Math.hypot(ux - 0.02, uy - 0.58) < 0.11) col = pal.hindEdge;
          else if (rand() < 0.26) col = pal.hindEdge;
          else if (rand() < 0.14) col = pal.spot;
        }
        const ch = GLYPH_LETTERS[(rand() * GLYPH_LETTERS.length) | 0];
        g.fillStyle = col;
        g.fillText(ch, cx, cy);
      }
    }
    return cv;
  }

  function buildButterflies() {
    if (!fctx || !footerEl || !state) return;
    const fw = footerEl.clientWidth;
    const fh = footerEl.clientHeight;
    if (!fw || !fh) { flight = null; return; }

    const fdpr = Math.min(window.devicePixelRatio || 1, 2);
    flyCanvas.width = Math.round(fw * fdpr);
    flyCanvas.height = Math.round(fh * fdpr);

    const wr = wrap.getBoundingClientRect();
    const fr = footerEl.getBoundingClientRect();
    const ox = wr.left - fr.left;
    const oy = wr.top - fr.top;
    const ww = wr.width;
    const wh = wr.height;
    const dots = state.dots;
    if (!dots.length) { flight = null; return; }

    const rand = mulberry32(0x0b0773f1);
    const size = Math.max(12, Math.min(18.5, fw * 0.0132));
    const marginX = Math.max(14, fw * 0.03);
    const marginY = 12;

    function pickPerch(zone) {
      const want = typeof zone === 'number' ? zone : PERCH_ZONES[Math.floor(rand() * PERCH_ZONES.length)];
      let best = dots[0];
      let bestScore = 1e9;
      for (let tries = 0; tries < 30; tries++) {
        const d = dots[Math.floor(rand() * dots.length)];
        const score = Math.abs(d.x / ww - want) + Math.abs(d.y / wh - 0.36) * 0.55 + rand() * 0.12;
        if (score < bestScore) { bestScore = score; best = d; }
        if (score < 0.11) break;
      }
      return {
        x: ox + best.x,
        y: oy + best.y,
        angle: -Math.PI / 2 + (-0.5 + rand()) * 1.05
      };
    }

    function airPoint() {
      let x, y;
      if (rand() < 0.58) {
        // Mostly the band around the wordmark; often the whole footer.
        x = ox + ww * (0.02 + rand() * 0.96);
        y = oy + wh * (-0.25 + rand() * 1.55);
      } else {
        x = marginX + rand() * (fw - marginX * 2);
        y = marginY + rand() * (fh - marginY * 2);
      }
      return { x: clamp(x, marginX, fw - marginX), y: clamp(y, marginY, fh - marginY) };
    }

    flight = {
      w: fw, h: fh, dpr: fdpr, marginX, marginY,
      ox, oy, ww, wh, t: 0, rand, pickPerch, airPoint, list: []
    };

    const startZones = [0.36, 0.12, 0.86]; // O, K, A
    for (let i = 0; i < 3; i++) {
      const p = pickPerch(startZones[i]);
      const b = {
        pal: WINGS[i],
        s: size * (0.86 + rand() * 0.24),
        wingSprite: null,
        x: p.x, y: p.y, vx: 0, vy: 0,
        angle: p.angle, targetAngle: p.angle,
        state: 'perch',
        tx: p.x, ty: p.y, aim: 'perch',
        perchT: 0.16 + i * 1.5 + rand() * 0.3,
        approachX: 0, approachY: 1,
        grounded: 1, gv: 0,
        rest: 0.66 + rand() * 0.22,
        flap: rand() * TAU,
        flapHz: 5.4 + rand() * 1.5,
        cruise: Math.max(58, Math.min(112, fw * 0.064)) * (0.88 + rand() * 0.26),
        cruiseOmega: TAU / (0.8 + rand() * 0.18),
        landOmega: TAU / (0.5 + rand() * 0.1),
        airT: 0, maxFly: 4.6 + rand() * 5.6, landT: 0,
        sprint: 0, cooldown: 0, lastRing: 0,
        f1: 1.9 + rand() * 1.6,
        f2: 4.2 + rand() * 2.4,
        f3: 6 + rand() * 3,
        f4: 1.2 + rand() * 1.3,
        p1: rand() * TAU, p2: rand() * TAU, p3: rand() * TAU, p4: rand() * TAU,
        wAmp: 0.7 + rand() * 0.45
      };
      if (GLYPH_WINGS) b.wingSprite = buildWingSprite(b.pal, b.s, fdpr, 0x9e3779 + i * 7919);
      flight.list.push(b);
    }
  }

  function resetButterflies() {
    const F = flight;
    if (!F) return;
    wind.pulse = 0;
    wind.vx = 0; wind.vy = 0; wind.lastEvt = 0;
    const zones = [0.36, 0.12, 0.86];
    for (let i = 0; i < F.list.length; i++) {
      const b = F.list[i];
      const p = F.pickPerch(zones[i % 3]);
      b.state = 'perch';
      b.aim = 'perch';
      b.x = p.x; b.y = p.y;
      b.vx = 0; b.vy = 0;
      b.angle = p.angle; b.targetAngle = p.angle;
      b.tx = p.x; b.ty = p.y;
      b.perchT = 0.18 + i * 1.4 + F.rand() * 0.35;
      b.approachX = 0; b.approachY = 1;
      b.grounded = 1; b.gv = 0;
      b.flap = 0; b.airT = 0; b.landT = 0;
      b.sprint = 0; b.cooldown = 0; b.lastRing = 0;
    }
  }

  function beginCruise(b, F, vx, vy, tx, ty, aim) {
    b.state = 'cruise';
    b.aim = aim;
    b.tx = tx; b.ty = ty;
    b.vx += vx; b.vy += vy;
    b.airT = 0;
    b.maxFly = 4.6 + F.rand() * 5.6;
    b.cooldown = Math.max(b.cooldown, 0.3);
  }

  function chooseNext(b, F) {
    b.airT = 0;
    b.maxFly = 4.6 + F.rand() * 5.6;
    if (F.rand() < 0.44) {
      const p = F.pickPerch();
      b.tx = p.x; b.ty = p.y;
      b.targetAngle = p.angle;
      b.aim = 'perch';
    } else {
      const a = F.airPoint();
      b.tx = a.x; b.ty = a.y;
      b.aim = 'air';
    }
    b.state = 'cruise';
  }

  // Startle: carry live velocity, add the escape impulse, aim at a point
  // projected ahead from the pointer's momentum. Works from any state.
  function startle(b, F, ex, ey, launch, projected) {
    const n = Math.sqrt(ex * ex + ey * ey);
    if (n < 1e-4) { ex = -b.approachX; ey = -b.approachY; }
    else { ex /= n; ey /= n; }
    if (!ex && !ey) { ex = 0; ey = -1; }
    const tx = clamp(b.x + ex * projected, F.marginX, F.w - F.marginX);
    const ty = clamp(b.y + ey * projected, F.marginY, F.h - F.marginY);
    beginCruise(b, F, ex * launch, ey * launch, tx, ty, 'air');
    b.sprint = 1;
    b.cooldown = 0.65;
    b.maxFly = 3.2 + F.rand() * 2.4;
    b.flap = 0;
    if (b.grounded > 0.8) b.grounded = 0.8;
  }

  function updateButterflies(dt, now) {
    const F = flight;
    if (!F) return;
    F.t += dt;
    const t = F.t;

    // The pointer's wake fades once the pointer rests.
    if (wind.pulse > 0) {
      wind.pulse *= Math.exp(-dt * 4.4);
      if (wind.pulse < 0.015) wind.pulse = 0;
    }

    // Live press rings in footer-local space.
    let rings = null;
    for (let k = 0; k < presses.length; k++) {
      const d = presses[k];
      const age = Math.max(0, now - d.t0) / 1000;
      if (age * 1000 >= PRESS_LIFE) continue;
      (rings || (rings = [])).push({ id: d.id, x: F.ox + d.x, y: F.oy + d.y, ring: age * PRESS_SPEED, strength: d.strength });
    }

    const reachW = Math.max(120, Math.min(210, F.w * 0.13));
    const lift = Math.max(58, Math.min(100, F.w * 0.058));

    for (let k = 0; k < F.list.length; k++) {
      const b = F.list[k];
      if (b.cooldown > 0) b.cooldown -= dt;
      if (b.sprint > 0) {
        b.sprint *= Math.exp(-dt * 1.5);
        if (b.sprint < 0.02) b.sprint = 0;
      }

      // A press ring wakes a resting or landing butterfly as it passes.
      if (rings && b.cooldown <= 0) {
        for (let r = 0; r < rings.length; r++) {
          const ring = rings[r];
          if (b.lastRing === ring.id) continue;
          const dx = b.x - ring.x;
          const dy = b.y - ring.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (ring.ring > 2 && dist < ring.ring + 34 && dist > ring.ring - 14) {
            b.lastRing = ring.id;
            let ex, ey;
            if (dist > 3) { ex = dx / dist; ey = dy / dist; }
            else { ex = -b.approachX; ey = -b.approachY; }
            startle(b, F, ex, ey, 64 + 105 * ring.strength, 63 + 80 * ring.strength);
            break;
          }
        }
      }

      // Wing fold relaxes through a spring toward 1 (perched) or 0 (flying).
      {
        const targetG = b.state === 'perch' ? 1 : 0;
        const gSteps = dt > 0.022 ? 2 : 1;
        const hG = dt / gSteps;
        const wG = 10.5;
        for (let s = 0; s < gSteps; s++) {
          const ga = wG * wG * (targetG - b.grounded) - 2 * wG * b.gv;
          b.gv += ga * hG;
          b.grounded += b.gv * hG;
        }
      }

      if (b.state === 'perch') {
        b.perchT -= dt;
        if (b.perchT <= 0) {
          // Leave the way it came: reverse the landing approach, then arc away.
          const a = F.airPoint();
          let rx = -b.approachX;
          let ry = -b.approachY;
          if (!rx && !ry) { rx = 0; ry = -1; }
          beginCruise(b, F, rx * lift, ry * lift - 8, a.x, a.y, 'air');
          b.flap = 0;
        }
      } else {
        b.airT += dt;
        const dx = b.tx - b.x;
        const dy = b.ty - b.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const omega = b.state === 'land' ? b.landOmega : b.cruiseOmega;

        // Two half-steps keep the explicit spring stable at low frame rates.
        const steps = dt > 0.022 ? 2 : 1;
        const h = dt / steps;
        const flutterScale = b.state === 'cruise' ? (b.aim === 'perch' ? 0.5 : 1) * clamp((dist - 16) / 110, 0, 1) : 0;
        for (let s = 0; s < steps; s++) {
          let ax = omega * omega * (b.tx - b.x) - 2 * omega * b.vx;
          let ay = omega * omega * (b.ty - b.y) - 2 * omega * b.vy;

          // Flutter across the path while cruising; it dies away into a landing.
          if (flutterScale > 0) {
            const sp0 = Math.sqrt(b.vx * b.vx + b.vy * b.vy) || 1;
            const fw = b.wAmp * (Math.sin(t * b.f1 + b.p1) + 0.55 * Math.sin(t * b.f2 + b.p2));
            const fa = fw * 170 * flutterScale;
            ax += (-b.vy / sp0) * fa;
            ay += (b.vx / sp0) * fa;
          }

          // The pointer's wake sweeps flying butterflies in its direction.
          if (wind.pulse > 0.02) {
            const wx = b.x - wind.x;
            const wy = b.y - wind.y;
            const wd = Math.sqrt(wx * wx + wy * wy);
            if (wd < reachW) {
              const f = 1 - wd / reachW;
              const ff = f * f * (3 - 2 * f);
              const wk = 9.0 * ff * wind.pulse;
              ax += (wind.vx - b.vx) * wk;
              ay += (wind.vy - b.vy) * wk;
            }
          }

          b.vx += ax * h;
          b.vy += ay * h;

          // Soft speed ceiling: exponential drag toward cruising speed.
          const cap = b.cruise * (1.06 + b.sprint * 1.05);
          const sp1 = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
          if (sp1 > cap) {
            const nf = 1 - (1 - Math.exp(-h * 10)) * (1 - cap / sp1);
            b.vx *= nf; b.vy *= nf;
          }
          b.x += b.vx * h;
          b.y += b.vy * h;
        }

        // Wingbeat phase
        b.flap += dt * TAU * b.flapHz * (0.72 + 0.32 * (0.5 + 0.5 * Math.sin(t * b.f4 + b.p4)));

        const ndx = b.tx - b.x;
        const ndy = b.ty - b.y;
        const nd = Math.sqrt(ndx * ndx + ndy * ndy);
        const spd = Math.sqrt(b.vx * b.vx + b.vy * b.vy);

        if (b.state === 'cruise') {
          const thresh = b.aim === 'perch' ? 46 : 24;
          if (nd < thresh) {
            if (b.aim === 'perch') {
              // Hand off from cruising to a critically damped landing spring.
              b.state = 'land';
              b.landT = 0;
              if (spd > 6) { b.approachX = b.vx / spd; b.approachY = b.vy / spd; }
            } else {
              chooseNext(b, F);
            }
          } else if (b.aim === 'air' && b.airT > b.maxFly) {
            chooseNext(b, F);
          }
        } else {
          b.landT += dt;
          if ((nd < 1.4 && spd < 9) || b.landT > 2.6) {
            b.state = 'perch';
            b.aim = 'perch';
            b.x = b.tx; b.y = b.ty;
            b.vx = 0; b.vy = 0;
            b.angle = b.targetAngle;
            b.perchT = 1.6 + F.rand() * 2.6;
          }
        }
      }

      // Heading eases toward velocity in flight and toward the rest pose on a letter.
      let want = b.angle;
      if (b.state === 'perch') {
        want = b.targetAngle;
      } else {
        const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (b.state === 'land' && sp < 22) want = b.targetAngle;
        else if (sp > 6) want = Math.atan2(b.vy, b.vx);
      }
      let dA = want - b.angle;
      while (dA > Math.PI) dA -= TAU;
      while (dA < -Math.PI) dA += TAU;
      b.angle += dA * (1 - Math.exp(-dt * (b.state === 'perch' ? 10 : 14)));
    }
  }


  /* ── Pointer as wind ──────────────────────────────────────────── */
  if (footerEl) {
    footerEl.addEventListener('pointermove', (event) => {
      if (reduce.matches || !finePointer.matches || event.pointerType === 'touch') return;
      const F = flight;
      if (!F || !stippled) return;
      const r = footerEl.getBoundingClientRect();
      const x = event.clientX - r.left;
      const y = event.clientY - r.top;
      const now = performance.now();

      let ivx = 0, ivy = 0;
      if (wind.lastEvt) {
        const dtE = clamp((now - wind.lastEvt) / 1000, 0.004, 0.1);
        ivx = clamp((x - wind.ex) / dtE, -1400, 1400);
        ivy = clamp((y - wind.ey) / dtE, -1400, 1400);
      }
      wind.ex = x; wind.ey = y; wind.lastEvt = now;
      wind.x = x; wind.y = y;
      wind.vx += (ivx - wind.vx) * 0.5;
      wind.vy += (ivy - wind.vy) * 0.5;

      const pspeed = Math.sqrt(wind.vx * wind.vx + wind.vy * wind.vy);
      if (pspeed < 28) return; // a resting or drifting pointer stays calm
      wind.pulse = Math.max(wind.pulse, clamp(pspeed / 140, 0.35, 1));

      // Startle perched/landing butterflies within reach, carrying the
      // pointer's velocity direction and projecting the escape forward.
      const reach = Math.max(46, Math.min(68, F.w * 0.05));
      for (let k = 0; k < F.list.length; k++) {
        const b = F.list[k];
        if (b.state !== 'perch' && b.state !== 'land') continue;
        if (b.cooldown > 0) continue;
        const bx = b.x - x;
        const by = b.y - y;
        const bd = Math.sqrt(bx * bx + by * by);
        if (bd > reach + (b.state === 'land' ? 16 : 0)) continue;
        const pdx = wind.vx / pspeed;
        const pdy = wind.vy / pspeed;
        let ex, ey;
        if (bd > 4) { ex = bx / bd + pdx * 0.5; ey = by / bd + pdy * 0.5; }
        else { ex = pdx; ey = pdy; }
        const projected = clamp(28 + project(pspeed * 0.55, LAUNCH_DRAG), 34, 190);
        const launch = Math.min(230, 46 + pspeed * 0.38);
        startle(b, F, ex, ey, launch, projected);
      }
    }, { passive: true });

    const calmWind = () => { wind.lastEvt = 0; wind.vx = 0; wind.vy = 0; };
    footerEl.addEventListener('pointerleave', calmWind);
    footerEl.addEventListener('pointercancel', calmWind);
  }

  function drawButterfly(c, b, t, still, F, alphaMul) {
    const pal = b.pal;
    const A = alphaMul == null ? 1 : alphaMul;
    let open;
    if (still) {
      open = b.rest;
    } else {
      const flyOpen = 0.36 + 0.64 * (0.5 + 0.5 * Math.cos(b.flap));
      const restOpen = b.rest + 0.10 * Math.sin(t * 1.35 + b.p1) + 0.035 * Math.sin(t * 2.9 + b.p2);
      const g = clamp(b.grounded, 0, 1);
      open = flyOpen * (1 - g) + restOpen * g;
      if (open < 0.12) open = 0.12;
    }

    // Subtle longitudinal stretch encodes speed during a startled escape.
    const sp = still || b.state === 'perch' ? 0 : Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    const stretch = 1 + Math.min(0.16, sp / 1600);
    const px = softBound(b.x, 3, F.w - 3, F.w);
    const py = softBound(b.y, 3, F.h - 3, F.h);

    c.save();
    c.translate(px, py);
    c.rotate(b.angle + (b.state === 'perch' && !still ? 0.025 * Math.sin(t * 1.1 + b.p3) : 0));
    c.scale(b.s * stretch, b.s / Math.sqrt(stretch));

    // Wings, mirrored either side of the body and folded by `open`.
    c.save();
    c.scale(1, open);
    if (GLYPH_WINGS && b.wingSprite) {
      c.globalAlpha = pal.alpha * A;
      c.drawImage(b.wingSprite, WING_BOUNDS.x0, WING_BOUNDS.y0, WING_BOUNDS.x1 - WING_BOUNDS.x0, WING_BOUNDS.y1 - WING_BOUNDS.y0);
    } else {
    for (let side = -1; side <= 1; side += 2) {
      c.save();
      c.scale(1, side);
      c.globalAlpha = pal.alpha * A;

      // Hindwing
      c.beginPath();
      c.moveTo(-0.02, 0.06);
      c.bezierCurveTo(0.16, 0.28, 0.2, 0.64, 0.03, 0.82);
      c.bezierCurveTo(-0.16, 1.0, -0.5, 0.86, -0.53, 0.56);
      c.bezierCurveTo(-0.55, 0.32, -0.32, 0.1, -0.02, 0.06);
      c.closePath();
      c.fillStyle = pal.hind;
      c.fill();
      c.lineWidth = 0.075;
      c.strokeStyle = pal.hindEdge;
      c.stroke();

      // Forewing
      c.beginPath();
      c.moveTo(0.08, 0.04);
      c.bezierCurveTo(0.4, 0.1, 0.78, 0.38, 0.74, 0.72);
      c.bezierCurveTo(0.71, 0.9, 0.46, 0.95, 0.22, 0.84);
      c.bezierCurveTo(0.03, 0.75, -0.06, 0.42, -0.02, 0.1);
      c.closePath();
      c.fillStyle = pal.fore;
      c.fill();
      c.lineWidth = 0.075;
      c.strokeStyle = pal.edge;
      c.stroke();

      // Markings
      c.globalAlpha = pal.alpha * 0.92 * A;
      c.fillStyle = pal.spot;
      c.beginPath(); c.arc(0.46, 0.52, 0.105, 0, TAU); c.fill();
      c.fillStyle = pal.accent;
      c.beginPath(); c.arc(0.6, 0.72, 0.06, 0, TAU); c.fill();
      c.globalAlpha = pal.alpha * 0.8 * A;
      c.fillStyle = pal.hindEdge;
      c.beginPath(); c.arc(0.02, 0.58, 0.085, 0, TAU); c.fill();
      c.fillStyle = pal.spot;
      c.beginPath(); c.arc(-0.3, 0.68, 0.055, 0, TAU); c.fill();

      c.restore();
    }
    }
    c.restore();

    // Body, head and antennae (not folded)
    c.globalAlpha = A;
    c.fillStyle = pal.body;
    c.beginPath();
    c.ellipse(0, 0, 0.4, 0.105, 0, 0, TAU);
    c.fill();
    c.beginPath();
    c.arc(0.42, 0, 0.115, 0, TAU);
    c.fill();
    c.strokeStyle = pal.body;
    c.lineWidth = 0.045;
    c.lineCap = 'round';
    for (let side = -1; side <= 1; side += 2) {
      c.beginPath();
      c.moveTo(0.47, side * 0.04);
      c.quadraticCurveTo(0.72, side * 0.1, 0.86, side * 0.24);
      c.stroke();
    }
    c.restore();
  }

  function drawButterflies(now) {
    const F = flight;
    if (!F || !fctx) return;
    fctx.setTransform(F.dpr, 0, 0, F.dpr, 0, 0);
    fctx.clearRect(0, 0, F.w, F.h);
    const still = reduce.matches;
    // The butterflies fade in as the stipple print finishes; they stay
    // hidden while the wordmark is still developing or not yet in view.
    let mul = 1;
    if (!still) {
      if (stippled) mul = 1;
      else if (stipple.active) {
        mul = clamp((stipple.t - (STIPPLE_DUR - 420)) / 420, 0, 1);
        mul = mul * mul * (3 - 2 * mul);
      } else mul = 0;
    }
    if (mul <= 0) { fctx.globalAlpha = 1; return; }
    for (let k = 0; k < F.list.length; k++) drawButterfly(fctx, F.list[k], F.t, still, F, mul);
    fctx.globalAlpha = 1;
  }

  /* ── Animation loop: only runs while something is moving ───── */
  function isGlintActive(now) {
    return now >= glintStart && now < glintStart + GLINT_DUR;
  }

  function frame(now) {
    raf = 0;
    if (!state) { running = false; return; }
    if (reduce.matches) {
      running = false;
      ptr.energy = 0;
      ptr.inside = false;
      presses = [];
      paint(now);
      return;
    }

    const dt = Math.min(0.05, ptr.last ? (now - ptr.last) / 1000 : 0.016);
    ptr.last = now;

    if (visible && stipple.active) {
      stipple.t += dt * 1000;
      if (stipple.t >= STIPPLE_DUR) {
        stipple.t = STIPPLE_DUR;
        stipple.active = false;
        stippled = true;
        scheduleGlint(STIPPLE_GLINT_DELAY);
      }
    }

    if (visible && stippled) updateButterflies(dt, now);

    // The ripple follows movement, not mere presence: once the pointer rests,
    // the water settles and the loop can stop.
    const moving = ptr.inside && finePointer.matches && (now - ptr.lastMove) < MOVE_IDLE;
    if (moving) {
      const k = 1 - Math.exp(-dt * 14);
      ptr.x += (ptr.tx - ptr.x) * k;
      ptr.y += (ptr.ty - ptr.y) * k;
      ptr.energy += (1 - ptr.energy) * (1 - Math.exp(-dt * 8));
    } else {
      ptr.energy += (0 - ptr.energy) * (1 - Math.exp(-dt * 7.5));
      if (ptr.energy < 0.004) ptr.energy = 0;
    }

    if (presses.length) {
      presses = presses.filter((d) => now - d.t0 < PRESS_LIFE);
    }

    paint(now);

    const keepGoing = visible || isGlintActive(now) || ptr.energy > 0.004 || presses.length > 0;
    if (keepGoing) {
      raf = requestAnimationFrame(frame);
    } else {
      running = false;
      ptr.last = 0;
      // No automatic rescheduling: one glint per view entry.
    }
  }

  function kick() {
    if (running || !state) return;
    running = true;
    ptr.last = 0;
    raf = requestAnimationFrame(frame);
  }

  function clearGlintTimer() {
    if (glintTimer) {
      clearTimeout(glintTimer);
      glintTimer = 0;
    }
  }

  function scheduleGlint(delay) {
    clearGlintTimer();
    glintTimer = window.setTimeout(() => {
      glintTimer = 0;
      if (!state || reduce.matches || !visible) return;
      // rAF timestamps can be a few ms behind performance.now() on the first
      // frame; start the clock just in time so the opening frame is active.
      glintStart = performance.now() - 32;
      kick();
    }, delay);
  }

  /* ── Pointer + press ───────────────────────────────────────── */
  function localPoint(event) {
    const r = wrap.getBoundingClientRect();
    return { x: event.clientX - r.left, y: event.clientY - r.top };
  }

  wrap.addEventListener('pointermove', (event) => {
    if (reduce.matches || !finePointer.matches) return;
    const p = localPoint(event);
    const now = performance.now();
    if (!ptr.inside) {
      if (ptr.energy < 0.02) { ptr.x = p.x; ptr.y = p.y; }
      ptr.inside = true;
    }
    ptr.tx = p.x;
    ptr.ty = p.y;
    ptr.lastMove = now;
    kick();
  });

  function endHover() {
    ptr.inside = false;
    if (!reduce.matches && ptr.energy > 0.004) kick();
  }
  wrap.addEventListener('pointerleave', endHover);
  wrap.addEventListener('pointercancel', endHover);

  function spawnPress(event, strength) {
    if (reduce.matches) return;
    const p = localPoint(event);
    presses.push({ id: ++pressSeq, x: p.x, y: p.y, t0: performance.now(), strength });
    if (presses.length > 4) presses.shift();
    kick();
  }

  wrap.addEventListener('pointerdown', (event) => {
    if (reduce.matches) return;
    lastPointerType = event.pointerType || 'mouse';
    // Mouse gets press feedback on pointer-down. Touch and pen wait for a
    // real tap so starting a scroll over the footer never fires a ring.
    if (lastPointerType !== 'mouse' || event.button !== 0) return;
    spawnPress(event, 1);
  });

  wrap.addEventListener('click', (event) => {
    if (reduce.matches) return;
    if (lastPointerType === 'mouse' && event.detail !== 0) return;
    spawnPress(event, 0.92);
    lastPointerType = 'mouse';
  });

  /* ── Visibility + preference + resize ──────────────────────── */
  // First time the footer enters view, the dotted wordmark develops as a
  // stipple print (2s). The print develops once per page view; later
  // entries keep the full wordmark and earn the usual glint instead.
  function enterView() {
    if (reduce.matches) {
      paint(performance.now());
      return;
    }
    if (!stippled) {
      if (!stipple.active) {
        stipple.active = true;
        stipple.t = 0;
      }
      kick();
    } else if (!running && !glintTimer && !isGlintActive(performance.now())) {
      scheduleGlint(GLINT_FIRST);
    }
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        visible = entry.isIntersecting;
        if (visible) {
          enterView();
        } else {
          clearGlintTimer();
          if (isGlintActive(performance.now())) {
            glintStart = -1e9;
            if (!running) paint(performance.now());
          }
        }
      });
    }, { threshold: 0.55 });
    io.observe(wrap);
  } else {
    visible = true;
    enterView();
  }

  if (typeof reduce.addEventListener === 'function') {
    reduce.addEventListener('change', () => {
      if (reduce.matches) {
        stipple.active = false;
        stipple.t = STIPPLE_DUR;
        stippled = true;
        clearGlintTimer();
        presses = [];
        ptr.inside = false;
        ptr.energy = 0;
        ptr.last = 0;
        glintStart = -1e9;
        resetButterflies();
        paint(performance.now());
      } else if (visible) {
        enterView();
      }
    });
  }

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      clearGlintTimer();
      presses = [];
      ptr.inside = false;
      ptr.energy = 0;
      ptr.lastMove = 0;
      build();
      if (visible && !reduce.matches) enterView();
    }, 120);
  }, { passive: true });

  build();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { build(); });
  }
})();

/* ══════════════════════════════════════════════════════════════════
   OPTIONAL ANALYTICS — cookieless, third-party-free until enabled.
   Paste a GoatCounter count URL into the kora-analytics meta tag in
   index.html (e.g. https://korawater.goatcounter.com/count) and this
   loads their lightweight counter script. Empty content = no request.
   ══════════════════════════════════════════════════════════════════ */
(() => {
  const meta = document.querySelector('meta[name="kora-analytics"]');
  const endpoint = meta && meta.content.trim();
  if (!endpoint) return;
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.dataset.goatcounter = endpoint;
  document.body.appendChild(s);
})();
