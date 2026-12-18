/** Winter graphics share one six-arm crystal. All decorative geometry is local. */
import { html, raw } from '../utils/dom.js';
import { along, bulb, COLORS } from './lights.js';

export function crystal() {
  return html`<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="bevel">
    ${Array.from({ length: 6 }, (_, i) => html`<path transform="rotate(${60 * i})" d="M0 0V-29 M-6-24L0-18 6-24 M-5-16L0-11 5-16 M0-10L8.66-5"/>`)}
    <circle r="3" fill="currentColor"/>
  </g>`;
}

// Tiles repeat exactly after one vertical stride. Only two planes move, never one loop per flake.
function flurry(size, count) {
  let seed = size;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  return html`<svg class="flurry" style="--stride:${size}px" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
    <defs><pattern id="flakes-${size}" patternUnits="userSpaceOnUse" width="${size}" height="${size}">
      ${Array.from({ length: count }, (_, i) => {
        const x = Math.round(rand() * (size - 24)) + 12;
        const y = Math.round(rand() * (size - 24)) + 12;
        return i === 0 ? html`<g transform="translate(${x} ${y}) scale(.35)" opacity=".76">${crystal()}</g>`
          : html`<circle cx="${x}" cy="${y}" r="${(rand() * size / 230 + .7).toFixed(1)}" opacity="${(.48 + rand() * .52).toFixed(2)}"/>`;
      })}
    </pattern></defs>
    <rect width="100%" height="100%" fill="url(#flakes-${size})"/>
  </svg>`;
}

export function initSnow() {
  const field = document.createElement('div');
  field.className = 'snowfall';
  field.setAttribute('aria-hidden', 'true');
  field.innerHTML = html`${flurry(364, 42)}${flurry(587, 26)}`;
  document.body.insertAdjacentHTML('afterbegin', winterSymbols());
  document.body.append(field);
  const pause = () => document.documentElement.classList.toggle('winter-paused', document.hidden);
  document.addEventListener('visibilitychange', pause);
  pause();
}

// Shared defs: the crystal, the four LED halos and the line-drawn ornaments.
function winterSymbols() {
  return html`<svg aria-hidden="true" width="0" height="0" style="position:absolute" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <g id="ice-crystal">${crystal()}</g>
      <radialGradient id="winter-light"><stop stop-color="var(--snow)"/><stop offset=".25" stop-color="var(--starlight)" stop-opacity=".75"/><stop offset="1" stop-color="var(--gold)" stop-opacity="0"/></radialGradient>
      <g id="ice-star">
        <circle r="28" fill="url(#winter-light)"/>
        <path fill="var(--gold)" d="M0-27L4-6 15-14 7-3 22 0 7 3 15 14 4 6 0 27-4 6-15 14-7 3-22 0-7-3-15-14-4-6Z"/>
        <path fill="var(--snow)" d="M0-20L2-2 16 0 2 2 0 20-2 2-16 0-2-2Z"/>
      </g>
      <g id="ice-pine">
        <path fill="var(--pine)" d="M-3-48H3L4 1H-4Z"/>
        ${[1, .83, .68, .52, .38, .26].map((s, i) => html`<g transform="translate(0 ${-i * 26 - 8}) scale(${s} ${.6 + s * .48})">
          <path fill="var(--pine)" d="M0-67L-16-38-12-39-32-20-24-23-49-5-33-7-37-2-16-7-21-1-2-6 8-1 7-5 27 0 21-7 41-2 37-7 49-5 23-27 32-23 11-45 15-43Z"/>
          <path fill="var(--bough)" d="M0-67L-17-36-13-37-35-15-20-21-40-7-10-17-21-8 0-14 13-9 4-17 35-10 10-35Z"/>
          <path fill="var(--frost)" d="M0-67Q-12-38-27-28L-17-30-46-10-28-13-32-9-5-23 5-20 2-25 22-19 18-23 32-19 9-43 14-40Z"/>
          <path fill="var(--ridge)" d="M0-58L-7-29 1-32 18-25 5-40Z"/>
        </g>`)}
      </g>
      <radialGradient id="led-halo-r"><stop style="stop-color:var(--led-r)" stop-opacity=".95"/><stop offset=".22" style="stop-color:var(--led-r)" stop-opacity=".5"/><stop offset=".55" style="stop-color:var(--led-r)" stop-opacity=".14"/><stop offset="1" style="stop-color:var(--led-r)" stop-opacity="0"/></radialGradient>
      <radialGradient id="led-halo-g"><stop style="stop-color:var(--led-g)" stop-opacity=".95"/><stop offset=".22" style="stop-color:var(--led-g)" stop-opacity=".5"/><stop offset=".55" style="stop-color:var(--led-g)" stop-opacity=".14"/><stop offset="1" style="stop-color:var(--led-g)" stop-opacity="0"/></radialGradient>
      <radialGradient id="led-halo-i"><stop style="stop-color:var(--led-i)" stop-opacity=".95"/><stop offset=".22" style="stop-color:var(--led-i)" stop-opacity=".5"/><stop offset=".55" style="stop-color:var(--led-i)" stop-opacity=".14"/><stop offset="1" style="stop-color:var(--led-i)" stop-opacity="0"/></radialGradient>
      <radialGradient id="led-halo-w"><stop style="stop-color:var(--led-w)" stop-opacity=".95"/><stop offset=".22" style="stop-color:var(--led-w)" stop-opacity=".5"/><stop offset=".55" style="stop-color:var(--led-w)" stop-opacity=".14"/><stop offset="1" style="stop-color:var(--led-w)" stop-opacity="0"/></radialGradient>

      <g id="orn-sphere"><rect class="orn-cap" x="-5" y="0" width="10" height="7"/><circle class="orn-body" cy="31" r="24"/>
        <ellipse class="orn-line" cy="31" rx="10.5" ry="24"/><path class="orn-line" d="M0 7V55M-24 31H24"/>
        <path class="orn-band" d="M-23.2 37.5Q0 47 23.2 37.5"/><circle class="orn-led" cx="-10" cy="20" r="2.2"/></g>
      <g id="orn-gem"><rect class="orn-cap" x="-4" y="0" width="8" height="6"/><path class="orn-body" d="M0 7L19 34 0 68-19 34Z"/>
        <path class="orn-line" d="M-19 34L-5 39 19 34M0 7-5 39 0 68M0 7 7 34"/><circle class="orn-led" cx="-5" cy="39" r="2"/></g>
      <g id="orn-star"><path class="orn-line" d="M0 0V7"/><g transform="translate(0 30)"><path class="orn-band orn-band--fill" d="M0-23L4-8 13-13 8-4 23 0 8 4 13 13 4 8 0 23-4 8-13 13-8 4-23 0-8-4-13-13-4-8Z"/><circle class="orn-led" r="2.4"/></g></g>
      <g id="orn-drop"><rect class="orn-cap" x="-4" y="0" width="8" height="6"/><path class="orn-body" d="M0 7C13 18 15 38 0 78-15 38-13 18 0 7Z"/>
        <path class="orn-line" d="M-8.5 22H8.5M-11 34H11M-9 50H9"/><path class="orn-band" d="M-10.8 42H10.8"/></g>
    </defs>
  </svg>`;
}

/** A short run of string lights with line-drawn ornaments hanging from it (hero corner, menu, headers). */
export function ornaments() {
  const { d, pts } = along([[0, 10], [210, 14], [420, 8]], 16, 30);
  const hang = [[52, 92, 'sphere', 1.15], [128, 58, 'star', 0.95], [196, 118, 'gem', 1], [270, 70, 'crystal', 0.82], [338, 104, 'drop', 1.05], [398, 50, 'sphere', 0.7]];
  const wireY = (x) => { const p = pts.reduce((m, q) => (Math.abs(q[0] - x) < Math.abs(m[0] - x) ? q : m)); return p[1]; };
  return html`<svg class="winter-trim" viewBox="0 0 420 230" aria-hidden="true">
    ${hang.map(([x, len, shape, k], i) => { const y0 = wireY(x); return html`<g transform="translate(${x} ${y0.toFixed(1)})"><g class="winter-drop" style="animation-delay:-${(i * 1.65).toFixed(2)}s">
      <path class="orn-thread" d="M0 0V${len}"/>
      ${shape === 'crystal' ? html`<use href="#ice-crystal" class="orn-flake" transform="translate(0 ${len + 22}) scale(.7)"/>` : html`<use href="#orn-${shape}" transform="translate(0 ${len}) scale(${k})"/>`}
    </g></g>`; })}
    <path class="garland__wire" d="${d}"/>
    ${raw(pts.map(([x, y, a], i) => bulb(x, y, a, COLORS[i % 4], 0.62)).join(''))}
  </svg>`;
}
