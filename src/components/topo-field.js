/**
 * Topographic field (v10): one contour map fixed behind every page, drawn in code (gfx/topo.js).
 *  - the maps are drawn in a worker (gfx/topo-worker.js), so the page never waits for them;
 *  - the map drifts up slowly as the page scrolls (CSS scroll timeline, transform only);
 *  - a lens follows a fine pointer and lights the lines under it, with summit marks that only
 *    show inside the lens (two transforms per frame, nothing else);
 *  - the always-dark panels (and the menu) get a quieter map of their own as a background
 *    image (--topo-panel).
 * Everything that moves stops with the effects toggle, reduced motion and perf-lite.
 */
import { topoSvg, topoUrl } from '../gfx/topo.js';
import { effectsOn } from '../state/prefs.js';
import { follower } from '../effects/motion.js';

const FIELD = { w: 1600, h: 1400, cell: 20, levels: 18, every: 5, scale: 3 };
const PANEL = { w: 960, h: 640, cell: 16, levels: 14, every: 4, scale: 2.2 };
const LENS = 230; // radius, px

let fieldSvg = '';
/** The page map's markup once drawn ('' before), for full-screen layers that cover the field (the menu). */
export const fieldMarkup = () => fieldSvg;

const calm = () => !effectsOn() || document.documentElement.classList.contains('perf-lite');
const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 900 }) : setTimeout(fn, 200));

export function initTopoField() {
  const root = document.createElement('div');
  root.className = 'topo';
  root.setAttribute('aria-hidden', 'true');
  document.body.prepend(root);

  const css = getComputedStyle(document.documentElement);
  // panels are dark on both themes, so their map is drawn once with the colours from tokens.css
  const colors = { minor: css.getPropertyValue('--panel-topo').trim(), major: css.getPropertyValue('--panel-topo-major').trim() };

  const apply = ({ base, lit, panel }) => {
    if (panel) document.documentElement.style.setProperty('--topo-panel', panel);
    fieldSvg = base;
    root.innerHTML = `<div class="topo__map">${base}</div>
      <div class="topo__lens"><div class="topo__lens-in"><div class="topo__map topo__map--lit">${lit}</div></div></div>`;
    requestAnimationFrame(() => root.classList.add('is-ready'));
    bindLens(root);
  };
  // without workers (or if one fails) the same maps are drawn here, when the page is idle
  const local = () => idle(() => apply({
    base: topoSvg('tsa-field', FIELD),
    lit: topoSvg('tsa-field', FIELD, { labels: true }),
    panel: colors.minor ? topoUrl('tsa-panel', PANEL, colors) : '',
  }));
  try {
    const worker = new Worker(new URL('../gfx/topo-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { worker.terminate(); apply(data); };
    worker.onerror = (e) => { e.preventDefault?.(); worker.terminate(); local(); };
    worker.postMessage({ field: FIELD, panel: PANEL, colors });
  } catch { local(); }
}

function bindLens(root) {
  const lens = root.querySelector('.topo__lens');
  const inner = root.querySelector('.topo__lens-in');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  let shown = false;
  const move = follower((x, y) => {
    lens.style.transform = `translate3d(${x - LENS}px, ${y - LENS}px, 0)`;
    inner.style.transform = `translate3d(${LENS - x}px, ${LENS - y}px, 0)`;
  }, { speed: 9 });
  const hide = () => { if (shown) { shown = false; root.classList.remove('is-lit'); } };
  const onMove = (e) => {
    if (!fine.matches || calm() || document.body.classList.contains('menu-open')) { hide(); return; }
    if (!shown) { shown = true; root.classList.add('is-lit'); move.jump(e.clientX, e.clientY); return; }
    move.set(e.clientX, e.clientY);
  };
  addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', hide);
  addEventListener('blur', hide);
}
