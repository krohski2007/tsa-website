/**
 * Frames for the faces of the people who run TSA (styles in gfx.css, .aura):
 *  - an admin online wears a ring of light that turns round the face;
 *  - the owner's frame is a chamfered "storm" frame with terminals; online, blue lightning crackles round it;
 *  - a signature "flame" frame (given by the server, see FRAMES in server/app.js): online, red fire with
 *    pale-blue fire in front licks up the sides and over the top, embers rising;
 *  - anyone else: a plain frame with two corner ticks.
 * Motion is transform/opacity only and stops with the effects toggle, perf-lite and reduced motion
 * (the ring then stands still; lightning and fire are hidden, the frame stays).
 */
import { html, raw } from '../utils/dom.js';

const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const n = (v) => v.toFixed(1);

/* The frame is 0..100 in these drawings; each overlay overhangs it by the viewBox margins. */

/* storm: a chamfered outline with a terminal at the middle of each side */
const STORM_SHAPE = '<svg class="aura__shape" viewBox="-12 -12 124 124" preserveAspectRatio="none" aria-hidden="true">'
  + '<path d="M8-5H92L105 8V92L92 105H8L-5 92V8Z"/><path class="aura__term" d="M38-9H62M38 109H62M-9 38V62M109 38V62"/></svg>';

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

/* flame: a red outline round a pale-blue one */
const FLAME_SHAPE = '<svg class="aura__shape" viewBox="-12 -12 124 124" preserveAspectRatio="none" aria-hidden="true">'
  + '<path d="M-5 105V6L6-5H94L105 6V105Z"/><path class="aura__inner" d="M-1.5 101.5V-1.5H101.5V101.5Z"/></svg>';

/* tongues of fire: red behind, pale blue in front, rising from the top and leaning off the sides */
const FIRE = (() => {
  const r = rng(5);
  const tongue = (x, y, w, h) => `M${n(x - w / 2)} ${n(y)}C${n(x - w / 2)} ${n(y - h * 0.5)} ${n(x - w * 0.05)} ${n(y - h * 0.62)} ${n(x)} ${n(y - h)}`
    + `C${n(x + w * 0.2)} ${n(y - h * 0.58)} ${n(x + w / 2)} ${n(y - h * 0.45)} ${n(x + w / 2)} ${n(y)}Q${n(x)} ${n(y + w * 0.45)} ${n(x - w / 2)} ${n(y)}Z`;
  const parts = [];
  const lick = (x, y, w, h, lean, cls) => parts.push(`<g transform="rotate(${n(lean)} ${n(x)} ${n(y)})"><path class="${cls}" style="animation-duration:${(0.45 + r() * 0.45).toFixed(2)}s;animation-delay:${(-r()).toFixed(2)}s" d="${tongue(x, y, w, h)}"/></g>`);
  for (let i = 0; i < 7; i++) { const x = 4 + i * 15.3 + (r() * 4 - 2); lick(x, 2, 15 + r() * 4, 20 + r() * 13, (x - 50) * 0.25 + (r() * 10 - 5), 'aura__flame'); }
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) lick(side < 0 ? -2 : 102, 94 - i * 24 + r() * 4, 11 + r() * 3, 14 + r() * 9, side * (22 + r() * 12), 'aura__flame');
  for (let i = 0; i < 6; i++) { const x = 11 + i * 15.6 + (r() * 4 - 2); lick(x, 1, 9 + r() * 3, 11 + r() * 9, (x - 50) * 0.2 + (r() * 8 - 4), 'aura__flame is-ice'); }
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) lick(side < 0 ? -1 : 101, 82 - i * 26 + r() * 4, 7 + r() * 2, 9 + r() * 7, side * (20 + r() * 10), 'aura__flame is-ice');
  const embers = Array.from({ length: 8 }, (_, i) => `<rect class="aura__ember ${i % 2 ? 'is-ice' : ''} ${i % 3 ? '' : 'is-left'}" x="${n(6 + r() * 88)}" y="${n(-4 - r() * 8)}" width="2.4" height="2.4" style="animation-duration:${(1.3 + r() * 1).toFixed(2)}s;animation-delay:${(-r() * 2.3).toFixed(2)}s"/>`);
  const defs = '<defs><linearGradient id="aura-red" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color:var(--flame-red)"/><stop offset="0.65" style="stop-color:var(--flame-red);stop-opacity:.8"/><stop offset="1" style="stop-color:var(--flame-ember);stop-opacity:.15"/></linearGradient>'
    + '<linearGradient id="aura-ice" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color:var(--flame-ice)"/><stop offset="1" style="stop-color:var(--flame-core);stop-opacity:.25"/></linearGradient></defs>';
  return `<svg class="aura__fire" viewBox="-18 -32 136 144" preserveAspectRatio="none" aria-hidden="true">${defs}${parts.join('')}${embers.join('')}</svg>`;
})();

const LOOKS = {
  storm: { shape: STORM_SHAPE, live: ZAP },
  flame: { shape: FLAME_SHAPE, live: FIRE },
  ring: { shape: '', live: '' },
};

/** Wraps a face (markup) in its frame. role: 'owner' | 'admin' | other; frame: a signature frame name
 *  from the server ('flame'); online: whether they are here now (lightning, fire and the ring need it). */
export function aura(faceMarkup, { role, frame, online = true, cls = '' } = {}) {
  const look = frame === 'flame' ? 'flame' : role === 'owner' ? 'storm' : role === 'admin' ? 'ring' : '';
  const lit = !!look && online !== false;
  const kit = LOOKS[look];
  return html`<span class="aura ${look ? `is-${look}` : ''} ${lit ? 'is-lit' : ''} ${cls}">${lit ? html`<i class="aura__ring" aria-hidden="true"><i></i></i>` : ''}${faceMarkup}${kit ? raw(kit.shape) : ''}${lit && kit ? raw(kit.live) : ''}</span>`;
}
