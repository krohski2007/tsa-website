import { raw } from '../utils/dom.js';
import { topo, topoSvg } from './topo.js';
import { seed } from './seed.js';

const MAP = { w: 360, h: 220, cell: 7, levels: 10, every: 5, scale: 1.2 };

/**
 * Locator inset for an inner-page header: a small contour map of "where this page sits", a gold
 * crosshair on its summit, a grid reference and the summit's altitude. Seeded by the page, so each
 * page always shows the same patch of terrain. Decoration only.
 */
export function locator(key) {
  const k = `loc-${key}`;
  const m = topo(k, MAP);
  const top = m.tops[0] || { x: MAP.w / 2, y: MAP.h / 2, v: 0.9 };
  const r = seed(k);
  const grid = `${String.fromCharCode(65 + Math.floor(r() * 8))}-${10 + Math.floor(r() * 90)}`;
  const alt = (880 + r() * 520).toFixed(2); // the summit is always the local top, so its height comes from the seed
  const lx = ((top.x / MAP.w) * 100).toFixed(1), ly = ((top.y / MAP.h) * 100).toFixed(1);
  return raw(`<figure class="loc" aria-hidden="true" style="--lx:${lx}%;--ly:${ly}%">
    <div class="loc__map">${topoSvg(k, MAP, { cls: 'loc__svg' })}<i class="loc__sweep"></i><i class="loc__x"></i></div>
    <figcaption class="loc__cap"><span>GRID ${grid}</span><b>ALT ${alt}</b></figcaption>
  </figure>`);
}
