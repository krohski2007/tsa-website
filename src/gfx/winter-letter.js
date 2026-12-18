/**
 * The application-status vignette: a sealed winter letter in a snowy clearing, with a lit fir and
 * parcels. Kept from the first Christmas pass, for the status page.
 */
import { html } from '../utils/dom.js';

function letter() {
  return html`<g transform="translate(218 199) rotate(-12)">
    <path d="M-105-58H105V70H-105Z" fill="var(--crystal)" stroke="var(--pine)" stroke-width="3"/>
    <path d="M-105-58L0 25 105-58V70H-105Z" fill="var(--ridge)"/>
    <path d="M-105 70L0-5 105 70Z" fill="var(--crystal)"/>
    <path d="M-105-58L0 22 105-58Z" fill="var(--snow)" stroke="var(--crystal-dark)" stroke-width="2"/>
    <path d="M-95-58H95M-95 63H95" stroke="var(--bauble)" stroke-dasharray="10 6" stroke-width="5"/>
    <circle r="31" fill="var(--panel)" stroke="var(--gold)" stroke-width="3"/>
    <use href="#ice-crystal" color="var(--snow)" transform="scale(.77)"/>
  </g>`;
}

function parcel(x, y, s) {
  return html`<g transform="translate(${x} ${y}) scale(${s})">
    <path fill="var(--panel-2)" d="M-37 0V-55H37V0Z"/>
    <path d="M-42-64H42V-48H-42Z" fill="var(--bauble)"/>
    <path fill="none" stroke="var(--gold)" stroke-width="5" d="M0-64C-57-73-19-107 0-64C17-112 49-73 0-64Z"/>
    <path d="M-6 0V-65H6V0Z" fill="var(--gold)"/>
  </g>`;
}

export function letterPost() {
  return html`<svg viewBox="0 0 540 340" class="winter-post winter-post--post winter-post--letter" aria-hidden="true">
    <circle cx="302" cy="169" r="157" fill="var(--sky)" opacity=".75"/>
    <circle cx="302" cy="169" r="166" fill="none" stroke="var(--signal)" opacity=".72" stroke-dasharray="1 7" stroke-width="4"/>
    <circle cx="338" cy="102" r="63" fill="var(--crystal)"/>
    <path fill="var(--ridge)" d="M67 246L227 72 300 173 359 111 485 246Z"/>
    <path fill="var(--frost)" d="M101 209L227 72 208 135 222 123 245 165 191 151ZM294 181L359 111 345 153 364 147 391 181 352 161Z"/>
    <path fill="var(--bough)" d="M47 258L160 169 179 180 228 154 347 200 417 143 490 258Z"/>
    ${[98,144,180,344,399,451].map((x,i) => html`<use href="#ice-pine" transform="translate(${x} 264) scale(${[.54,.81,.6,.5,.81,.54][i]})"/>`)}
    <path fill="var(--drift)" d="M10 270Q216 192 491 258L533 312 99 320Z"/>
    <path fill="var(--frost)" d="M13 271Q170 211 378 258Q187 225 13 271"/>
    ${letter()}
    <path fill="var(--ridge)" opacity=".7" d="M8 301Q166 234 445 272L529 304 300 325Z"/>
    <use href="#ice-pine" transform="translate(402 302) scale(1.27)"/>
    <path fill="none" stroke="var(--gold)" stroke-width="2" d="M389 135Q400 142 416 133M429 163Q408 181 372 165M360 203Q396 225 439 205M450 241Q403 264 358 239"/>
    ${[[389,135],[416,133],[420,168],[399,173],[373,166],[371,209],[402,215],[432,208],[441,246],[418,251],[391,251],[362,241]].map(([x,y])=>html`<circle cx="${x}" cy="${y}" r="4" fill="var(--starlight)"/>`)}
    <path fill="var(--frost)" d="M0 303Q271 225 540 300L419 318 505 329 120 320 171 308Z"/>
    ${parcel(336,300,.91)}${parcel(460,303,.56)}
    <use href="#ice-pine" transform="translate(76 304) scale(.63)"/>
    ${[[402,68,1.3],[139,112,.75],[263,48,.46],[490,170,.51]].map(([x,y,s])=>html`<g transform="translate(${x} ${y}) scale(${s})"><use class="winter-glint" href="#ice-star" style="animation-delay:-${s}s"/></g>`)}
    <use href="#ice-crystal" transform="translate(113 164) scale(.5)" color="var(--signal)"/>
    <use href="#ice-crystal" transform="translate(457 111) scale(.66)" color="var(--signal)"/>
  </svg>`;
}
