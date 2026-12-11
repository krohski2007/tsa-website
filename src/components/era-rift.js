/**
 * ERA RIFT — the home "world" figure: a fractured window. A rift tears the middle, its core
 * glowing; panes of glass around it open onto other eras (three/eras.js pictures, no WebGL);
 * a TSA seal tape runs across the lower half; HUD readings frame it. One SVG, decorative
 * (the figure carries the label).
 *
 * The three facts beside it drive it: hovering "Many eras" lifts the panes, "Rifts" opens the
 * core, "TSA" lights the tape. Pressing the core flares it (data-rift / data-core, handled by
 * the page). Motion is transform/opacity only and stops with the effects toggle.
 */
import { raw } from '../utils/dom.js';
import { drawEra, eraUrl } from '../three/eras.js';

// a jagged tear, centred on (240, 300)
const TEAR = 'M238 156L254 206L246 236L276 262L262 294L294 328L268 356L278 400L246 450L240 406L216 382L226 346L200 318L222 284L204 250L228 220Z';
/** Panes: era, polygon, drift offset when lifted. */
const PANES = [
  { era: 'castle', seed: 3, pts: [[52, 96], [192, 70], [210, 176], [70, 206]] },
  { era: 'forest', seed: 5, pts: [[300, 74], [432, 100], [422, 198], [312, 178]] },
  { era: 'future', seed: 7, pts: [[38, 250], [150, 234], [160, 330], [48, 352]] },
  { era: 'clocktower', seed: 9, pts: [[332, 300], [450, 280], [446, 432], [318, 452]] },
  { era: 'ruins', seed: 11, pts: [[40, 420], [176, 396], [190, 512], [56, 540]] },
];
const SEG = 232; // one repeat of the tape text, in viewBox units
const TAPE = 'TSA // SEALED // SIGILLUM TEMPORIS //';

function pane(p, i) {
  const xs = p.pts.map((q) => q[0]), ys = p.pts.map((q) => q[1]);
  const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
  const cx = x + w / 2, cy = y + h / 2;
  const pts = p.pts.map((q) => q.join(',')).join(' ');
  return `<g class="erift__pane" style="--t:${5.5 + (i % 3) * 1.2}s;--at:${-i * 0.9}s;--ox:${Math.round((cx - 240) / 9)}px;--oy:${Math.round((cy - 300) / 9)}px">
    <clipPath id="erift-p${i}"><polygon points="${pts}"/></clipPath>
    <polygon class="erift__back" points="${pts}" transform="translate(5 4)"/>
    <image data-era="${p.era}" data-seed="${p.seed}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#erift-p${i})"/>
    <polygon class="erift__glass" points="${pts}"/>
  </g>`;
}

export function eraRift(label) {
  const words = Array.from({ length: 5 }, (_, i) => `<text x="${(i - 1) * SEG}" y="5" textLength="${SEG - 14}" lengthAdjust="spacingAndGlyphs">${TAPE}</text>`).join('');
  return raw(`<figure class="erift" data-rift data-loop role="img" aria-label="${label}">
  <svg viewBox="0 0 480 600" aria-hidden="true">
    <defs>
      <radialGradient id="erift-aura"><stop offset="0" class="erift__a0"/><stop offset="1" class="erift__a1"/></radialGradient>
      <radialGradient id="erift-core"><stop offset="0" class="erift__c0"/><stop offset=".4" class="erift__c1"/><stop offset="1" class="erift__c2"/></radialGradient>
      <pattern id="erift-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" class="erift__gridline"/></pattern>
    </defs>
    <rect width="480" height="600" fill="url(#erift-grid)"/>
    <circle class="erift__aura" cx="240" cy="300" r="230" fill="url(#erift-aura)"/>
    <g class="erift__rings"><circle cx="240" cy="300" r="150"/><circle cx="240" cy="300" r="196" stroke-dasharray="2 6"/></g>
    ${PANES.map(pane).join('')}
    <g class="erift__tearset">
      <path class="erift__edge erift__edge--c" d="${TEAR}"/><path class="erift__edge erift__edge--w" d="${TEAR}"/>
      <path class="erift__tear" d="${TEAR}"/>
      <g class="erift__core" data-core><circle cx="240" cy="300" r="44" fill="url(#erift-core)"/><path d="M240 283L253 300L240 317L227 300Z" class="erift__gem"/></g>
    </g>
    <g class="erift__tape" transform="rotate(-12 240 486)">
      <rect x="-60" y="472" width="600" height="28"/>
      <path d="M-60 476H540M-60 496H540" class="erift__tapeline"/>
      <g transform="translate(0 486)"><g class="erift__words">${words}</g></g>
    </g>
    <g class="erift__hud">
      <path d="M16 40V16H40M440 16H464V40M464 560V584H440M40 584H16V560"/>
      <text x="24" y="34">RIFT // R-07</text><text x="456" y="34" text-anchor="end">00°13'07" N · ∞°41'12" E</text>
      <text x="24" y="572">CORE STABILITY</text>
      <g class="erift__meter">${Array.from({ length: 10 }, (_, i) => `<rect x="${132 + i * 11}" y="563" width="8" height="10" class="${i < 4 ? 'is-on' : ''}"/>`).join('')}</g>
      <text x="456" y="572" text-anchor="end">ERA × ∞</text>
    </g>
  </svg></figure>`);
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
