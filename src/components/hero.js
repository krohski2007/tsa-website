/**
 * Hero (v11): a GFX data-poster (STYLE-RULE ref 08/09/12), in three depth layers:
 *   1. atmosphere (soft): perspective grid floor, contour lines, dot grid, fog;
 *   2. the engraved TSA clock above the 3D terrain;
 *   3. the HUD with its registration code, coordinates and Christmas countdown.
 * Real content (title, mission, actions, the four Divisions) sits on flat, readable ground.
 * Motion: a one-time boot (lines extend, code scrambles, object uncovers) and a small pointer
 * parallax. Transforms and opacity only; nothing runs with effects off or reduced motion.
 */
import { html, raw } from '../utils/dom.js';
import { t, L } from '../i18n/index.js';
import { insignia } from './icons.js';
import { garland, flake } from '../gfx/lights.js';
import { alps } from '../gfx/alps.js';
import { clockPrint } from '../gfx/clock-print.js';
import { ctaButton } from './navigation.js';
import { atmo, barcode, pixels, brackets, ghost, leader, termlog, typeLog, scramble } from '../gfx/index.js';
import { site } from '../data/content.js';
import { divisions, divisionStats } from '../data/organization.js';
import { follower, pauseOffscreen, still, OUT } from '../effects/motion.js';
import { holdReveal } from './page-transition.js';

const SNAP = 'cubic-bezier(0.7, 0, 0.2, 1)';
const CODE = 'ETMI-00·01';
const LOG = ['// NODE_00 ONLINE'];
let played = false;
function unit(d, i) {
  const s = divisionStats(d.id);
  return html`<li class="dstrip__item ${d.sealed ? 'is-sealed' : ''}" style="--div:${d.accent}">
    <a href="#/divisions/${d.id}" aria-label="${t('p8.hero.toRealm', { name: d.name })}" ${d.sealed ? raw('data-locked') : ''}>
      <span class="dstrip__mark" ${d.sealed ? raw('data-lock') : ''}>${insignia({ glyph: d.glyph, title: '', strokeWidth: 1.6 })}</span>
      <span class="dstrip__name">${d.name}</span>
      <span class="dstrip__sub">${d.sealed ? html`${flake} ${t('christmas.frozen')}` : html`${d.specialization ? L(d.specialization) : ''} <b>· ${t('home2.org.teams', { n: s.teams })}</b>`}</span>
      <span class="dstrip__no" aria-hidden="true">0${i + 1}</span>
    </a></li>`;
}

export function heroSection(alt) {
  return html`<section class="hero" aria-labelledby="hero-title">
    ${atmo('tsa-hero', { lines: 0 })}
    ${ghost('ETERNAL', { cls: 'hero__ghost' })}
    ${garland({ cls: 'hero__lights', spans: 6, sag: 22 })}

    <div class="container poster">
      ${alps()}
      <div class="poster__stamp" aria-hidden="true">
        <span class="stamp__code"><i class="stamp__corner"></i>//HQ-INTERMEDIA</span>
        <span class="stamp__coord">00°00'00" N · ∞°00'00" E</span>
        <span class="stamp__bar">${barcode('TSA-HQ', { h: 30, bars: 52 })}</span>
        ${termlog(LOG, { cls: 'obj__log' })}
      </div>

      <div class="poster__text">
        <p class="poster__tag"><svg viewBox="-32 -32 64 64" aria-hidden="true"><use href="#ice-crystal"/></svg>
          <span>${t('christmas.edition')}</span><span>${site.universe}</span></p>
        <h1 class="poster__title" id="hero-title"><span class="poster__title-in">TSA</span><i class="poster__wipe" aria-hidden="true"></i></h1>
        <p class="poster__full">${site.fullName}</p>
        <p class="poster__lead">${t('p8.hero.lead')}</p>
        <div class="poster__ctas">${ctaButton('btn')}<a class="btn btn--ghost" href="#world">${t('home.enter')}</a></div>
      </div>

      <figure class="obj" role="img" aria-label="${alt}">
        <div class="obj__hud" aria-hidden="true">
          ${leader({ label: html`ET:MI // <b>${t('christmas.clock')}</b>`, value: '1129.40', cls: 'obj__leader' })}
          <span class="obj__x obj__x--a">✕</span><span class="obj__x obj__x--b">✕</span>
          <span class="obj__px">${pixels('obj-a', 7)}</span>
          <span class="obj__count"><span>${t('christmas.tminus')} // 25.12</span><b data-xmas>&nbsp;</b></span>
        </div>
        <div class="obj__stage">
          <div class="obj__body core" data-core>${clockPrint()}</div>
          <span class="id__num" aria-hidden="true">[ <span data-scramble>${CODE}</span> ]</span>
        </div>
        ${brackets()}
      </figure>

      <p class="poster__wide" aria-hidden="true"><span>${t('site.slogan')}</span><i></i><b>&gt;&gt;</b></p>
    </div>

    <div class="dstrip">
      <div class="container dstrip__in">
        <div class="dstrip__deck">
          <div class="dstrip__rail" aria-hidden="true"><i class="dstrip__cursor"></i></div>
          <ul class="dstrip__list" aria-label="${t('p8.hero.realms')}">${divisions.map(unit)}</ul>
        </div>
        <span class="dstrip__code" aria-hidden="true">■□//TSA-00 &lt;&lt; [*VIGILIA] <i>▼</i></span>
      </div>
    </div>
  </section>`;
}

/**
 * The Division strip's index rail: a gold cursor steps from one Division to the next every few seconds
 * and lights the one it rests on; pointing at or focusing a Division sends the cursor there instead.
 * With motion off the cursor stays put (it still follows the pointer, without the slide).
 */
const INDEX_MS = 3200;
function indexStrip(deck) {
  const items = [...deck.querySelectorAll('.dstrip__item')];
  if (!items.length) return () => {};
  let at = 0; let held = false; let seen = true;
  const cols = () => parseInt(getComputedStyle(deck).getPropertyValue('--cols'), 10) || items.length;
  const go = (i) => {
    at = i;
    deck.style.setProperty('--at', String(i % cols()));
    items.forEach((n, k) => n.classList.toggle('is-lit', k === i));
  };
  const step = () => { if (!held && seen && !document.hidden && !still() && !document.documentElement.classList.contains('perf-lite')) go((at + 1) % items.length); };
  const hold = (e) => { const li = e.target.closest?.('.dstrip__item'); if (li) { held = true; go(items.indexOf(li)); } };
  const release = () => { held = false; };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
  io.observe(deck);
  deck.addEventListener('pointerover', hold);
  deck.addEventListener('focusin', hold);
  deck.addEventListener('pointerleave', release);
  deck.addEventListener('focusout', release);
  go(0);
  const timer = setInterval(step, INDEX_MS);
  return () => {
    clearInterval(timer); io.disconnect();
    deck.removeEventListener('pointerover', hold); deck.removeEventListener('focusin', hold);
    deck.removeEventListener('pointerleave', release); deck.removeEventListener('focusout', release);
  };
}

/** Days, hours and minutes to Christmas Day (local time). After the 25th it wishes a merry Christmas. */
function countdown(el) {
  if (!el) return () => {};
  let timer;
  const tick = () => {
    clearTimeout(timer);
    if (document.hidden) return;
    const now = new Date();
    // Keep the countdown aligned to the local minute after a background tab resumes.
    timer = setTimeout(tick, 60000 - now.getTime() % 60000);
    const day = new Date(now.getFullYear(), 11, 25);
    const p = (n) => String(n).padStart(2, '0');
    if (now >= day) { el.textContent = now.getDate() <= 26 && now.getMonth() === 11 ? t('christmas.merry') : ''; return; }
    const m = Math.ceil((day - now) / 60000);
    el.textContent = t('christmas.left', { d: p(Math.floor(m / 1440)), h: p(Math.floor(m / 60) % 24), m: p(m % 60) });
  };
  tick();
  document.addEventListener('visibilitychange', tick);
  return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', tick); };
}

export function mountHero(root) {
  const hero = root.querySelector('.hero');
  if (!hero) return () => {};
  const deck = hero.querySelector('.dstrip__deck');
  const stopIndex = deck ? indexStrip(deck) : () => {};

  const hud = hero.querySelector('.obj__hud');
  const off = pauseOffscreen([hero]);
  const stopFloor = pauseOffscreen(hero.querySelectorAll('.atmo__floor'), '0px');
  const f = follower((x, y) => {
    hud.style.transform = `translate(${(x * 8).toFixed(1)}px, ${(y * 5).toFixed(1)}px)`;
  }, { speed: 4 });
  const onMove = (e) => { if (!still() && scrollY < innerHeight) f.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); };
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) addEventListener('pointermove', onMove, { passive: true });

  // Boot sequence, once per visit. Text never waits for images.
  let tm = 0; let stopScramble = null;
  if (!played && !still()) {
    played = true;
    const o = { easing: OUT, fill: 'backwards' };
    const q = (s) => hero.querySelectorAll(s);
    q('.poster__wipe').forEach((n) => n.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 560, easing: SNAP, fill: 'both', delay: 120 }));
    q('.poster__text > :not(.poster__title)').forEach((n, i) => n.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { ...o, duration: 420, delay: 300 + i * 70 }));
    q('.obj__body').forEach((n) => n.animate([{ opacity: 0, transform: 'translateX(40px) scale(0.98)' }, { opacity: 1, transform: 'none' }], { ...o, duration: 700, delay: 160 }));
    q('.gfx-lead__line, .poster__wide i').forEach((n, i) => n.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 520, easing: SNAP, fill: 'backwards', delay: 380 + i * 90 }));
    q('.poster__stamp > *, .gfx-lead__label, .obj__x, .gfx-br').forEach((n, i) => n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'steps(3)', fill: 'backwards', delay: 260 + i * 45 }));
    q('.dstrip__rail').forEach((n) => n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: 'backwards', delay: 480 }));
    q('.dstrip__item').forEach((n, i) => n.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { ...o, duration: 380, delay: 520 + i * 70 }));
    const stopLog = typeLog(hero.querySelector('.gfx-log'), { delay: 700 });
    tm = setTimeout(() => { const stops = [...hero.querySelectorAll('[data-scramble]')].map((n) => scramble(n)); stopScramble = () => { stops.forEach((f) => f()); stopLog(); }; }, 420);
  }
  const stopCount = countdown(hero.querySelector('[data-xmas]'));
  // The line print remains on screen on browsers without WebGL.
  let map = null; let gone = false;
  const stage = hero.querySelector('[data-core]');
  // the route shutter stays shut until the clock has compiled and drawn its first frame
  holdReveal(import('../three/tsa-clock.js').then(async ({ createClock }) => {
    if (gone) return;
    map = await createClock(stage, still);
    if (gone) map?.dispose();
    else if (map) stage.classList.add('is-ready');
  }).catch(() => stage.classList.remove('is-ready')));
  return () => { gone = true; stopIndex(); stopCount(); map?.dispose(); clearTimeout(tm); stopScramble?.(); off(); stopFloor(); f.stop(); removeEventListener('pointermove', onMove); };
}
