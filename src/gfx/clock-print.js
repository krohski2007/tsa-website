import { html } from '../utils/dom.js';

/** A stamped, static version of the silhouette for the loading and no-WebGL cases. */
export function clockPrint() {
  return html`<svg class="core__print" aria-hidden="true" viewBox="-280 -190 560 440" fill="none" stroke="currentColor" stroke-width="2">
    <circle r="157" stroke-dasharray="2 6"/><circle r="146" stroke-width="1"/>
    <ellipse cy="178" rx="189" ry="44" stroke-width="1"/><ellipse cy="178" rx="106" ry="25" stroke-dasharray="6 2"/>
    <ellipse cy="178" rx="60" ry="13"/>
    ${[1,-1].map(side=>html`<g transform="scale(${side} 1)">
      <path d="M86-113V113M95-110V110M74-108C109-25 6-27 6 0S109 25 74 108" fill="var(--sky)" fill-opacity=".24"/>
      <circle cx="90" r="12" fill="var(--bg)"/>
      ${[0,1,2,3].map(i=>html`<path transform="rotate(${i*11} 90 0)" d="M103-6Q133-48 152-49Q203-49 235-96Q218-42 164-35Q131-31 103 3Z" fill="var(--surface-2)"/>`)}
    </g>`)}
    ${[-1,1].map(s=>html`<g transform="scale(1 ${s})">
      <path d="M-93 110H93L83 132H-83Z" fill="var(--panel)"/>
      <path d="M-82 121H82" stroke="var(--gold)" stroke-width="6" stroke-dasharray="3 6"/>
    </g>`)}
    <use href="#ice-star" transform="translate(0 -62) scale(1.4)"/>
    <path d="M0-36V68" stroke-dasharray="2 5"/>
    <path d="M-46 105V76L-22 56 2 76V105M14 90L38 41 61 90H38V108" fill="var(--surface)"/>
    <path d="M-28 85H-16" stroke="var(--gold)" stroke-width="12"/>
  </svg>`;
}
