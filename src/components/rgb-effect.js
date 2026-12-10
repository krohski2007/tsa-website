/** Smooth RGB split for a heading: cyan and rose copies glide in and merge (see motion.css). */
import { still } from '../effects/motion.js';

export function pulse(el, { duration = 1200 } = {}) {
  if (!el || still() || el.childElementCount || el.classList.contains('rgb-text--live')) return;
  el.dataset.text = el.textContent;
  el.style.setProperty('--d', `${duration}ms`);
  el.classList.remove('is-splitting');
  el.classList.add('rgb-text');
  requestAnimationFrame(() => {
    el.classList.add('is-splitting');
    setTimeout(() => el.classList.remove('is-splitting', 'rgb-text'), duration + 60);
  });
}
