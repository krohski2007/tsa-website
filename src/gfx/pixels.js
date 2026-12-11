import { raw } from '../utils/dom.js';
import { seed } from './seed.js';

/** A cluster of pixel squares (n×n, some filled), like a QR fragment. */
export function pixels(key, size = 6, { n = 3, fill = 0.58 } = {}) {
  const r = seed(key); let out = '';
  for (let i = 0; i < n * n; i++) if (r() < fill) out += `<rect x="${(i % n) * size}" y="${Math.floor(i / n) * size}" width="${size - 1}" height="${size - 1}"/>`;
  const s = size * n;
  return raw(`<svg class="gfx-px" viewBox="0 0 ${s} ${s}" width="${s}" height="${s}" fill="currentColor" aria-hidden="true">${out}</svg>`);
}
