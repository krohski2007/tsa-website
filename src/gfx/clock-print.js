/** The same engraving feeds the WebGL dial and the static print shown during loading. */
import { html } from '../utils/dom.js';
import { G } from '../locales/glossary.js';
import { insignia } from '../components/icons.js';
import { seed } from './seed.js';
import { SHARDS, outline } from './clock-shards.js';

const hours = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const glyphs = {
  I: [19, 'M0 0H18V1L12 3V47L18 49V50H0V49L6 47V3L0 1Z'],
  V: [43, 'M0 0H19V1L13 3L24 39L37 3L31 1V0H45V1L40 3L22 51H20L5 3L0 1Z'],
  X: [44, 'M0 0H19V1L13 3L23 21L36 3L30 1V0H44V1L39 3L25 24L39 47L44 49V50H24V49L31 47L20 28L7 47L14 49V50H0V49L4 47L18 25L5 3L0 1Z'],
};

function roman(number) {
  const type = [...number].map(letter => glyphs[letter]);
  let x = -type.reduce((sum, [width]) => sum + width, 0) / 2;
  return type.map(([width, d]) => {
    const mark = html`<path transform="translate(${x} -340)" d="${d}"/>`;
    x += width;
    return mark;
  });
}

const repeat = (count, fn) => Array.from({ length: count }, (_, i) => fn(i));
const ring = (r, width, opacity = 1) =>
  html`<circle r="${r}" stroke-width="${width}" opacity="${opacity}"/>`;
const scale = (r, length, ticks, width) =>
  html`<circle r="${r}" stroke-width="${length}" pathLength="${ticks}" stroke-dasharray="${width} ${1-width}"/>`;

// Opening pose from the TSA closing shot, in clockwise degrees from twelve.
export const pose = { hour: -57, minute: 38, second: 233 };

function clockDial() {
  const css = getComputedStyle(document.documentElement);
  const [ink, blue, edge, silver, ice, gilt] = ['enamel', 'blue', 'edge', 'silver', 'ice', 'gilt']
    .map(name => css.getPropertyValue('--clock-' + name).trim());
  const rand = seed('tsa-chronometer');
  const sparks = repeat(176, () => {
    const a = rand() * 2 * Math.PI, r = 11 + Math.sqrt(rand()) * 382;
    return html`<circle cx="${Math.round(Math.sin(a)*r)}" cy="${Math.round(Math.cos(a)*r)}" r="${(.4 + rand()*1.4).toFixed(1)}"/>`;
  });
  return html`<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1536" viewBox="-500 -500 1000 1000">
    <defs>
      <radialGradient id="tsa-dial">
        <stop stop-color="${ink}"/><stop offset=".31" stop-color="${blue}"/>
        <stop offset=".338" stop-color="${edge}"/><stop offset=".35" stop-color="${ink}"/>
        <stop offset=".48" stop-color="${blue}"/><stop offset=".51" stop-color="${edge}"/>
        <stop offset=".543" stop-color="${blue}"/><stop offset=".639" stop-color="${ink}"/>
        <stop offset=".70" stop-color="${blue}"/><stop offset=".72" stop-color="${edge}"/>
        <stop offset=".74" stop-color="${ink}"/><stop offset=".815" stop-color="${ink}"/>
        <stop offset=".84" stop-color="${edge}"/><stop offset=".89" stop-color="${blue}"/>
        <stop offset=".95" stop-color="${ink}"/><stop offset="1" stop-color="${edge}"/>
      </radialGradient>
      <linearGradient id="tsa-inlay" x2="1" y2=".6">
        <stop stop-color="${ice}"/><stop offset=".3" stop-color="${edge}"/>
        <stop offset=".48" stop-color="${ice}"/><stop offset=".76" stop-color="${silver}"/>
        <stop offset="1" stop-color="${ice}"/>
      </linearGradient>
      <g id="tsa-sector" fill="none">
        <path d="M-28-213L-16-194 0-210 16-194 28-213"
          stroke="${gilt}" stroke-width="1.4" opacity=".65"/>
        <path d="M0-240V-225M0-192L3-184 0-178-3-184Z"
          stroke="${silver}" stroke-width="1.4"/>
        <circle cy="-237" r="2" fill="${ice}"/>
      </g>
      <g id="tsa-index">
        <path d="M0-469L11-437 0-410-11-437Z" stroke="${ice}" stroke-width="2.6" fill="${blue}"/>
        <path d="M0-464V-416L-7-437Z" fill="${silver}" opacity=".72"/><path d="M0-464L7-437 0-437Z" fill="${gilt}"/>
        <path d="M0-416L2.7-396 0-368-2.7-396Z" fill="${ice}"/>
        <path d="M0-288L6-271 0-245-6-271Z" fill="${ice}"/>
      </g>
    </defs>
    <circle r="500" fill="url(#tsa-dial)"/>
    <g fill="${ice}" opacity=".53">${sparks}</g>
    <g stroke="${silver}" fill="none">
      ${ring(496,2)}<g opacity=".47">${scale(481,15,180,.09)}${scale(482,21,60,.08)}</g>
      ${ring(470,2)}${ring(460,1)}${ring(450,1.6,.8)}${ring(431,1.4,.65)}
      ${ring(421,2)}${ring(410,1.5)}${ring(402,3)}${scale(385,16,240,.16)}
      ${scale(386,20,60,.095)}${ring(373,1.4)}${ring(366,3)}${ring(358,1.3)}
      ${ring(274,2)}${ring(267,2.5)}${scale(254,13,216,.15)}
      ${ring(243,1.2)}${ring(231,1)}${scale(236,2.7,120,.26)}
      ${ring(170,2.4)}${ring(164,1,.56)}
    </g>
    <g fill="none" stroke="${gilt}">${ring(411,2,.75)}${ring(369,2.5)}${ring(249,1)}${ring(176,1,.65)}</g>
    ${repeat(24, i => html`<use href="#tsa-sector" transform="rotate(${15*i})"/>`)}
    ${hours.map((number, i) => html`<g transform="rotate(${i*30})">
      <g fill="${ice}" opacity=".96">${roman(number)}</g>
      <use href="#tsa-index"/>
      <g transform="rotate(15)">
        <path d="M0-336L5-316 0-295-5-316Z" fill="${gilt}"/>
        <path d="M0-336V-295L-5-316Z" fill="${ice}"/>
        <path d="M0-456L4-435 0-421-4-435Z" fill="${ice}"/>
      </g>
    </g>`)}
    <g fill="url(#tsa-inlay)">
      ${repeat(4,i => html`<path transform="rotate(${90*i})" d="M0-184L4-147 1-137 0-74-1-137-4-147Z"/>`)}
    </g>
    <svg x="-53" y="-154" width="106" height="112" viewBox="0 0 100 112" color="${ice}">
      ${insignia({ title: G.tsa, strokeWidth: 2.4, wings: false })}
    </svg>
    <g text-anchor="middle" font-family="Georgia,serif">
      <text y="94" x="4" font-size="33" letter-spacing="8" fill="${ice}">${G.tsa}</text>
      <text y="117" font-size="9.4" letter-spacing="1.3" fill="${gilt}">${G.tsaFull.toUpperCase()}</text>
    </g>
  </svg>`;
}

// Both themes use the same enamel. Keep the repeated engravings out of the page DOM.
let source;
export function dialSource() {
  return source ??= 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(clockDial());
}

/** The loading / no-WebGL print: the same dial, broken into the same four shards as the hologram. */
export function clockPrint() {
  return html`<svg class="core__print" aria-hidden="true" viewBox="-630 -550 1260 1310">
    <defs>
      <g id="tsa-face">
        <image href="${dialSource()}" x="-500" y="-500" width="1000" height="1000"/>
        <g fill="var(--clock-ice)" stroke="var(--clock-silver)" stroke-width="2">
          <path transform="rotate(${pose.hour})" d="M0-224L18-153 4-12 0 72-4-12-18-153Z"/>
          <path transform="rotate(${pose.minute})" d="M0-357L11-239 3-8 0 65-3-8-11-239Z"/>
          <path transform="rotate(${pose.second})" d="M0-364V130"/>
          <circle r="21" stroke="var(--clock-gilt)" stroke-width="6"/>
        </g>
      </g>
      ${SHARDS.map((s) => html`<clipPath id="tsa-shard-${s.i}"><polygon points="${outline(s)}"/></clipPath>`)}
    </defs>
    <g transform="scale(.93 1) rotate(-5)">
      ${SHARDS.map((s) => html`<g transform="translate(${s.drift[0].toFixed(1)} ${s.drift[1].toFixed(1)}) rotate(${s.spin} ${s.centre[0].toFixed(1)} ${s.centre[1].toFixed(1)})">
        <use href="#tsa-face" clip-path="url(#tsa-shard-${s.i})"/></g>`)}
    </g>
  </svg>`;
}
