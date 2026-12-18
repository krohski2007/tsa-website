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
  document.body.append(field);
  const pause = () => document.documentElement.classList.toggle('winter-paused', document.hidden);
  document.addEventListener('visibilitychange', pause);
  pause();
}
