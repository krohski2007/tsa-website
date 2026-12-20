/**
 * Route change: the TSA transit shutter, the site's signature horizontal wipe, dressed for winter.
 *   cover   — a deep slab with a gold rule and a frosted lip sweeps in from the left, pushing a
 *             spray of powder snow ahead of it; the destination code types onto it;
 *   swap    — the router builds the next page underneath (module load, WebGL teardown and first
 *             paint all happen while the screen is covered, so the hitch never shows);
 *   reveal  — the slab carries on off to the right. The new page's entrances are held and let go
 *             as the slab's trailing edge passes over them, and a little snow it shook loose
 *             drifts down behind it and melts.
 * Transform and opacity only. Effects off / reduced motion: an instant swap. perf-lite: the slab
 * alone, no snow.
 */
import { still } from '../effects/motion.js';
import { pulse } from './rgb-effect.js';
import { nav } from '../data/content.js';
import { t } from '../i18n/index.js';
import { html, raw } from '../utils/dom.js';

const IN = 'cubic-bezier(0.75, 0, 0.25, 1)';   // cover: gathers, then lands flat
const OUT = 'cubic-bezier(0.6, 0, 0.3, 1)';     // reveal: leaves a touch quicker than it came
const COVER = 380, REVEAL = 600;
const AWAY_L = 'translate3d(calc(-100% - 360px), 0, 0)'; // past the left edge, spray included
const SHUT = 'translate3d(0, 0, 0)';
const AWAY_R = 'translate3d(calc(100% + 60px), 0, 0)';

let gen = 0, el = null, slab = null, settle = null, covering = null, motion = null, waiting = [], holds = [];
const lite = () => document.documentElement.classList.contains('perf-lite');
const tick = () => new Promise((r) => { const t0 = setTimeout(() => r(performance.now()), 100); requestAnimationFrame((t) => { clearTimeout(t0); r(t); }); });
/** Wait (under the slab) until the new page has stopped working: what it asked us to wait for, then
 *  three smooth frames in a row. Capped, so a slow device still gets its page. */
async function settled(cap = 900) {
  const t0 = performance.now(), sleep = new Promise((r) => setTimeout(r, cap * 0.7));
  await Promise.race([Promise.allSettled(holds), sleep]);
  holds = [];
  let last = await tick(), calm = 0;
  while (calm < 3 && performance.now() - t0 < cap) { const t = await tick(); calm = t - last < 26 ? calm + 1 : 0; last = t; }
}

// Seeded so the snow looks the same every time (and costs nothing to lay out).
function flakes(n, w, h, seed, { crystals = 0, bias = 0, size = 1 } = {}) {
  let s = seed;
  const rand = () => (s = s * 16807 % 2147483647) / 2147483647;
  return Array.from({ length: n }, (_, i) => {
    const x = bias ? Math.pow(rand(), bias) * w : rand() * w, y = rand() * h;
    return i < crystals
      ? `<use href="#ice-crystal" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(0.16 + rand() * 0.2).toFixed(2)})" opacity="${(0.5 + rand() * 0.5).toFixed(2)}"/>`
      : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${((0.8 + rand() * rand() * 3.4) * size).toFixed(1)}" opacity="${(0.35 + rand() * 0.65).toFixed(2)}"/>`;
  }).join('');
}

// The lip: a frosted, icicled edge drawn down the slab's leading side (stretched to any height).
function lip() {
  let s = 7, d = 'M0 0';
  const rand = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let y = 0; y < 1000;) {
    const step = 14 + rand() * 22, reach = 6 + rand() * (rand() < 0.22 ? 30 : 12);
    d += ` L${reach.toFixed(1)} ${(y + step * 0.45).toFixed(1)} L${(rand() * 3).toFixed(1)} ${(y + step).toFixed(1)}`;
    y += step;
  }
  return `${d} L0 1000 Z`;
}

function build() {
  el = document.createElement('div');
  el.className = 'transit';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = String(html`<div class="transit__slab">
      <i class="transit__grid"></i>
      <svg class="transit__plane" viewBox="0 0 1700 1000" preserveAspectRatio="xMidYMid slice">${raw(flakes(150, 1700, 1000, 11, { crystals: 6 }))}</svg>
      <svg class="transit__plane transit__plane--near" viewBox="0 0 1700 1000" preserveAspectRatio="xMidYMid slice">${raw(flakes(46, 1700, 1000, 29, { crystals: 3 }))}</svg>
      <div class="transit__label">
        <svg class="transit__ice" viewBox="-32 -32 64 64"><use href="#ice-crystal"/></svg>
        <span class="transit__code">TSA // TRANSIT</span>
        <strong class="transit__to" data-to></strong>
        <span class="transit__name" data-name></span>
        <i class="transit__run"></i>
      </div>
      <i class="transit__rule"></i>
      <svg class="transit__lip" viewBox="0 0 40 1000" preserveAspectRatio="none"><path d="${lip()}"/></svg>
      <span class="transit__spray"><i class="transit__cloud"></i>
        <svg class="transit__puff transit__puff--a" viewBox="0 0 300 1000" preserveAspectRatio="none">${raw(flakes(90, 300, 1000, 41, { bias: 2.2, size: 1.7, crystals: 4 }))}</svg>
        <svg class="transit__puff transit__puff--b" viewBox="0 0 300 1000" preserveAspectRatio="none">${raw(flakes(50, 260, 1000, 53, { bias: 1.6, size: 2.2 }))}</svg>
      </span>
    </div>`);
  slab = el.firstElementChild;
  settle = document.createElement('div');
  settle.className = 'transit-settle';
  settle.setAttribute('aria-hidden', 'true');
  document.body.append(el, settle);
}

function label(navId) {
  const item = nav.find((n) => n.id === navId);
  el.querySelector('[data-to]').textContent = item ? `${item.num} // ${item.code}` : '00 // NULLUS';
  el.querySelector('[data-name]').textContent = item ? t(item.key) : '';
}

/** Where the slab is right now (px), so an interrupted wipe turns round from there. */
function at() {
  const m = getComputedStyle(slab).transform;
  return m && m !== 'none' ? `translate3d(${new DOMMatrixReadOnly(m).m41}px, 0, 0)` : null;
}

/** Cover the screen. Resolves when it is covered; a second call while covering joins the same one. */
export function cover(navId) {
  if (still()) return Promise.resolve();
  if (covering) return covering;
  if (!el) build();
  label(navId);
  const from = motion ? at() : null; // turned back mid-reveal: close again from where it is
  motion?.cancel();
  el.classList.add('is-on', 'is-cover');
  el.classList.remove('is-reveal');
  const page = document.querySelector('#main > .page');
  if (page) page.style.pointerEvents = 'none';
  const run = slab.animate([{ transform: from || AWAY_L }, { transform: SHUT }], { duration: from ? COVER * 0.7 : COVER, easing: IN, fill: 'forwards' });
  motion = run;
  const tag = el.querySelector('.transit__label');
  tag.animate([{ opacity: 0, transform: 'translateX(-28px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: COVER * 0.55, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' });
  el.querySelector('.transit__run').animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 700, delay: COVER * 0.6, easing: 'cubic-bezier(0.3, 0, 0.2, 1)', fill: 'backwards' });
  covering = run.finished.then(() => {}, () => {});
  return covering;
}

/**
 * Call when the next page is in the DOM. Without a cover (first load, same page) it only stamps
 * the title. With one, it waits for the page to paint, then takes the slab away.
 */
export async function reveal(root) {
  const title = root.querySelector('[data-rgb-title]');
  if (!covering) { holds = []; pulse(title); flush(0); return; }
  const my = ++gen;
  await covering;
  await settled(); // the new page paints and finishes its heavy start-up under the slab
  if (my !== gen) return; // a newer page arrived while this one settled: it takes the slab away
  covering = null;
  const anims = hold(root);
  el.classList.remove('is-cover');
  el.classList.add('is-reveal');
  const run = slab.animate([{ transform: SHUT }, { transform: AWAY_R }], { duration: REVEAL, easing: OUT, fill: 'forwards' });
  motion = run;
  release(anims);
  flush(REVEAL * 0.3);
  pulse(title, { delay: REVEAL * 0.22 });
  if (!lite()) snowfall();
  run.finished.then(() => {
    if (motion !== run) return;
    motion = null;
    run.cancel();
    el.classList.remove('is-on', 'is-reveal');
  }, () => {});
}

/** A page that starts something heavy (WebGL, a big first draw) hands its promise here, and the
 *  shutter stays shut until it is done (or a cap runs out). No-op without a transition. */
export function holdReveal(promise) {
  if (covering && promise?.then) holds.push(promise);
}

/** Run fn once the page can be seen (as the slab starts to leave), or on the next frame. */
export function onReveal(fn) {
  if (!covering) { requestAnimationFrame(fn); return; }
  waiting.push(fn);
}
function flush(delay) {
  const list = waiting; waiting = [];
  list.forEach((fn) => setTimeout(fn, delay));
}

// The trailing edge crosses x (0..1 of the screen) at about this point of the reveal (OUT curve).
const passAt = (x) => REVEAL * (0.18 + 0.62 * Math.min(1, Math.max(0, x)));

/** Pause the new page's one-off entrances that already started under the slab… */
function hold(root) {
  const list = root.getAnimations({ subtree: true }).filter((a) => {
    const tm = a.effect?.getComputedTiming();
    return a.timeline === document.timeline && tm && Number.isFinite(tm.endTime) && tm.iterations !== Infinity; // scroll-linked ones stay linked
  });
  list.forEach((a) => a.pause());
  return list;
}
/** …and let each go as the slab uncovers it, left to right. */
function release(list) {
  const w = innerWidth;
  list.forEach((a) => {
    const target = a.effect?.target;
    const r = target?.getBoundingClientRect?.();
    setTimeout(() => { try { a.play(); } catch { /* removed */ } }, r ? passAt((r.left + r.width * 0.3) / w) : 0);
  });
}

/** Snow shaken off the slab's trailing edge: it settles over the new page and melts. */
function snowfall() {
  const w = innerWidth, h = innerHeight, n = w < 700 ? 10 : 18;
  for (let i = 0; i < n; i++) {
    const f = document.createElement('i');
    f.className = 'transit-settle__flake';
    const x = (i + Math.random()) / n, s = 3 + Math.random() * 5;
    Object.assign(f.style, { left: `${(x * w).toFixed(0)}px`, top: `${(Math.random() * h * 0.9).toFixed(0)}px`, width: `${s.toFixed(1)}px`, height: `${s.toFixed(1)}px` });
    settle.append(f);
    const dx = -14 + Math.random() * 40, dy = 40 + Math.random() * 90;
    f.animate([
      { opacity: 0, transform: 'translate(-18px, 0) scale(.5)' },
      { opacity: 0.95, transform: 'translate(0, 6px) scale(1)', offset: 0.14 },
      { opacity: 0, transform: `translate(${dx.toFixed(0)}px, ${dy.toFixed(0)}px) scale(.3)` },
    ], { duration: 1300 + Math.random() * 900, delay: passAt(x), easing: 'cubic-bezier(0.25, 0.6, 0.4, 1)', fill: 'backwards' })
      .finished.then(() => f.remove(), () => f.remove());
  }
}
