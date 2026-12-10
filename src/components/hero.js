/**
 * Hero (v8): the floating headquarters at the centre of an astrolabe. The rings are the
 * realms around the space between; each Division sits on its own ring. Day and night use
 * the same castle cut-out (painted by day, lit by night) so switching only cross-fades.
 * Moving parts: ring rotation (CSS), halo drift (CSS), pointer tilt (one follower). Transforms only.
 */
import { html, raw } from '../utils/dom.js';
import { asset } from '../utils/asset.js';
import { t, L } from '../i18n/index.js';
import { insignia } from './icons.js';
import { isDay, onTheme } from '../utils/theme.js';
import { divisions } from '../data/organization.js';
import { follower, pauseOffscreen, still, OUT } from '../effects/motion.js';
import { burst } from '../effects/burst.js';

const A = (n) => asset(`assets/v8/${n}.webp`);
let played = false;

function rings() {
  const ticks = Array.from({ length: 72 }, (_, i) => `<path d="M500 ${i % 6 ? 34 : 24}V${i % 6 ? 42 : 48}" transform="rotate(${i * 5} 500 500)"/>`).join('');
  const roman = ['XII', 'III', 'VI', 'IX'].map((r, i) => `<text x="500" y="88" transform="rotate(${i * 90} 500 500)" text-anchor="middle">${r}</text>`).join('');
  return raw(`<svg class="astro__rings" viewBox="0 0 1000 1000" aria-hidden="true">
    <g class="astro__spin astro__spin--a"><circle cx="500" cy="500" r="466"/><g class="astro__ticks">${ticks}</g>${roman}</g>
    <g class="astro__spin astro__spin--b"><circle cx="500" cy="500" r="384" class="astro__dash"/><path d="M500 116l8 14-8 14-8-14z" class="astro__gem"/><path d="M500 856l8 14-8 14-8-14z" class="astro__gem"/></g>
    <g class="astro__spin astro__spin--c"><ellipse cx="500" cy="500" rx="300" ry="300" class="astro__faint"/><path d="M200 500h600M500 200v600" class="astro__faint"/></g>
  </svg>`);
}

/** Division nodes sit at fixed angles on the outer ring (pure CSS position, no layout work). */
function nodes() {
  const ang = [-62, 28, 152, 208];
  return html`<ul class="astro__nodes" aria-label="${t('p8.hero.realms')}">${divisions.map((d, i) => html`
    <li class="astro__node ${d.sealed ? 'is-sealed' : ''}" style="--a:${ang[i % ang.length]}deg;--div:${d.accent}">
      <a href="#/divisions/${d.id}" aria-label="${t('p8.hero.toRealm', { name: d.name })}" ${d.sealed ? raw('data-locked') : ''}>
        <span class="astro__mark" ${d.sealed ? raw('data-lock') : ''}>${insignia({ glyph: d.glyph, title: '', strokeWidth: 1.4 })}</span>
        <span class="astro__label"><strong>${d.name}</strong>${d.specialization ? html`<span>${L(d.specialization)}</span>` : ''}</span>
      </a></li>`)}</ul>`;
}

export function heroScene(alt) {
  const pair = (x) => html`<img class="astro__castle-img only-${x}" alt="" data-src-${x}="${A(`castle-${x}`)}" data-srcset-${x}="${A(`castle-${x}-sm`)} 760w, ${A(`castle-${x}`)} 1545w" sizes="(max-width: 900px) 90vw, 46vw">`;
  return html`<div class="hero__scene" aria-hidden="true">
      <img class="hero__sky only-night" alt="" data-src-night="${A('sky')}">
      <span class="hero__mist only-day"></span>
    </div>
    <div class="astro" data-astro>
      <div class="astro__tilt" data-depth="0.5">${rings()}</div>
      <div class="astro__castle" role="img" aria-label="${alt}" data-depth="1">
        <span class="astro__halo"><img class="astro__halo--c" src="${A('halo-c')}" alt=""></span>
        <span class="astro__halo"><img class="astro__halo--r" src="${A('halo-r')}" alt=""></span>
        ${pair('day')}${pair('night')}
      </div>
      ${nodes()}
    </div>
    <img class="hero__fog only-night" alt="" data-src-night="${A('fog')}">`;
}

export function mountHero(root) {
  const hero = root.querySelector('.hero');
  const load = (k) => hero.querySelectorAll(`[data-src-${k}]`).forEach((n) => {
    if (n.dataset[`srcset${k[0].toUpperCase()}${k.slice(1)}`]) n.srcset = n.dataset[`srcset${k[0].toUpperCase()}${k.slice(1)}`];
    n.src = n.getAttribute(`data-src-${k}`); n.removeAttribute(`data-src-${k}`);
  });
  const now = () => (isDay() ? 'day' : 'night');
  const firstImgs = [...hero.querySelectorAll(`img[data-src-${now()}], .astro__halo img`)];
  load(now());
  const offTheme = onTheme(() => load(now()));
  const warm = setTimeout(() => { load('day'); load('night'); }, 5000);

  const layers = [...hero.querySelectorAll('[data-depth]')].map((n) => [n, Number(n.dataset.depth)]);
  const off = pauseOffscreen([hero]);
  const f = follower((x, y) => layers.forEach(([n, d]) => { n.style.transform = `translate(${(x * d * -16).toFixed(1)}px, ${(y * d * -10).toFixed(1)}px)`; }), { speed: 4 });
  const onMove = (e) => { if (!still() && scrollY < innerHeight) f.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); };
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) addEventListener('pointermove', onMove, { passive: true });

  let alive = true;
  if (!played && !still()) {
    played = true;
    const astro = hero.querySelector('[data-astro]'), text = hero.querySelector('.hero__text'), castle = hero.querySelector('.astro__castle');
    const o = { easing: OUT, fill: 'backwards' };
    // The headline and CTAs never wait for imagery; only the castle dial holds until its images decode.
    text.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { ...o, duration: 900, delay: 80 });
    const hold = astro.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'forwards' });
    Promise.race([Promise.all(firstImgs.map((i) => i.decode().catch(() => {}))), new Promise((ok) => setTimeout(ok, 2500))]).then(() => {
      hold.cancel();
      if (!alive) return;
      astro.querySelector('.astro__tilt').animate([{ opacity: 0, transform: 'scale(0.86) rotate(-24deg)' }, { opacity: 1, transform: 'none' }], { ...o, duration: 2000 });
      castle.animate([{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { ...o, duration: 1500, delay: 150 });
      astro.querySelectorAll('.astro__node').forEach((n, i) => n.animate([{ opacity: 0 }, { opacity: 1 }], { ...o, duration: 900, delay: 700 + i * 120 }));
      setTimeout(() => { if (!alive || scrollY > 200) return; const b = castle.getBoundingClientRect(); burst(b.left + b.width * 0.503, b.top + b.height * 0.33); }, 700);
    });
  }
  return () => { alive = false; clearTimeout(warm); offTheme(); off(); f.stop(); removeEventListener('pointermove', onMove); };
}
