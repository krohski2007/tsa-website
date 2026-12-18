/**
 * Alpine backdrop for the hero, printed in one ink. Every layer is the same blue mixed into the
 * page field at a different strength (far = faint, near = strong); snow is the light tone of that
 * ink. Only the tree of light in front keeps its colours. Shapes come from the first Christmas pass.
 */
import { html } from '../utils/dom.js';

// One fir, mono: body, boughs and snow, each a tone of the same ink (set per grove by --pk/--ps).
const TIERS = [1, 0.83, 0.68, 0.52, 0.38, 0.26];
const pine = html`<g id="mono-pine">
  <path class="mp-body" d="M-3-48H3L4 1H-4Z"/>
  ${TIERS.map((s, i) => html`<g transform="translate(0 ${-i * 26 - 8}) scale(${s} ${0.6 + s * 0.48})">
    <path class="mp-body" d="M0-67L-16-38-12-39-32-20-24-23-49-5-33-7-37-2-16-7-21-1-2-6 8-1 7-5 27 0 21-7 41-2 37-7 49-5 23-27 32-23 11-45 15-43Z"/>
    <path class="mp-bough" d="M0-67L-17-36-13-37-35-15-20-21-40-7-10-17-21-8 0-14 13-9 4-17 35-10 10-35Z"/>
    <path class="mp-snow" d="M0-67Q-12-38-27-28L-17-30-46-10-28-13-32-9-5-23 5-20 2-25 22-19 18-23 32-19 9-43 14-40Z"/>
  </g>`)}
</g>`;

function grove(start, end, y, count, scale) {
  return Array.from({ length: count }, (_, i) => {
    const k = scale * (1 + Math.sin(i * 38.7) * 0.29 + Math.cos(i * 1.85) * 0.27);
    return html`<use href="#mono-pine" transform="translate(${(start + (i * (end - start)) / count).toFixed(1)} ${y + Math.round(Math.sin(i) * 7)}) scale(${k.toFixed(2)})"/>`;
  });
}

export function alps() {
  return html`<svg class="alps" viewBox="0 0 1600 540" preserveAspectRatio="none" aria-hidden="true">
    <defs>${pine}</defs>
    <path class="al al--far" d="M0 240L92 167 138 221 200 196 299 291 450 252 496 279 680 91 710 103 780 34 972 258 1250 239 1472 23 1518 88 1569 52 1600 8V540H0Z"/>
    <path class="al al--cap" d="M0 240L92 167 62 224 97 207 127 270 200 196 190 237 298 293 200 259 110 298ZM478 300L680 91 658 156 713 103 780 34 755 128 794 88 895 194 775 142 793 170 732 147 620 275 687 170ZM1250 239L1472 23 1428 132 1460 105 1403 201 1531 80 1569 52 1550 128 1600 8V160L1553 189 1540 145 1454 228Z"/>
    <path class="al al--ridge" d="M0 257L99 292 221 272 436 390 812 246 1110 355 1410 181 1456 208 1600 127V525H0Z"/>
    <path class="al al--hill" d="M0 232L243 348 430 395 910 288 1005 375 1378 229 1328 286 1514 215 1600 151V540H0Z"/>
    <g class="al-grove al-grove--far">${grove(-10, 1630, 431, 81, 0.5)}</g>
    <path class="al al--snow" d="M0 368Q332 420 580 416T1120 409Q1420 376 1600 324V540H0Z"/>
    <g class="al-grove al-grove--mid">${grove(1300, 1640, 433, 15, 0.93)}${grove(-20, 210, 456, 10, 0.77)}</g>
    <path class="al al--drift" d="M0 411C270 388 366 520 860 457S1380 384 1600 436V540H0Z"/>
    <g class="al-grove al-grove--near"><use href="#mono-pine" transform="translate(1572 470) scale(1.95)"/><use href="#mono-pine" transform="translate(1498 480) scale(1.12)"/></g>
    <path class="al al--snow2" d="M0 456Q302 536 666 471T1180 482Q1380 512 1600 446V540H0Z"/>
    <path class="al al--floor" d="M0 525Q200 466 899 522T1600 470V540H0Z"/>
  </svg>`;
}

/** The same ranges without the forests: a quiet horizon for the recruitment band. */
export function horizon(cls = '') {
  return html`<svg class="alps alps--horizon ${cls}" viewBox="0 0 1600 300" preserveAspectRatio="none" aria-hidden="true">
    <path class="al al--far" d="M0 140L92 67 138 121 200 96 299 191 450 152 496 179 680 -9 710 3 780 -66 972 158 1250 139 1472 -77 1518 -12 1569 -48 1600 -92V300H0Z" transform="translate(0 70) scale(1 .8)"/>
    <path class="al al--ridge" d="M0 157L99 192 221 172 436 290 812 146 1110 255 1410 81 1456 108 1600 27V300H0Z" transform="translate(0 40) scale(1 .85)"/>
    <path class="al al--snow" d="M0 228Q332 280 580 276T1120 269Q1420 236 1600 184V300H0Z"/>
    <path class="al al--floor" d="M0 285Q200 246 899 282T1600 250V300H0Z"/>
  </svg>`;
}
