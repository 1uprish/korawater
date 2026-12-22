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

  let state = null;
  let running = false;
  let raf = 0;
  let visible = false;
  let glintStart = -1e9;
  let glintTimer = 0;
  let presses = [];
  let lastPointerType = 'mouse';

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
        dots.push({
          x,
          y,
          r: gap * 0.3 * size,
          a: 0.58 + r2 * 0.42
        });
      }
    }

    state = { dpr, w, h, gap, dots };
    presses = [];
    wrap.classList.add('has-dots');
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

    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      let rr = d.r;
      let aa = d.a;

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

    const keepGoing = isGlintActive(now) || ptr.energy > 0.004 || presses.length > 0;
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
    presses.push({ x: p.x, y: p.y, t0: performance.now(), strength });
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
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        visible = entry.isIntersecting;
        if (visible) {
          if (reduce.matches) {
            paint(performance.now());
          } else if (!running && !glintTimer && !isGlintActive(performance.now())) {
            scheduleGlint(GLINT_FIRST);
          }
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
    if (!reduce.matches) scheduleGlint(GLINT_FIRST);
  }

  if (typeof reduce.addEventListener === 'function') {
    reduce.addEventListener('change', () => {
      if (reduce.matches) {
        clearGlintTimer();
        presses = [];
        ptr.inside = false;
        ptr.energy = 0;
        glintStart = -1e9;
        paint(performance.now());
      } else if (visible && !running && !glintTimer && !isGlintActive(performance.now())) {
        scheduleGlint(GLINT_FIRST);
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
      if (visible && !reduce.matches && !running && !glintTimer && !isGlintActive(performance.now())) {
        scheduleGlint(GLINT_FIRST);
      }
    }, 120);
  }, { passive: true });

  build();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { build(); });
  }
})();

/* ══════════════════════════════════════════════════════════════════
   FOOTER ART — the wetland illustration draws itself, live, in colour.
   Starts when the panel scrolls into view, pauses off-screen, resumes,
   and takes 60 seconds from first colour to the finished artwork.
   No tool is drawn: colour blooms along a continuous path. Each frame
   only paints the small patch under the new brush stamps, so the work
   per frame stays tiny.
   ══════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const D = window.KORA_WETLAND_SKETCH;
  const wrap = document.getElementById('wetlandArt');
  const stage = wrap ? wrap.querySelector('.footer__art-stage') : null;
  const img = document.getElementById('wetlandImg');
  const canvas = document.getElementById('wetlandCanvas');
  if (!D || !wrap || !stage || !img || !canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches) return; // static illustration is the reduced-motion state

  /* ── Decode the pre-computed path: x, y, time (16-bit, 3 per point) ── */
  const count = D.count;
  let xs, ys, ts;
  try {
    const raw = atob(D.data);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const dv = new DataView(bytes.buffer);
    xs = new Float32Array(count);
    ys = new Float32Array(count);
    ts = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const o = i * 6;
      xs[i] = dv.getUint16(o, true) / 65535;
      ys[i] = dv.getUint16(o + 2, true) / 65535;
      ts[i] = dv.getUint16(o + 4, true) / 65535;
    }
  } catch (err) {
    return;
  }

  const DURATION = D.duration;            // 60,000 ms
  const RADIUS_N = D.radius / D.width;    // brush radius relative to panel width
  const PAPER = '#F8F6F0';

  /* ── Small patch buffer + soft brush stamp ─────────────────── */
  const patch = document.createElement('canvas');
  const pctx = patch.getContext('2d');
  if (!pctx) return;

  /* ── State ─────────────────────────────────────────────────── */
  let built = false;
  let pxW = 0;
  let pxH = 0;
  let radiusPx = 0;
  let stampSize = 0;
  let stampX = 0;
  let stampY = 0;
  let state = 'idle'; // idle | drawing | paused | done
  let inView = false;
  let raf = 0;
  let elapsed = 0;
  let last = 0;
  let lastStamp = -1;
  let resizeTimer = 0;
  let doneTimer = 0;

  function makeStamp() {
    stampSize = Math.ceil(radiusPx * 2) + 2;
    stampX = stampSize / 2;
    stampY = stampSize / 2;
    patch.width = stampSize;
    patch.height = stampSize;
  }

  // Paint one soft-brush patch: the real artwork inside the brush footprint,
  // fading to the paper at the stamp edge.
  function stampAt(i) {
    const cx = xs[i] * pxW;
    const cy = ys[i] * pxH;
    const x0 = Math.round(cx - stampX);
    const y0 = Math.round(cy - stampY);
    const x1 = x0 + stampSize;
    const y1 = y0 + stampSize;
    const cx0 = Math.max(0, x0);
    const cy0 = Math.max(0, y0);
    const cx1 = Math.min(pxW, x1);
    const cy1 = Math.min(pxH, y1);
    if (cx1 <= cx0 || cy1 <= cy0) return;
    const pw = cx1 - cx0;
    const ph = cy1 - cy0;
    const sx = img.naturalWidth / pxW;
    const sy = img.naturalHeight / pxH;

    pctx.setTransform(1, 0, 0, 1, 0, 0);
    pctx.globalCompositeOperation = 'source-over';
    pctx.clearRect(0, 0, stampSize, stampSize);
    pctx.drawImage(img, cx0 * sx, cy0 * sy, pw * sx, ph * sy, 0, 0, pw, ph);
    pctx.globalCompositeOperation = 'destination-in';
    const g = pctx.createRadialGradient(
      stampX + (x0 - cx0), stampY + (y0 - cy0), 0,
      stampX + (x0 - cx0), stampY + (y0 - cy0), radiusPx
    );
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.58, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    pctx.fillStyle = g;
    pctx.fillRect(0, 0, pw, ph);
    pctx.globalCompositeOperation = 'source-over';

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(patch, 0, 0, pw, ph, cx0, cy0, pw, ph);
  }

  function advance(ms) {
    const t = Math.min(1, ms / DURATION);
    while (lastStamp + 1 < count && ts[lastStamp + 1] <= t) {
      lastStamp++;
      stampAt(lastStamp);
    }
  }

  function fillPaper() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, pxW, pxH);
  }

  function build() {
    const cssW = stage.clientWidth;
    const cssH = stage.clientHeight;
    if (!cssW || !cssH) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    pxW = Math.round(cssW * dpr);
    pxH = Math.round(cssH * dpr);
    canvas.width = pxW;
    canvas.height = pxH;
    radiusPx = RADIUS_N * pxW;
    makeStamp();
    fillPaper();
    lastStamp = -1;
    advance(Math.min(elapsed, DURATION));
    return true;
  }

  /* ── Playback ──────────────────────────────────────────────── */
  function frame(now) {
    raf = 0;
    if (state !== 'drawing') return;
    const dt = Math.min(64, Math.max(0, now - last));
    last = now;
    elapsed += dt;
    advance(elapsed);
    if (elapsed >= DURATION) {
      finish();
      return;
    }
    raf = requestAnimationFrame(frame);
  }

  function pause() {
    if (state !== 'drawing') return;
    state = 'paused';
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function start() {
    if (!built || !inView || reduce.matches) return;
    if (state !== 'idle' && state !== 'paused') return;
    if (doneTimer) { clearTimeout(doneTimer); doneTimer = 0; }
    const first = state === 'idle';
    state = 'drawing';
    if (first) {
      wrap.classList.add('canvas-active');
      fillPaper();
      advance(0); // first touch of colour appears immediately
    }
    last = performance.now();
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function finish() {
    if (state === 'done') return;
    state = 'done';
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    elapsed = DURATION;
    advance(DURATION);
    wrap.classList.add('is-done');
    // Cross-fade to the full-resolution image, then release the canvas.
    doneTimer = window.setTimeout(() => {
      doneTimer = 0;
      wrap.classList.remove('canvas-active', 'is-done');
    }, 680);
  }

  function onImageReady() {
    if (built || !img.complete || !img.naturalWidth) return;
    elapsed = 0;
    if (!build()) return;
    built = true;
    if (inView) start();
  }

  if (img.complete && img.naturalWidth) {
    onImageReady();
  } else {
    img.addEventListener('load', onImageReady, { once: true });
  }

  /* ── Visibility ────────────────────────────────────────────── */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        inView = entry.isIntersecting;
        if (inView) start();
        else pause();
      });
    }, { threshold: 0.25 });
    io.observe(wrap);
  } else {
    inView = true;
    if (built) start();
  }

  if (typeof reduce.addEventListener === 'function') {
    reduce.addEventListener('change', () => {
      if (!reduce.matches) return;
      state = 'done';
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (doneTimer) { clearTimeout(doneTimer); doneTimer = 0; }
      wrap.classList.remove('canvas-active', 'is-done');
    });
  }

  /* ── Resize: rebuild buffers and replay stamps up to the current moment ── */
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!built || state === 'done') return;
      const wasDrawing = state === 'drawing';
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      lastStamp = -1;
      if (!build()) return;
      if (wasDrawing) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    }, 150);
  }, { passive: true });
})();
