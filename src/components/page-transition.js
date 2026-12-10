/**
 * Page curtain: a band of night with spectral edges crosses the screen. The page swap
 * happens while it fully covers the viewport, so building the new page is never visible
 * as a stutter. transform only.
 */
import { still } from '../effects/motion.js';
import { pulse } from './rgb-effect.js';

let el = null, covering = null, anim = null;
const at = (vw) => `translate3d(${vw}vw, 0, 0) scale(10)`;
const frame = () => new Promise((r) => { const t = setTimeout(r, 80); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); });

export function cover() {
  if (still()) return Promise.resolve();
  if (covering) return covering; // a second click while closing joins the same curtain
  if (!el) { el = document.createElement('div'); el.className = 'curtain'; el.setAttribute('aria-hidden', 'true'); document.body.append(el); }
  anim?.cancel();
  el.classList.add('is-on');
  anim = el.animate([{ transform: at(-185) }, { transform: at(0) }], { duration: 380, easing: 'cubic-bezier(0.45, 0.05, 0.75, 0.7)', fill: 'forwards' });
  covering = anim.finished.catch(() => {});
  return covering;
}

export async function reveal(root) {
  const title = root.querySelector('[data-rgb-title]');
  if (!covering) { pulse(title); return; }
  await frame(); // let the new page paint underneath first
  covering = null;
  const out = el.animate([{ transform: at(0) }, { transform: at(185) }], { duration: 620, easing: 'cubic-bezier(0.2, 0.5, 0.25, 1)', fill: 'forwards' });
  anim?.cancel();
  anim = out;
  setTimeout(() => pulse(title), 160);
  out.finished.then(() => { if (anim === out) { out.cancel(); anim = null; el.classList.remove('is-on'); } }).catch(() => {});
}
