/**
 * Locked things refuse gently (v4.0, replaces the v3.7 cracks): hovering or pressing a
 * [data-locked] element shakes its lock icon.
 * Once per element every 1.5 s. Off with the effects switch / reduced motion.
 */
import { effectsOn } from '../state/prefs.js';

const still = () => !effectsOn() || matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOCK = '.btn__lock, .mitem__lock, .dbanner__seal, .sealed-tag, [data-lock], .lock';

export function refuse(el) {
  if (!el || still()) return;
  const lock = el.querySelector(LOCK) || null;
  if (!lock) return;
  lock.classList.add('is-refusing');
  setTimeout(() => { lock.classList.remove('is-refusing'); }, 520);
}

export function initLockedHover() {
  const last = new WeakMap();
  const onOver = (e) => {
    const el = e.target.closest?.('[data-locked]');
    if (!el || el.contains(e.relatedTarget)) return;
    const now = performance.now();
    if (now - (last.get(el) || 0) < 1500) return;
    last.set(el, now);
    refuse(el);
  };
  document.addEventListener('mouseover', onOver, { passive: true });
  return () => document.removeEventListener('mouseover', onOver);
}
