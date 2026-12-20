/** Shared motion helpers. Nothing in this project animates anything but transform/opacity. */
import { effectsOn } from '../state/prefs.js';
import { stamp } from './stamp.js';

export const still = () => !effectsOn();
export const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
/** Popup curve (same as --ease-pop): fast in, a short overshoot, then still. */
export const POP = 'cubic-bezier(0.05, 0.9, 0.1, 1.05)';

/** Smoothed follower: call set(x, y) any time; step(x, y) runs per frame and stops once settled. */
export function follower(step, { speed = 5 } = {}) {
  let x = 0, y = 0, tx = 0, ty = 0, raf = 0, last = 0;
  const tick = (now) => {
    const k = 1 - Math.exp(-speed * Math.min(0.05, (now - last) / 1000)); // same feel at 60/120/144 Hz
    last = now;
    x += (tx - x) * k; y += (ty - y) * k;
    const done = Math.abs(tx - x) + Math.abs(ty - y) < 0.002;
    if (done) { x = tx; y = ty; }
    step(x, y);
    raf = done ? 0 : requestAnimationFrame(tick);
  };
  return {
    set(nx, ny) { tx = nx; ty = ny; if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } },
    jump(nx, ny) { cancelAnimationFrame(raf); raf = 0; x = tx = nx; y = ty = ny; step(x, y); },
    stop() { cancelAnimationFrame(raf); raf = 0; },
  };
}

/** Pauses CSS loops inside elements that are off screen. */
export function pauseOffscreen(els, rootMargin = '80px') {
  const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-offscreen', !e.isIntersecting)), { rootMargin });
  els.forEach((n) => io.observe(n));
  return () => io.disconnect();
}

/** One-time entrances. A section heading inside is stamped in sideways as its block rises. */
export function revealOnScroll(root) {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in'); io.unobserve(e.target);
    e.target.querySelectorAll('.t-section, [data-stamp]').forEach((h) => stamp(h, { delay: 90 }));
  }), { rootMargin: '0px 0px -12% 0px' });
  root.querySelectorAll('.reveal').forEach((n) => io.observe(n));
  return () => io.disconnect();
}
