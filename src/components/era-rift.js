/**
 * ERA RIFT — the home world figure. Five monochrome era signals connect to a central scan
 * axis, with a containment readout below. The figure carries the accessible label.
 *
 * The facts highlight the era signals, rift, and containment readout behind the seal.
 */
import { esc, raw } from '../utils/dom.js';
import { t } from '../i18n/index.js';
import { drawEra, eraUrl } from '../three/eras.js';
import { icons } from './icons.js';

const TEAR = 'M245 70L239 140L252 191L228 242L240 300L224 358L247 416L235 474L241 504';
/** Era thumbnails stagger along the two sides of the scan axis. */
const PANES = [
  { era: 'castle', seed: 3, x: 34, y: 86 },
  { era: 'forest', seed: 5, x: 302, y: 153 },
  { era: 'future', seed: 7, x: 34, y: 223 },
  { era: 'clocktower', seed: 9, x: 302, y: 290 },
  { era: 'ruins', seed: 11, x: 34, y: 360 },
];

function pane({ era, seed, x, y }) {
  const left = x < 240;
  const socket = left ? 218 : 262;
  return `<g class="erift__pane">
    <path class="erift__trace" d="M${left ? x + 144 : x} ${y + 43}H${socket}"/>
    <path class="erift__signal-trace ${left ? 'erift__signal-trace--left' : ''}" d="M${left ? x + 144 : x} ${y + 43}H${socket}"/>
    <circle class="erift__socket" cx="${socket}" cy="${y + 43}" r="2"/>
    <image data-era="${era}" data-seed="${seed}" x="${x}" y="${y}" width="144" height="86" preserveAspectRatio="xMidYMid meet" filter="url(#erift-signal)"/>
    <path class="erift__reticle" d="M${x} ${y + 12}v-12h12m120 0h12v12m0 62v12h-12m-120 0h-12v-12"/>
  </g>`;
}

export function eraRift(label) {
  return raw(`<figure class="erift" data-loop role="img" aria-label="${esc(`${label} · ${t('home2.org.sealed')}`)}">
  <svg viewBox="0 0 480 600" aria-hidden="true">
    <defs>
      <radialGradient id="erift-aura"><stop offset="0" class="erift__a0"/><stop offset="1" class="erift__a1"/></radialGradient>
      <radialGradient id="erift-core"><stop offset="0" class="erift__c0"/><stop offset=".4" class="erift__c1"/><stop offset="1" class="erift__c2"/></radialGradient>
      <pattern id="erift-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" class="erift__gridline"/></pattern>
      <filter id="erift-signal" color-interpolation-filters="sRGB">
        <feColorMatrix result="signal" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .34 .92 .09 0 -.19"/>
        <feFlood class="erift__signal-ink"/>
        <feComposite in2="signal" operator="in"/>
      </filter>
    </defs>
    <rect width="480" height="600" fill="url(#erift-grid)"/>
    <circle class="erift__aura" cx="240" cy="300" r="230" fill="url(#erift-aura)"/>
    <g class="erift__redacted">
    <path class="erift__axis" d="M240 60V512M196 300H284"/>
    ${PANES.map(pane).join('')}
    <g class="erift__tearset">
      <path class="erift__halo" d="${TEAR}"/>
      <path class="erift__tear" d="${TEAR}"/>
      <g class="erift__core"><circle cx="240" cy="300" r="44" fill="url(#erift-core)"/><path d="M240 283L253 300L240 317L227 300Z" class="erift__gem"/></g>
    </g>
    </g>
    <g class="erift__tape">
      <path d="M24 533H456"/>
      <rect x="24" y="544" width="5" height="5"/>
      <text x="37" y="550">TSA // SEALED</text>
    </g>
    <g class="erift__hud">
      <path d="M16 40V16H40M440 16H464V40M464 560V584H440M40 584H16V560"/>
      <text x="24" y="34">RIFT // R-07</text><text x="456" y="34" text-anchor="end">00°13'07" N · ∞°41'12" E</text>
      <text x="24" y="572">CORE STABILITY</text>
      <g class="erift__meter">${Array.from({ length: 10 }, (_, i) => `<rect x="${132 + i * 11}" y="563" width="8" height="10" class="${i < 4 ? 'is-on' : ''}"/>`).join('')}</g>
      <text x="456" y="572" text-anchor="end">ERA × ∞</text>
    </g>
  </svg><span class="erift__lock" aria-hidden="true">${icons.lock}</span></figure>`);
}

/** Paints the eras into the panes and ties the facts list to the figure. */
export function mountEraRift(root) {
  const fig = root.querySelector('.erift');
  if (!fig) return () => {};
  fig.querySelectorAll('image[data-era]').forEach((im) => {
    // the picture; if it fails, the procedural drawing
    im.addEventListener('error', () => { try { im.setAttribute('href', drawEra(im.dataset.era, +im.dataset.seed).toDataURL('image/jpeg', 0.82)); } catch { /* the glass stays empty */ } }, { once: true });
    im.setAttribute('href', eraUrl(im.dataset.era));
  });
  const facts = [...root.querySelectorAll('[data-fact]')];
  const on = (e) => { const k = e.currentTarget.dataset.fact; fig.dataset.focus = k; facts.forEach((f) => f.classList.toggle('is-on', f.dataset.fact === k)); };
  const off = () => { delete fig.dataset.focus; facts.forEach((f) => f.classList.remove('is-on')); };
  facts.forEach((f) => { f.addEventListener('pointerenter', on); f.addEventListener('pointerleave', off); });
  return () => facts.forEach((f) => { f.removeEventListener('pointerenter', on); f.removeEventListener('pointerleave', off); });
}
