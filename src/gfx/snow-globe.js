/** Layered alpine print. The existing transparent Three.js stage sits between the two halves of the dome. */
import { html } from '../utils/dom.js';

const star = (x, y, s) => html`<g transform="translate(${x} ${y}) scale(${s})">
  <use href="#ice-star" class="winter-glint" style="animation-delay:-${x % 7}s"/>
</g>`;

function grove(start, end, y, count, scale) {
  return Array.from({ length: count }, (_, i) => {
    const k = scale * (1 + Math.sin(i * 38.7) * .29 + Math.cos(i * 1.85) * .27);
    return html`<use href="#ice-pine" transform="translate(${start + i * (end - start) / count} ${y + Math.round(Math.sin(i) * 7)}) scale(${k.toFixed(2)})"/>`;
  });
}

export function alps() {
  return html`<svg class="alps" viewBox="0 0 1600 540" preserveAspectRatio="none" aria-hidden="true">
    <path fill="var(--ridge)" opacity=".54" d="M0 240L92 167 138 221 200 196 299 291 450 252 496 279 680 91 710 103 780 34 972 258 1250 239 1472 23 1518 88 1569 52 1600 8V540H0Z"/>
    <path fill="var(--frost)" opacity=".87" d="M0 240L92 167 62 224 97 207 127 270 200 196 190 237 298 293 200 259 110 298ZM478 300L680 91 658 156 713 103 780 34 755 128 794 88 895 194 775 142 793 170 732 147 620 275 687 170ZM1250 239L1472 23 1428 132 1460 105 1403 201 1531 80 1569 52 1550 128 1600 8V160L1553 189 1540 145 1454 228Z"/>
    <path fill="var(--ridge)" d="M0 257L99 292 221 272 436 390 812 246 1110 355 1410 181 1456 208 1600 127V525H0Z"/>
    <path fill="var(--drift)" d="M0 232L243 348 430 395 910 288 1005 375 1378 229 1328 286 1514 215 1600 151V540H0Z"/>
    <g opacity=".48">${grove(-10, 1630, 431, 81, .5)}</g>
    <path fill="var(--frost)" d="M0 368Q332 420 580 416T1120 409Q1420 376 1600 324V540H0Z"/>
    <g opacity=".9">${grove(1300, 1640, 433, 15, .93)}${grove(-20, 210, 456, 10, .77)}</g>
    <path fill="var(--drift)" d="M0 411C270 388 366 520 860 457S1380 384 1600 436V540H0Z"/>
    <use href="#ice-pine" transform="translate(1572 470) scale(1.95)"/>
    <use href="#ice-pine" transform="translate(1498 480) scale(1.12)"/>
    <path fill="var(--frost)" d="M0 456Q302 536 666 471T1180 482Q1380 512 1600 446V540H0Z"/>
    <path fill="var(--drift)" d="M0 525Q200 466 899 522T1600 470V540H0Z"/>
  </svg>`;
}

export function globeBack() {
  return html`<svg class="snow-globe" viewBox="0 0 720 680" aria-hidden="true">
    <defs>
      <radialGradient id="dome-ice" cy=".63" r=".68">
        <stop stop-color="var(--horizon)"/><stop offset=".54" stop-color="var(--sky)"/>
        <stop offset=".84" stop-color="var(--ridge)"/><stop offset=".95" stop-color="var(--crystal)"/>
        <stop offset="1" stop-color="var(--bauble)"/>
      </radialGradient>
      <clipPath id="dome-mask"><circle cx="360" cy="310" r="280"/></clipPath>
    </defs>
    <circle cx="360" cy="310" r="303" fill="none" stroke="var(--signal)" stroke-dasharray="1 10" stroke-width="5" opacity=".42"/>
    <circle cx="360" cy="310" r="282" fill="url(#dome-ice)" stroke="var(--crystal)" stroke-width="5"/>
    <g clip-path="url(#dome-mask)">
      <path fill="var(--ridge)" d="M70 341L128 243 220 365 344 340 483 380 591 217 654 314V544H70Z"/>
      <path fill="var(--frost)" d="M54 350L128 243 119 281 138 268 166 312 130 289 88 348ZM533 305L591 217 585 249 601 241 637 312 594 265 598 288 568 278Z"/>
      <g opacity=".56">${grove(96, 650, 458, 30, .52)}</g>
      <path fill="var(--frost)" d="M55 381Q380 515 690 359V620H55Z"/>
      <path fill="var(--drift)" d="M50 396Q320 492 680 431V600H50Z"/>
      ${Array.from({length: 96}, (_, i) => html`<circle cx="${84 + (i * 199) % 551}" cy="${48 + i * i * 13 % 410}" r="${1 + i % 3 * .75}" fill="var(--snow)" opacity=".82"/>`)}
    </g>
  </svg>`;
}

function fir(x, y, scale) {
  return html`<g transform="translate(${x} ${y}) scale(${scale})">
    <use href="#ice-pine"/>
    <path stroke="var(--gold)" stroke-width="1.4" fill="none" d="M-12-136Q2-126 16-133M23-111Q3-93-24-102M-30-82Q17-57 34-69M39-49Q0-22-41-39"/>
    ${[[-11,-135],[8,-131],[20,-109],[-5,-100],[-25,-102],[-26,-80],[-2,-70],[26,-67],[32,-46],[13,-39],[-10,-35],[-35,-38]].map(([u,v]) => html`<circle cx="${u}" cy="${v}" r="8" fill="url(#winter-light)"/><circle cx="${u}" cy="${v}" r="2.8" fill="var(--starlight)"/>`)}
    ${star(0,-184, .92)}
  </g>`;
}

export function globeFront() {
  return html`<svg class="snow-globe snow-globe--front" viewBox="0 0 720 680" aria-hidden="true">
    <defs>
      <linearGradient id="winter-metal">
        <stop stop-color="var(--panel)"/><stop offset=".13" stop-color="var(--crystal-dark)"/>
        <stop offset=".29" stop-color="var(--panel-2)"/><stop offset=".65" stop-color="var(--panel)"/>
        <stop offset=".9" stop-color="var(--crystal-dark)"/><stop offset="1" stop-color="var(--panel)"/>
      </linearGradient>
      <radialGradient id="winter-shadow"><stop stop-color="var(--pine)" stop-opacity=".69"/><stop offset="1" stop-color="var(--pine)" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="365" cy="630" rx="337" ry="47" fill="url(#winter-shadow)"/>
    <g clip-path="url(#dome-mask)">
      ${fir(546,493,1.14)}${fir(171,482,.78)}
      <use href="#ice-pine" transform="translate(214 500) scale(.54)"/>
      <use href="#ice-pine" transform="translate(490 508) scale(.64)"/>
      <path fill="var(--drift)" d="M114 432Q328 555 620 444V551H114Z"/>
      <path fill="var(--frost)" d="M114 447C240 527 379 467 524 504L614 446V590H114Z"/>
      <path d="M100 320C85 180 225 58 312 62Q146 100 100 320M390 52Q601 82 620 291Q573 110 390 52" fill="var(--snow)" opacity=".85"/>
      <path d="M122 221A253 253 0 0 1 208 108M479 84A251 251 0 0 1 545 134M591 407L602 373" stroke="var(--snow)" stroke-width="8" stroke-linecap="round" opacity=".6" fill="none"/>
    </g>
    <path fill="url(#winter-metal)" d="M172 522Q360 490 548 522L559 557 587 593V618Q360 686 133 618V593L161 557Z"/>
    <path fill="var(--panel)" d="M149 573Q360 618 571 573L580 589Q360 645 140 589Z"/>
    <path d="M132 604Q360 667 588 604M160 548Q360 596 560 548" stroke="var(--gold)" stroke-width="3" fill="none"/>
    <path fill="var(--ridge)" d="M153 527Q360 481 567 527V547Q360 603 153 547Z"/>
    <path fill="var(--crystal)" stroke="var(--ridge)" stroke-width="2" d="M149 530Q175 506 231 505L480 506Q548 506 571 530 499 561 242 552L220 561 202 548 166 553Z"/>
    <path d="M168 528Q360 558 552 528" stroke="var(--ridge)" stroke-width="3" opacity=".62" fill="none"/>
    <path fill="var(--panel)" stroke="var(--gold)" stroke-width="2" d="M243 560H477L487 571V611L477 621H243L233 611V571Z"/>
    ${[192,528].map(x => html`<use href="#ice-crystal" color="var(--starlight)" transform="translate(${x} 583) scale(.59)"/>`)}
    ${star(161,120,1.75)}${star(561,163,.82)}${star(339,116,.92)}${star(105,381,.98)}${star(616,417,1.46)}${star(226,552,.79)}
  </svg>`;
}
