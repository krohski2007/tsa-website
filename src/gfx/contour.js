import { raw } from '../utils/dom.js';
import { seed } from './seed.js';

/** Flowing contour lines across a 1440×900 field; stroke comes from CSS (.gfx-contour). */
export function contours(n = 16, key = 'tsa') {
  const r = seed(key); let d = '';
  for (let i = 0; i < n; i++) {
    const y = 40 + i * (820 / n); const a = 30 + r() * 70; const p = r() * 400;
    d += `<path d="M-40 ${y.toFixed(1)} C ${(300 + p).toFixed(0)} ${(y - a).toFixed(1)}, ${(700 + p / 2).toFixed(0)} ${(y + a * 1.4).toFixed(1)}, 1480 ${(y - a / 2).toFixed(1)}"/>`;
  }
  return raw(`<svg class="gfx-contour" viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">${d}</svg>`);
}
