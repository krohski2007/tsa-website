/** Winter graphics share one six-arm crystal. All decorative geometry is local. */
import { html } from '../utils/dom.js';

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

// Reuse the same carved ornaments in the poster, navigation and chapter headings.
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
      <radialGradient id="ice-enamel" cx=".28" cy=".23" r=".81"><stop stop-color="var(--crystal)"/><stop offset=".48" stop-color="var(--bauble)"/><stop offset=".88" stop-color="var(--panel-2)"/><stop offset="1" stop-color="var(--bauble)"/></radialGradient>
      <g id="ice-ball">
        <circle cy="-33" r="4" fill="none" stroke="var(--gold)" stroke-width="2"/>
        <path fill="var(--gold)" d="M-7-32H7V-25H-7Z"/>
        <circle r="28" fill="url(#ice-enamel)" stroke="var(--crystal)"/>
        <path d="M-26-7Q-16 12 6 11T27-1M-27-1Q-6 30 26 5" fill="none" stroke="var(--starlight)" stroke-width="1.3"/>
        <use href="#ice-crystal" transform="translate(4 -7) scale(.43)" color="var(--snow)"/>
        <path d="M-23-7Q-17-24 -4-23Q-15-19 -23-7" fill="var(--snow)"/>
      </g>
    </defs>
  </svg>`;
}

export function ornaments() {
  return html`<svg class="winter-trim" viewBox="0 0 420 230" aria-hidden="true">
    ${[[42, 94, .86, 'crystal'], [116, 160, 1.22, 'ball'], [195, 82, .68, 'star'], [261, 122, .69, 'ball'], [348, 180, 1.28, 'crystal'], [392, 66, .72, 'star']].map(([x, y, k, shape], i) => html`
      <g transform="translate(${x} 0)"><g class="winter-drop" style="animation-delay:-${i * 1.65}s">
        <path d="M0 0V${shape === 'ball' ? y - 37 * k : y}" stroke="currentColor" stroke-width="1" opacity=".6"/>
        <circle cy="${y * .4}" r="3" fill="currentColor"/>
        <use href="#ice-${shape}" transform="translate(0 ${y}) scale(${k})"/>
      </g></g>`)}
  </svg>`;
}
