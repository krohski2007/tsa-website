/**
 * Route wipe: a dossier shutter (field-dark slab with a hazard edge) slides in from the left,
 * the page swaps while it covers the viewport, then it leaves to the right. transform only.
 */
import { still } from '../effects/motion.js';
import { pulse } from './rgb-effect.js';

let el = null, covering = null, anim = null;
const SNAP = 'cubic-bezier(0.7, 0, 0.2, 1)';
const frame = () => new Promise((r) => { const t = setTimeout(r, 80); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); });

function build() {
  el = document.createElement('div');
  el.className = 'curtain';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<i class="curtain__edge"></i><span class="curtain__code">TSA // TRANSIT</span>';
  document.body.append(el);
}

export function cover() {
  if (still()) return Promise.resolve();
  if (covering) return covering; // a second click while closing joins the same wipe
  if (!el) build();
  anim?.cancel();
  el.classList.add('is-on');
  anim = el.animate([{ transform: 'translate3d(-101%, 0, 0)' }, { transform: 'translate3d(0, 0, 0)' }], { duration: 320, easing: SNAP, fill: 'forwards' });
  covering = anim.finished.catch(() => {});
  return covering;
}

export async function reveal(root) {
  const title = root.querySelector('[data-rgb-title]');
  if (!covering) { pulse(title); return; }
  await frame(); // let the new page paint underneath first
  covering = null;
  const out = el.animate([{ transform: 'translate3d(0, 0, 0)' }, { transform: 'translate3d(101%, 0, 0)' }], { duration: 420, easing: SNAP, fill: 'forwards' });
  anim?.cancel();
  anim = out;
  setTimeout(() => pulse(title), 120);
  out.finished.then(() => { if (anim === out) { out.cancel(); anim = null; el.classList.remove('is-on'); } }).catch(() => {});
}
