/**
 * Render-loop manager shared by every canvas: pauses when the tab is hidden or the
 * canvas is off-screen, caps frame rate, and guarantees teardown.
 */
export function createLoop(target, frame, { fps = 60 } = {}) {
  let raf = 0, visible = !document.hidden, onScreen = true, running = false, last = 0, prev = 0;
  // The cap is locked to whole display refreshes: on a 165 Hz screen a 90 fps cap draws on every
  // second refresh (82.5 fps), never an uneven mix of 2 and 3 that reads as judder. The refresh
  // interval is learned from the rAF stream itself, and re-learned if the window changes screen.
  const want = 1000 / fps;
  let vsync = 1000 / 60, every = 1;
  const gaps = [];
  const learn = (g) => {
    if (g <= 2 || g > 50) return;
    gaps.push(g);
    if (gaps.length < 24) return;
    const sorted = gaps.splice(0).sort((a, b) => a - b);
    vsync = sorted[sorted.length >> 1];
    every = Math.max(1, Math.ceil(want / vsync - 0.25));
  };
  const tick = (t) => {
    raf = requestAnimationFrame(tick);
    if (prev) learn(t - prev);
    prev = t;
    const step = every * vsync;
    if (last && t - last < step - vsync / 2) return;
    const gap = last ? t - last : step;
    // On time: advance by exactly one step, so motion is even although rAF stamps wobble.
    // Late (a refresh was missed): advance by what really passed, and tell the frame.
    const late = gap > step + vsync / 2;
    const dt = Math.min(0.1, (late ? gap : step) / 1000);
    last = t;
    frame(t / 1000, dt, late);
  };
  const update = () => {
    const should = visible && onScreen;
    if (should && !running) { running = true; last = 0; prev = 0; raf = requestAnimationFrame(tick); }
    if (!should && running) { running = false; cancelAnimationFrame(raf); }
  };
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; update(); }, { rootMargin: '80px' });
  io.observe(target);
  const onVis = () => { visible = !document.hidden; update(); };
  document.addEventListener('visibilitychange', onVis);
  update();
  return {
    dispose() {
      cancelAnimationFrame(raf);
      running = false;
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    },
  };
}

/** Device-aware pixel ratio cap: ~2 on desktop, lower on small/weak devices. */
export function pixelRatio(max = 2) {
  const small = Math.min(screen.width, screen.height) < 700;
  const weak = (navigator.hardwareConcurrency || 4) <= 4;
  return Math.min(window.devicePixelRatio || 1, small || weak ? Math.min(1.5, max) : max);
}

// v3.9b: tested once per session, and the probe context is released at once. Creating a
// new context on every Home visit piled them up until the browser force-lost the oldest —
// the hero's own — which then had to be rebuilt and recompiled (the big hitch on return).
let webgl = null;
export function hasWebGL() {
  if (webgl !== null) return webgl;
  try {
    const c = document.createElement('canvas');
    const gl = window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'));
    webgl = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { webgl = false; }
  return webgl;
}
