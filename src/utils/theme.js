/** Day / night. `html.day` switches every colour and picture; the choice is remembered. */
import { html } from './dom.js';
import { asset } from './asset.js';

const KEY = 'tsa.theme';
const subs = new Set();
export const isDay = () => document.documentElement.classList.contains('day');
export const onTheme = (fn) => { subs.add(fn); return () => subs.delete(fn); };

export function setDay(day) {
  document.documentElement.classList.toggle('day', day);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', day ? '#dcdcd5' : '#050818');
  try { localStorage.setItem(KEY, day ? 'day' : 'night'); } catch { /* storage blocked */ }
  subs.forEach((f) => f(day));
}

/** Two pictures, one per time of day. `{t}` in the path becomes day / night; the hidden one is not loaded. */
export function dn(path, { alt = '', w = '', h = '' } = {}) {
  if (!path.includes('{t}')) return html`<img src="${asset(path)}" alt="${alt}" loading="lazy">`;
  return html`${['day', 'night'].map((x) => html`<img class="dn--${x}" src="${asset(path.replace('{t}', x))}" alt="${alt}" width="${w}" height="${h}" loading="lazy" decoding="async">`)}`;
}
