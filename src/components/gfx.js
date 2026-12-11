/**
 * GFX stamps for the "shattered HUD / data-poster" language (STYLE-RULE/STYLE_PROMPT.md).
 * Everything here is decoration: callers place it inside aria-hidden containers.
 * Deterministic output (seeded from strings) so markup is stable between renders.
 */
import { raw } from '../utils/dom.js';

const seed = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; };

/** A barcode drawn from a string: 1–3px bars, currentColor. */
export function barcode(text, { h = 34, bars = 46 } = {}) {
  const r = seed(text); let x = 0; let out = '';
  for (let i = 0; i < bars; i++) { const w = 1 + Math.floor(r() * 3); if (i % 2 === 0) out += `<rect x="${x}" y="0" width="${w}" height="${h}"/>`; x += w; }
  return raw(`<svg class="gfx-bar" viewBox="0 0 ${x} ${h}" width="${x}" height="${h}" preserveAspectRatio="none" fill="currentColor">${out}</svg>`);
}

/** The binary line printed under a barcode. */
export const bits = (text, n = 14) => { const r = seed(text + '#'); return Array.from({ length: n }, () => (r() > 0.5 ? 1 : 0)).join(''); };

/** Flowing contour lines across a 1440×900 field; stroke comes from CSS. */
export function contours(n = 16, key = 'tsa') {
  const r = seed(key); let d = '';
  for (let i = 0; i < n; i++) {
    const y = 40 + i * (820 / n); const a = 30 + r() * 70; const p = r() * 400;
    d += `<path d="M-40 ${y.toFixed(1)} C ${(300 + p).toFixed(0)} ${(y - a).toFixed(1)}, ${(700 + p / 2).toFixed(0)} ${(y + a * 1.4).toFixed(1)}, 1480 ${(y - a / 2).toFixed(1)}"/>`;
  }
  return raw(`<svg class="gfx-contour" viewBox="0 0 1440 900" preserveAspectRatio="none">${d}</svg>`);
}

/** A 3×3 cluster of pixel squares, some filled. */
export function pixels(key, size = 6) {
  const r = seed(key); let out = '';
  for (let i = 0; i < 9; i++) if (r() > 0.42) out += `<rect x="${(i % 3) * size}" y="${Math.floor(i / 3) * size}" width="${size - 1}" height="${size - 1}"/>`;
  return raw(`<svg class="gfx-px" viewBox="0 0 ${size * 3} ${size * 3}" width="${size * 3}" height="${size * 3}" fill="currentColor">${out}</svg>`);
}

/** Four corner brackets with a node square on each; sits inside a positioned box. */
export const brackets = () => raw('<i class="gfx-br gfx-br--tl"></i><i class="gfx-br gfx-br--tr"></i><i class="gfx-br gfx-br--bl"></i><i class="gfx-br gfx-br--br"></i>');
