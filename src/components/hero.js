/**
 * Hero (v11): a GFX data-poster (STYLE-RULE ref 08/09/12), in three depth layers:
 *   1. atmosphere (soft): perspective grid floor, contour lines, dot grid, fog;
 *   2. one hero object (sharp): the floating headquarters, with an offset hatch silhouette,
 *      a blue channel offset and a halftone dissolve on its right side;
 *   3. flat HUD (aria-hidden): registry code in brackets, barcode, coordinates, a terminal log,
 *      orbit rings, a leader line to the object, corner brackets, a giant ghost word.
 * Real content (title, mission, actions, the four Divisions) sits on flat, readable ground.
 * Motion: a one-time boot (lines extend, code scrambles, object uncovers) and a small pointer
 * parallax. Transforms and opacity only; nothing runs with effects off or reduced motion.
 */
import { html, raw } from '../utils/dom.js';
import { asset } from '../utils/asset.js';
import { t, L } from '../i18n/index.js';
import { icons, insignia } from './icons.js';
import { ctaButton } from './navigation.js';
import { barcode, bits, contours, pixels, brackets } from './gfx.js';
import { site } from '../data/content.js';
import { divisions, divisionStats } from '../data/organization.js';
import { follower, pauseOffscreen, still, OUT } from '../effects/motion.js';

const A = (n) => asset(`assets/v8/${n}.webp`);
const SNAP = 'cubic-bezier(0.7, 0, 0.2, 1)';
const CODE = 'ETMI-00·01';
const LOG = ['C:\\TSA> HANDSHAKE NODE_00', '[SYS] SYNC TEMPORAL GRID ......', '[SYS] RIFT INDEX VERIFIED', '[SYS] ACCESS // OPEN'];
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
  const set = `${A('castle-night-sm')} 760w, ${img} 1545w`;
  const shot = (cls) => html`<img class="obj__img ${cls}" alt="" data-src="${img}" data-srcset="${set}" sizes="(max-width: 900px) 92vw, 58vw">`;
  return html`<section class="hero" aria-labelledby="hero-title" style="--obj:url('${new URL(img, document.baseURI).href}')">
    <div class="atmo" aria-hidden="true">
      <div class="atmo__floor"><i class="atmo__floor-in"></i></div>
      ${contours(18, 'tsa-hero')}
      <i class="atmo__dots"></i><i class="atmo__fog"></i>
    </div>
    <div class="ghost" aria-hidden="true"><span>ETERNAL</span></div>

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
          <svg class="obj__orbit" viewBox="0 0 600 600"><ellipse cx="300" cy="300" rx="290" ry="120"/><ellipse cx="300" cy="300" rx="236" ry="236" class="is-dash"/><ellipse cx="300" cy="300" rx="170" ry="290"/></svg>
          <pre class="obj__log">${LOG.join('\n')}</pre>
          <span class="obj__x obj__x--a">✕</span><span class="obj__x obj__x--b">✕</span>
          <span class="obj__lead"><i class="obj__lead-line"></i><span class="obj__lead-label">HQ // <b>${t('home2.org.hqSub')}</b><em>1129.40</em></span></span>
          <span class="obj__px">${pixels('obj-a', 7)}</span>
        </div>
        <div class="obj__body" data-drift>
          <i class="obj__ghost obj__ghost--hatch"></i><i class="obj__ghost obj__ghost--tint"></i>
          ${shot('obj__img--solid')}${shot('obj__img--dots')}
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

/** Text that settles from random glyphs into its final value. Returns a stopper. */
function scramble(node, ms = 640) {
  const final = node.textContent; const pool = '0123456789ABCDEF#/';
  const t0 = performance.now(); let raf = 0;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms); const keep = Math.floor(final.length * k);
    node.textContent = final.slice(0, keep) + [...final.slice(keep)].map((c) => (c === '-' || c === '·' ? c : pool[(Math.random() * pool.length) | 0])).join('');
    if (k < 1) raf = requestAnimationFrame(step); else node.textContent = final;
  };
  raf = requestAnimationFrame(step);
  return () => { cancelAnimationFrame(raf); node.textContent = final; };
}

export function mountHero(root) {
  const hero = root.querySelector('.hero');
  if (!hero) return () => {};
  hero.querySelectorAll('[data-src]').forEach((n) => { n.srcset = n.dataset.srcset; n.src = n.dataset.src; });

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
    q('.obj__lead-line, .id__bar, .poster__wide i').forEach((n, i) => n.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 520, easing: SNAP, fill: 'backwards', delay: 380 + i * 90 }));
    q('.poster__stamp > *, .poster__id > *, .obj__log, .obj__lead-label, .obj__x, .gfx-br').forEach((n, i) => n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'steps(3)', fill: 'backwards', delay: 260 + i * 45 }));
    q('.dstrip__item').forEach((n, i) => n.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { ...o, duration: 380, delay: 520 + i * 70 }));
    const code = hero.querySelector('[data-scramble]');
    tm = setTimeout(() => { stopScramble = scramble(code); }, 420);
  }
  return () => { clearTimeout(tm); stopScramble?.(); off(); f.stop(); removeEventListener('pointermove', onMove); };
}
