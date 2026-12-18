/**
 * Christmas lights in the HUD's own line language: string lights on a twisted wire, a cone tree of
 * light strands, and the ice that freezes a sealed card. Geometry is computed once, here.
 *
 * Glow never animates inside one SVG: halos sit in their own <svg> planes (one per twinkle phase),
 * and CSS fades those planes as whole elements, so the compositor does the work (transform/opacity only).
 */
import { html, raw } from '../utils/dom.js';

export const COLORS = ['r', 'g', 'i', 'w']; // holly red, gold, ice, warm white (see tokens.css --led-*)
const f = (n) => n.toFixed(1);

/* ---------- string lights ---------- */

export function bulb(x, y, deg, c, k = 1) {
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${k})"><rect class="led-cap" x="-2.6" y="-1" width="5.2" height="6"/><path class="led led-${c}" d="M0 4.5C3.8 4.5 4.6 9 4.4 12 4.1 15.6 2.2 18.4 0 18.4-2.2 18.4-4.1 15.6-4.4 12-4.6 9-3.8 4.5 0 4.5Z"/><path class="led-hi" d="M-1.6 8.5Q-2.4 11.5-1.6 14"/></g>`;
}
export const halo = (x, y, c, r = 15) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="url(#led-halo-${c})"/>`;

/** Points along a chain of sagging spans. anchors: [[x, y], ...]; one quadratic curve per span. */
export function along(anchors, sag, gap) {
  const pts = []; let d = '';
  anchors.slice(1).forEach(([x1, y1], s) => {
    const [x0, y0] = anchors[s];
    const cx = (x0 + x1) / 2; const cy = (y0 + y1) / 2 + sag * 2;
    d += `${s ? '' : `M${x0} ${y0}`}Q${cx} ${f(cy)} ${x1} ${y1}`;
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / gap));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n; const u = 1 - t;
      const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
      const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
      const dx = 2 * u * (cx - x0) + 2 * t * (x1 - cx); const dy = 2 * u * (cy - y0) + 2 * t * (y1 - cy);
      pts.push([x, y, (Math.atan2(dy, dx) * 180) / Math.PI]);
    }
  });
  return { d, pts };
}

/**
 * A full-width string of lights. The drawing is `w` wide and anchored to the top; on narrow screens
 * its sides are cut, never squeezed. Two halo planes take turns, so the string breathes.
 */
export function garland({ w = 1600, h = 120, spans = 5, sag = 26, gap = 46, top = 6, cls = '' } = {}) {
  const anchors = Array.from({ length: spans + 1 }, (_, i) => [Math.round((i * w) / spans), top]);
  const { d, pts } = along(anchors, sag, gap);
  const box = `viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMin slice"`;
  const glow = (p) => `<svg class="glow-plane glow-plane--${p}" ${box}>${pts.map(([x, y, a], i) => (i % 2 === p ? halo(x - Math.sin((a * Math.PI) / 180) * 12, y + Math.cos((a * Math.PI) / 180) * 12, COLORS[i % 4]) : '')).join('')}</svg>`;
  return html`<div class="garland ${cls}" aria-hidden="true">${raw(glow(0) + glow(1))}${raw(`<svg ${box}>
    <path class="garland__wire" d="${d}"/><path class="garland__wire garland__wire--twist" d="${d}" transform="translate(0 1.6)"/>
    ${anchors.map(([x, y]) => `<circle class="garland__hook" cx="${x}" cy="${y}" r="3"/>`).join('')}
    ${pts.map(([x, y, a], i) => bulb(x, y, a, COLORS[i % 4])).join('')}
  </svg>`)}</div>`;
}

/* ---------- the tree of light ---------- */

const TREE = { apex: [360, 104], base: [360, 606], rx: 282, ry: 44, strands: 20, beads: 15 };

/** Strands run from the star to a ring on the ground, like the light cones in a town square.
 *  Strands behind the hologram are drawn in the back plane, dimmer; the rest cross in front of it.
 *  A bead's colour steps one place per strand, which reads as a spiral wound around the cone. */
function treeBeads() {
  const { apex: [ax, ay], base: [bx, by], rx, ry, strands, beads } = TREE;
  const out = [];
  for (let k = 0; k < strands; k++) {
    const a = (k / strands) * Math.PI * 2 + Math.PI / strands;
    const z = Math.cos(a); // 1 = facing the viewer
    const px = bx + rx * Math.sin(a); const py = by + ry * z;
    const pts = [];
    for (let j = 1; j <= beads; j++) {
      const t = Math.pow(j / beads, 1.12);
      pts.push({ x: ax + (px - ax) * t, y: ay + (py - ay) * t, r: 1.5 + t * 1.9, c: COLORS[(j + k) % 4], phase: (j + k * 2) % 3 });
    }
    out.push({ k, z, px, py, pts });
  }
  return out;
}

const TICKS = Array.from({ length: 90 }, (_, i) => {
  const a = (i / 90) * Math.PI * 2; const long = i % 5 === 0;
  const { base: [bx, by], rx, ry } = TREE; const r0 = long ? 1.07 : 1.045;
  return `M${f(bx + Math.cos(a) * rx * 1.02)} ${f(by + Math.sin(a) * ry * 1.02)}L${f(bx + Math.cos(a) * rx * r0)} ${f(by + Math.sin(a) * ry * r0)}`;
}).join('');

export function lightTree(core = '') {
  const S = treeBeads();
  const { apex: [ax, ay], base: [bx, by], rx, ry } = TREE;
  const box = 'viewBox="0 0 720 720"';
  const strand = (s) => `<path class="tree__strand" d="M${ax} ${ay}L${f(s.px)} ${f(s.py)}"/>`;
  const beads = (s, back) => s.pts.map((p) => `<circle class="led led-${p.c}${back ? ' led--far' : ''}" cx="${f(p.x)}" cy="${f(p.y)}" r="${f(back ? p.r * 0.8 : p.r)}"/>`).join('');
  const back = S.filter((s) => s.z < -0.05); const front = S.filter((s) => s.z >= -0.05);
  const hoop = (t, cls) => `<ellipse class="${cls}" cx="${bx}" cy="${f(ay + (by - ay) * t)}" rx="${f(rx * t)}" ry="${f(ry * t)}"/>`;
  const glow = (p) => `<svg class="glow-plane glow-plane--${p}" ${box}>${front.flatMap((s) => s.pts.filter((q) => q.phase === p).map((q) => halo(q.x, q.y, q.c, 7 + q.r * 3.2))).join('')}</svg>`;
  return html`<div class="tree" aria-hidden="true">
    ${raw(`<svg class="tree__back" ${box}>
      <ellipse class="tree__pool" cx="${bx}" cy="${by + 8}" rx="${rx * 1.18}" ry="${ry * 1.9}"/>
      <path class="tree__ticks" d="${TICKS}"/>
      <ellipse class="tree__ring" cx="${bx}" cy="${by}" rx="${rx}" ry="${ry}"/>
      <ellipse class="tree__ring tree__ring--dash" cx="${bx}" cy="${by}" rx="${f(rx * 1.12)}" ry="${f(ry * 1.12)}"/>
      ${hoop(0.36, 'tree__hoop')}${hoop(0.68, 'tree__hoop')}
      <g class="tree__far">${back.map((s) => strand(s) + beads(s, true)).join('')}</g>
    </svg>`)}
    <div class="tree__core">${core}</div>
    ${raw(glow(0) + glow(1) + glow(2))}
    ${raw(`<svg class="tree__front" ${box}>
      ${front.map((s) => strand(s)).join('')}
      ${front.map((s) => beads(s, false)).join('')}
      <g transform="translate(${ax} ${ay - 10})">
        <circle r="46" fill="url(#led-halo-w)" class="tree__aura"/>
        <path class="tree__star" d="M0-34L6.5-12 24-24 12-6.5 34 0 12 6.5 24 24 6.5 12 0 34-6.5 12-24 24-12 6.5-34 0-12-6.5-24-24-6.5-12Z"/>
        <path class="tree__star-in" d="M0-18L3.5-3.5 18 0 3.5 3.5 0 18-3.5 3.5-18 0-3.5-3.5Z"/>
        <path class="tree__mast" d="M0 40V58"/>
      </g>
    </svg>`)}
  </div>`;
}

/* ---------- ice over a sealed card ---------- */

const ICICLES = (() => {
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let x = 0; let d = 'M0 0';
  while (x < 600) {
    const w = 9 + r() * 16; const len = 6 + r() * r() * 34;
    d += `L${f(x + w * 0.45)} ${f(len)}L${f(x + w)} 0`;
    x += w;
  }
  return `${d}V-4H0Z`;
})();

/** Frost for a frozen (sealed) card: icicles on the top edge, rime in the corners, a crack, a crystal. */
export function frost({ crystal = true } = {}) {
  return html`<span class="frost" aria-hidden="true">
    ${raw(`<svg class="frost__icicles" viewBox="0 -4 600 44" preserveAspectRatio="xMinYMin slice"><path d="${ICICLES}"/></svg>`)}
    ${raw(`<svg class="frost__rime" viewBox="0 0 400 260" preserveAspectRatio="none"><path d="M0 214L38 196 52 226 88 205M0 160L24 170 20 196M400 70L362 84 350 58 318 76M400 126L376 118 384 92M262 0L270 26 298 32 302 58M120 260L132 236 160 240"/></svg>`)}
    ${crystal ? html`<svg class="frost__flake" viewBox="-32 -32 64 64"><use href="#ice-crystal"/></svg>` : ''}
    <i class="frost__sheen"></i>
  </span>`;
}

/** The small crystal used where a lock used to sit, for frozen (sealed) Divisions. */
export const flake = html`<svg class="flake-ico" viewBox="-32 -32 64 64" aria-hidden="true"><use href="#ice-crystal"/></svg>`;

/** Icicles alone, for the top edge of a card that is not fully frozen. */
export const icicles = (cls = '') => html`<span class="icicles ${cls}" aria-hidden="true">${raw(`<svg viewBox="0 -4 600 44" preserveAspectRatio="xMinYMin slice"><path d="${ICICLES}"/></svg>`)}</span>`;

/** A large snow crystal drawn as an instrument dial: degree ring, two scales and the six-arm crystal. */
export function crystalDial(cls = '') {
  const ticks = Array.from({ length: 120 }, (_, i) => {
    const a = (i / 120) * Math.PI * 2; const r1 = i % 10 === 0 ? 262 : i % 5 === 0 ? 270 : 276;
    return `M${f(Math.cos(a) * r1)} ${f(Math.sin(a) * r1)}L${f(Math.cos(a) * 284)} ${f(Math.sin(a) * 284)}`;
  }).join('');
  const arm = 'M0-40V-236M-26-196L0-170 26-196M-22-140L0-118 22-140M-16-88L0-74 16-88M0-118L38-150M0-170L30-196';
  return html`<svg class="dial ${cls}" viewBox="-300 -300 600 600" aria-hidden="true">${raw(`
    <circle class="dial__ring" r="292"/><path class="dial__ticks" d="${ticks}"/>
    <circle class="dial__ring dial__ring--dash" r="246"/><circle class="dial__ring" r="40"/>
    <g class="dial__turn">
      ${Array.from({ length: 6 }, (_, i) => `<path class="dial__arm" transform="rotate(${i * 60})" d="${arm}"/>`).join('')}
      ${Array.from({ length: 6 }, (_, i) => `<circle class="dial__node" transform="rotate(${i * 60 + 30})" cy="-246" r="4"/>`).join('')}
    </g>`)}</svg>`;
}
