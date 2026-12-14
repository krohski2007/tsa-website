/**
 * Route change as a workspace switch (v10): the page you leave slides a little to the left and
 * fades out fast; the new one slides in from the right on the pop curve (a short overshoot, then
 * still). Transform and opacity only, on the page element itself; nothing covers the screen.
 * With motion off it is an instant swap.
 */
import { still, POP } from '../effects/motion.js';
import { pulse } from './rgb-effect.js';

const IN = 'cubic-bezier(0.4, 0, 1, 1)';
let leaving = null;

export function cover() {
  if (still()) return Promise.resolve();
  if (leaving) return leaving; // a second click while leaving joins the same switch
  const page = document.querySelector('#main > .page');
  if (!page) return Promise.resolve();
  page.style.pointerEvents = 'none';
  const out = page.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate3d(-56px, 0, 0)' }], { duration: 190, easing: IN, fill: 'forwards' });
  leaving = out.finished.catch(() => {});
  return leaving;
}

export function reveal(root) {
  const title = root.querySelector('[data-rgb-title]');
  if (!leaving) { pulse(title); return; }
  leaving = null;
  root.animate([{ transform: 'translate3d(72px, 0, 0)' }, { transform: 'none' }], { duration: 620, easing: POP });
  root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
  setTimeout(() => pulse(title), 140);
}
