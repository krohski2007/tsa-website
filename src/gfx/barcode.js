import { raw } from '../utils/dom.js';
import { seed } from './seed.js';

/** A barcode drawn from a string: 1–3px bars in currentColor. */
export function barcode(key, { h = 34, bars = 46 } = {}) {
  const r = seed(key); let x = 0; let out = '';
  for (let i = 0; i < bars; i++) { const w = 1 + Math.floor(r() * 3); if (i % 2 === 0) out += `<rect x="${x}" y="0" width="${w}" height="${h}"/>`; x += w; }
  return raw(`<svg class="gfx-bar" viewBox="0 0 ${x} ${h}" width="${x}" height="${h}" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">${out}</svg>`);
}

/** The binary line printed under a barcode. */
export const bits = (key, n = 14) => { const r = seed(key + '#'); return Array.from({ length: n }, () => (r() > 0.5 ? 1 : 0)).join(''); };
