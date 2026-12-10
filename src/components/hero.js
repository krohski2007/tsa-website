/**
 * Hero (v10): the tactical dossier. Left: the agency name set huge, its mission and the two
 * actions. Right: one dark cut-corner slab — the floating headquarters on top, the four
 * Divisions below as operator-class cards that "deploy" on hover/focus.
 * The slab is dark in both themes, so it always shows the night castle cut-out.
 * Moving parts: a stepped entrance and a small pointer drift on the castle. Transforms only.
 */
import { html, raw } from '../utils/dom.js';
import { asset } from '../utils/asset.js';
import { t, L } from '../i18n/index.js';
import { icons, insignia } from './icons.js';
import { divisions, divisionStats } from '../data/organization.js';
import { follower, pauseOffscreen, still, OUT } from '../effects/motion.js';

const A = (n) => asset(`assets/v8/${n}.webp`);
const SNAP = 'cubic-bezier(0.7, 0, 0.2, 1)';
let played = false;

function unit(d, i) {
  const s = divisionStats(d.id);
  return html`<li class="unit ${d.sealed ? 'is-sealed' : ''}" style="--div:${d.accent}">
    <a href="#/divisions/${d.id}" aria-label="${t('p8.hero.toRealm', { name: d.name })}" ${d.sealed ? raw('data-locked') : ''}>
      <span class="unit__no">0${i + 1}</span>
      <span class="unit__mark" ${d.sealed ? raw('data-lock') : ''}>${insignia({ glyph: d.glyph, title: '', strokeWidth: 1.4 })}</span>
      <span class="unit__name">${d.name}</span>
      <span class="unit__role">${d.sealed ? html`${icons.lock} ${t('home2.org.sealed')}` : (d.specialization ? L(d.specialization) : '')}</span>
      <span class="unit__meta">${d.sealed ? '—' : t('home2.org.teams', { n: s.teams })}</span>
      <i class="unit__bar" aria-hidden="true"></i>
    </a></li>`;
}

export function heroScene(alt) {
  const pair = (x) => html`<img class="slab__castle-img" alt="" data-src-${x}="${A(`castle-${x}`)}" data-srcset-${x}="${A(`castle-${x}-sm`)} 760w, ${A(`castle-${x}`)} 1545w" sizes="(max-width: 900px) 90vw, 46vw">`;
  return html`<div class="slab" data-slab>
      <div class="slab__head"><span class="reg">HQ // <b>${t('home2.org.hqSub')}</b></span><span class="reg">TSA-00</span></div>
      <div class="slab__castle" role="img" aria-label="${alt}" data-drift>${pair('night')}</div>
      <ul class="slab__units" aria-label="${t('p8.hero.realms')}">${divisions.map(unit)}</ul>
      <i class="hazard slab__hazard" aria-hidden="true"></i>
    </div>`;
}

export function mountHero(root) {
  const hero = root.querySelector('.hero');
  if (!hero) return () => {};
  const load = (k) => hero.querySelectorAll(`[data-src-${k}]`).forEach((n) => {
    const set = n.getAttribute(`data-srcset-${k}`);
    if (set) n.srcset = set;
    n.src = n.getAttribute(`data-src-${k}`); n.removeAttribute(`data-src-${k}`);
  });
  load('night');

  const castle = hero.querySelector('[data-drift]');
  const off = pauseOffscreen([hero]);
  const f = follower((x, y) => { castle.style.transform = `translate(${(x * -14).toFixed(1)}px, ${(y * -8).toFixed(1)}px)`; }, { speed: 4 });
  const onMove = (e) => { if (!still() && scrollY < innerHeight) f.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); };
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) addEventListener('pointermove', onMove, { passive: true });

  // One stepped entrance per visit: name prints in, the slab slides in, units deal one by one.
  // Text never waits for images.
  if (!played && !still()) {
    played = true;
    const o = { easing: OUT, fill: 'backwards' };
    hero.querySelector('.hero__title')?.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 620, easing: SNAP, fill: 'backwards', delay: 60 });
    hero.querySelectorAll('.hero__text > :not(.hero__title)').forEach((n, i) => n.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { ...o, duration: 420, delay: 260 + i * 70 }));
    hero.querySelector('[data-slab]')?.animate([{ transform: 'translateX(48px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { ...o, duration: 560, delay: 120 });
    hero.querySelectorAll('.unit').forEach((n, i) => n.animate([{ transform: 'translateY(20px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { ...o, duration: 380, delay: 480 + i * 80 }));
  }
  return () => { off(); f.stop(); removeEventListener('pointermove', onMove); };
}
