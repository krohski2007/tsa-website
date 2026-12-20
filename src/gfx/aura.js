/**
 * Frames for the faces of the people who run TSA (styles in gfx.css, .aura):
 *  - an admin online wears a ring of light that turns round the face;
 *  - the owner ("storm"): online, blue lightning crackles round the ring;
 *  - a signature "flame" frame (given by the server, see FRAMES in server/app.js): online, red fire with
 *    pale-blue fire in front licks up the sides and over the top, embers rising;
 *  - offline, every frame is the plain one;
 *  - anyone else: a plain frame with two corner ticks.
 * Motion is transform/opacity only and stops with the effects toggle, perf-lite and reduced motion
 * (the ring then stands still; lightning and fire are hidden, the frame stays).
 */
import { html, raw } from '../utils/dom.js';

const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const n = (v) => v.toFixed(1);

/* The frame is 0..100 in these drawings; each overlay overhangs it by the viewBox margins. */

/* jagged arcs along the edge, mostly outside it, each flashing on its own beat */
const ZAP = (() => {
  const r = rng(11);
  const at = (t) => { const f = (t % 1) * 100; return [[f, 0], [100, f], [100 - f, 100], [0, 100 - f]][Math.floor(t) % 4]; };
  const out = (t) => [[0, -1], [1, 0], [0, 1], [-1, 0]][Math.floor(t) % 4];
  const bolts = [];
  for (let i = 0; i < 11; i++) {
    const start = r() * 4; const len = 0.3 + r() * 0.55; const steps = 8;
    let d = '';
    for (let k = 0; k <= steps; k++) {
      const t = (start + (len * k) / steps) % 4; const [x, y] = at(t); const [nx, ny] = out(t);
      const jag = k === 0 || k === steps ? -4 : r() * 8.5 - 2;
      d += `${k ? 'L' : 'M'}${n(x + nx * (jag + 4))} ${n(y + ny * (jag + 4))}`;
    }
    for (const fork of [0.35, 0.7]) {
      const tb = (start + len * fork) % 4; const [bx, by] = at(tb); const [nx, ny] = out(tb);
      d += `M${n(bx + nx * 4)} ${n(by + ny * 4)}l${n(nx * 7 + (r() * 2 - 1) * 5)} ${n(ny * 7 + (r() * 2 - 1) * 5)}l${n(nx * 5 + (r() * 2 - 1) * 5)} ${n(ny * 5 + (r() * 2 - 1) * 5)}`;
    }
    bolts.push(`<g style="animation-duration:${(1.1 + r() * 0.9).toFixed(2)}s;animation-delay:${(-r() * 2).toFixed(2)}s"><path class="aura__arc" d="${d}"/><path d="${d}"/></g>`);
  }
  return `<svg class="aura__zap" viewBox="-12 -12 124 124" preserveAspectRatio="none" aria-hidden="true">${bolts.join('')}</svg>`;
})();

/* Two fires for one person with two powers: red takes the left half, pale blue the right, and the two
   cross over each other at the top. Tongues rise from the top edge and lean off the sides. */
const FIRE = (() => {
  const r = rng(5);
  const tongue = (x, y, w, h) => `M${n(x - w / 2)} ${n(y)}C${n(x - w / 2)} ${n(y - h * 0.5)} ${n(x - w * 0.05)} ${n(y - h * 0.62)} ${n(x)} ${n(y - h)}`
    + `C${n(x + w * 0.2)} ${n(y - h * 0.58)} ${n(x + w / 2)} ${n(y - h * 0.45)} ${n(x + w / 2)} ${n(y)}Q${n(x)} ${n(y + w * 0.45)} ${n(x - w / 2)} ${n(y)}Z`;
  const parts = [];
  const lick = (x, y, w, h, lean, cls) => parts.push(`<g transform="rotate(${n(lean)} ${n(x)} ${n(y)})"><path class="${cls}" style="animation-duration:${(0.45 + r() * 0.45).toFixed(2)}s;animation-delay:${(-r()).toFixed(2)}s" d="${tongue(x, y, w, h)}"/></g>`);
  const kind = (x) => (x < 50 ? 'aura__flame' : 'aura__flame is-ice');
  // the outer row: big tongues along the top, each half in its own colour
  for (let i = 0; i < 8; i++) { const x = 3 + i * 13.4 + (r() * 3 - 1.5); if (Math.abs(x - 50) < 8) continue; lick(x, 2, 15 + r() * 4, 20 + r() * 13, (x - 50) * 0.25 + (r() * 8 - 4), kind(x)); }
  // the sides: red climbs the left edge, blue the right
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) lick(side < 0 ? -2 : 102, 94 - i * 24 + r() * 4, 12 + r() * 3, 15 + r() * 10, side * (22 + r() * 12), kind(side < 0 ? 0 : 100));
  // the crossing: a red tongue leaning right and a blue one leaning left, tallest of all
  lick(43, 2, 17, 38, 16, 'aura__flame');
  lick(57, 2, 17, 38, -16, 'aura__flame is-ice');
  // the inner row: smaller tongues of the same colours, flickering faster in front
  for (let i = 0; i < 6; i++) { const x = 9 + i * 16.4 + (r() * 4 - 2); lick(x, 1, 9 + r() * 3, 11 + r() * 9, (x - 50) * 0.2 + (r() * 8 - 4), `${kind(x)} is-front`); }
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) lick(side < 0 ? -1 : 101, 82 - i * 26 + r() * 4, 7 + r() * 2, 9 + r() * 7, side * (20 + r() * 10), `${kind(side < 0 ? 0 : 100)} is-front`);
  const embers = Array.from({ length: 10 }, (_, i) => { const x = 6 + r() * 88; return `<rect class="aura__ember ${x < 50 ? 'is-left' : 'is-ice'}" x="${n(x)}" y="${n(-4 - r() * 8)}" width="2.4" height="2.4" style="animation-duration:${(1.3 + r() * 1).toFixed(2)}s;animation-delay:${(-r() * 2.3).toFixed(2)}s"/>`; });
  const defs = '<defs><linearGradient id="aura-red" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color:var(--flame-red)"/><stop offset="0.65" style="stop-color:var(--flame-red);stop-opacity:.8"/><stop offset="1" style="stop-color:var(--flame-ember);stop-opacity:.15"/></linearGradient>'
    + '<linearGradient id="aura-ice" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color:var(--flame-ice)"/><stop offset="0.65" style="stop-color:var(--flame-ice);stop-opacity:.85"/><stop offset="1" style="stop-color:var(--flame-core);stop-opacity:.2"/></linearGradient>'
    + '<linearGradient id="aura-red-hot" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color:var(--flame-ember)"/><stop offset="1" style="stop-color:var(--flame-red);stop-opacity:.2"/></linearGradient>'
    + '<linearGradient id="aura-ice-hot" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color:var(--flame-core)"/><stop offset="1" style="stop-color:var(--flame-ice);stop-opacity:.2"/></linearGradient></defs>';
  return `<svg class="aura__fire" viewBox="-18 -32 136 144" preserveAspectRatio="none" aria-hidden="true">${defs}${parts.join('')}${embers.join('')}</svg>`;
})();

const LOOKS = {
  storm: ZAP,
  flame: FIRE,
  ring: '',
};

/** Wraps a face (markup) in its frame. role: 'owner' | 'admin' | other; frame: a signature frame name
 *  from the server ('flame'); online: whether they are here now (lightning, fire and the ring need it). */
export function aura(faceMarkup, { role, frame, online = true, cls = '' } = {}) {
  const look = frame === 'flame' ? 'flame' : role === 'owner' ? 'storm' : role === 'admin' ? 'ring' : '';
  const lit = !!look && online !== false;
  const kit = LOOKS[look];
  return html`<span class="aura ${look ? `is-${look}` : ''} ${lit ? 'is-lit' : ''} ${cls}">${lit ? html`<i class="aura__ring" aria-hidden="true"><i></i></i>` : ''}${faceMarkup}${lit && kit ? raw(kit) : ''}</span>`;
}
