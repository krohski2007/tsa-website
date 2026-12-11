/**
 * Hero (v11): a GFX data-poster (STYLE-RULE ref 08/09/12), in three depth layers:
 *   1. atmosphere (soft): perspective grid floor, contour lines, dot grid, fog;
 *   2. one hero object (sharp): the headquarters, SEALED. Only its silhouette shows, in total
 *      darkness with a thin rim of light; a seal sits on the clock core and two bands of seal
 *      tape cross it. The image is used only as a mask, so none of its detail is ever visible;
 *   3. flat HUD (aria-hidden): registry code in brackets, barcode, coordinates, a terminal log,
 *      a redacted leader line, corner brackets. The log ends in ACCESS // DENIED.
 * Real content (title, mission, actions, the four Divisions) sits on flat, readable ground.
 * Motion: a one-time boot (lines extend, code scrambles, object uncovers) and a small pointer
 * parallax. Transforms and opacity only; nothing runs with effects off or reduced motion.
 */
import { html, raw } from '../utils/dom.js';
import { asset } from '../utils/asset.js';
import { t, L } from '../i18n/index.js';
import { icons, insignia } from './icons.js';
import { ctaButton } from './navigation.js';
import { atmo, barcode, bits, pixels, brackets, leader, termlog, typeLog, scramble } from '../gfx/index.js';
import { site } from '../data/content.js';
import { divisions, divisionStats } from '../data/organization.js';
import { follower, pauseOffscreen, still, OUT } from '../effects/motion.js';

const A = (n) => asset(`assets/v8/${n}.webp`);
const SNAP = 'cubic-bezier(0.7, 0, 0.2, 1)';
const CODE = 'ETMI-00·01';
const LOG = ['C:\\TSA> HANDSHAKE NODE_00', '[SYS] CLEARANCE LEVEL ...... INSUFFICIENT', '[SYS] NODE_00 // SIGILLATUM', '[SYS] ACCESS // DENIED'];
/** The seal: a ring of Latin around the TSA insignia (unchanged), struck over the clock core. */
const SEAL_TXT = 'SIGILLUM TEMPORIS · ACCESSUS NEGATUR · NODE 00 · ';
const sealRing = raw(`<svg class="seal__ring" viewBox="-100 -100 200 200" fill="none"><defs><path id="seal-path" d="M0 -78a78 78 0 1 1 0 156a78 78 0 1 1 0 -156"/></defs><circle r="96"/><circle r="90" stroke-dasharray="1 4"/><circle r="66"/><text><textPath href="#seal-path" textLength="486">${SEAL_TXT.repeat(2).trim()}</textPath></text></svg>`);
const tape = (cls) => html`<span class="obj__tape ${cls}"><span>${Array.from({ length: 6 }, () => `${t('p8.hero.seal')} // SIGILLATUM // ACCESS DENIED // `).join('')}</span></span>`;
let played = false;

function unit(d, i) {
  const s = divisionStats(d.id);
  return html`<li class="dstrip__item ${d.sealed ? 'is-sealed' : ''}" style="--div:${d.accent}">
    <a href="#/divisions/${d.id}" aria-label="${t('p8.hero.toRealm', { name: d.name })}" ${d.sealed ? raw('data-locked') : ''}>
      <span class="dstrip__mark" ${d.sealed ? raw('data-lock') : ''}>${insignia({ glyph: d.glyph, title: '', strokeWidth: 1.6 })}</span>
      <span class="dstrip__name">${d.name}</span>
      <span class="dstrip__sub">${d.sealed ? html`${icons.lock} ${t('home2.org.sealed')}` : html`${d.specialization ? L(d.specialization) : ''} <b>· ${t('home2.org.teams', { n: s.teams })}</b>`}</span>
      <span class="dstrip__no" aria-hidden="true">0${i + 1}</span>
    </a></li>`;
}

export function heroSection(alt) {
  const img = A('castle-night');
  return html`<section class="hero" aria-labelledby="hero-title" style="--obj:url('${new URL(img, document.baseURI).href}')">
    ${atmo('tsa-hero', { lines: 18 })}

    <div class="container poster">
      <div class="poster__stamp" aria-hidden="true">
        <span class="stamp__code"><i class="stamp__corner"></i>//HQ-INTERMEDIA</span>
        <span class="stamp__coord">00°00'00" N · ∞°00'00" E</span>
        <span class="stamp__bar">${barcode('TSA-HQ', { h: 30, bars: 52 })}</span>
        <span class="stamp__bits">${bits('TSA-HQ', 16)}■</span>
      </div>

      <div class="poster__id" aria-hidden="true">
        <span class="id__strip"><span>// TSA_REGISTRY · ${site.universe}</span><b>&gt;&gt; NODE_00 ${pixels('id', 4)}</b></span>
        <span class="id__num"><i class="id__bar"></i><span class="id__br">[</span><span data-scramble>${CODE}</span><span class="id__br">]</span></span>
        <span class="id__sub">▼// TEMPORAL SECURITY AGENCY</span>
      </div>

      <div class="poster__text">
        <p class="poster__tag"><span>TSA</span><span>${site.universe}</span></p>
        <h1 class="poster__title" id="hero-title"><span class="poster__title-in">TSA</span><i class="poster__wipe" aria-hidden="true"></i></h1>
        <p class="poster__full">${site.fullName}</p>
        <p class="poster__lead">${t('p8.hero.lead')}</p>
        <div class="poster__ctas">${ctaButton('btn')}<a class="btn btn--ghost" href="#world">${t('home.enter')}</a></div>
      </div>

      <figure class="obj" role="img" aria-label="${alt}">
        <div class="obj__hud" aria-hidden="true">
          ${termlog(LOG, { cls: 'obj__log' })}
          <span class="obj__x obj__x--a">✕</span><span class="obj__x obj__x--b">✕</span>
          ${leader({ label: html`HQ // <i class="obj__redact"></i>`, value: 'CLASSIFIED', cls: 'obj__lead' })}
          <span class="obj__px">${pixels('obj-a', 7)}</span>
        </div>
        <div class="obj__body" data-drift>
          <i class="obj__rim"></i><i class="obj__shade"></i>
          ${tape('obj__tape--a')}${tape('obj__tape--b')}
          <span class="obj__seal">${sealRing}${insignia({ cls: 'seal__mark', title: '' })}</span>
        </div>
        ${brackets()}
      </figure>

      <p class="poster__wide" aria-hidden="true"><span>${t('site.slogan')}</span><i></i><b>&gt;&gt;</b></p>
    </div>

    <div class="dstrip">
      <div class="container dstrip__in">
        <ul class="dstrip__list" aria-label="${t('p8.hero.realms')}">${divisions.map(unit)}</ul>
        <span class="dstrip__code" aria-hidden="true">■□//TSA-00 &lt;&lt; [*VIGILIA] <i>▼</i></span>
      </div>
    </div>
  </section>`;
}

export function mountHero(root) {
  const hero = root.querySelector('.hero');
  if (!hero) return () => {};

  const body = hero.querySelector('[data-drift]');
  const hud = hero.querySelector('.obj__hud');
  const off = pauseOffscreen([hero]);
  const f = follower((x, y) => {
    body.style.transform = `translate(${(x * -16).toFixed(1)}px, ${(y * -10).toFixed(1)}px)`;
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
    q('.obj__tape').forEach((n, i) => n.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 520, easing: SNAP, fill: 'backwards', delay: 760 + i * 120 }));
    q('.obj__seal').forEach((n) => n.animate([{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(0.94)', offset: 0.7 }, { opacity: 1, transform: 'none' }], { duration: 420, easing: SNAP, fill: 'backwards', delay: 1040 }));
    q('.gfx-lead__line, .id__bar, .poster__wide i').forEach((n, i) => n.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 520, easing: SNAP, fill: 'backwards', delay: 380 + i * 90 }));
    q('.poster__stamp > *, .poster__id > *, .gfx-lead__label, .obj__x, .gfx-br').forEach((n, i) => n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'steps(3)', fill: 'backwards', delay: 260 + i * 45 }));
    q('.dstrip__item').forEach((n, i) => n.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { ...o, duration: 380, delay: 520 + i * 70 }));
    const stopLog = typeLog(hero.querySelector('.gfx-log'), { delay: 700 });
    tm = setTimeout(() => { const stops = [...hero.querySelectorAll('[data-scramble]')].map((n) => scramble(n)); stopScramble = () => { stops.forEach((f) => f()); stopLog(); }; }, 420);
  }
  return () => { clearTimeout(tm); stopScramble?.(); off(); f.stop(); removeEventListener('pointermove', onMove); };
}
