/**
 * Seasonal vignettes for the chapter index, sealed pages and recruitment desk: a small grove of
 * light cones on a surveyed ground line, in the same strands-and-bulbs language as the hero tree.
 * Each kind of page gets its own grove, so the headers rhyme without repeating.
 */
import { html, raw } from '../utils/dom.js';
import { COLORS, halo } from './lights.js';

const f = (n) => n.toFixed(1);

// [centre x, ground y, height, ring radius] per cone
const GROVES = {
  village: [[168, 292, 168, 64], [298, 302, 236, 92], [428, 290, 146, 56]],
  logbook: [[262, 302, 244, 96], [410, 294, 150, 58]],
  compass: [[300, 302, 250, 100]],
  post: [[228, 300, 210, 84], [372, 294, 152, 60]],
};

function cone([cx, gy, h, rx], n) {
  const ry = rx * 0.16; const ay = gy - h;
  const strands = rx > 80 ? 14 : 11; const beads = rx > 80 ? 11 : 8;
  let back = ''; let front = ''; const glow = ['', ''];
  for (let k = 0; k < strands; k++) {
    const a = (k / strands) * Math.PI * 2 + Math.PI / strands;
    const z = Math.cos(a); const px = cx + rx * Math.sin(a); const py = gy + ry * z;
    const far = z < -0.05;
    let s = `<path class="tree__strand" d="M${cx} ${ay}L${f(px)} ${f(py)}"/>`;
    for (let j = 1; j <= beads; j++) {
      const t = Math.pow(j / beads, 1.1); const x = cx + (px - cx) * t; const y = ay + (py - ay) * t;
      const c = COLORS[(j + k + n) % 4]; const r = 1.1 + t * 1.3;
      s += `<circle class="led led-${c}${far ? ' led--far' : ''}" cx="${f(x)}" cy="${f(y)}" r="${f(far ? r * 0.8 : r)}"/>`;
      if (!far) glow[(j + k) % 2] += halo(x, y, c, f(5 + r * 3));
    }
    if (far) back += s; else front += s;
  }
  const star = `<g transform="translate(${cx} ${ay - 6}) scale(${f(0.34 + h / 900)})"><circle r="40" fill="url(#led-halo-w)" class="tree__aura"/><path class="tree__star" d="M0-34L6.5-12 24-24 12-6.5 34 0 12 6.5 24 24 6.5 12 0 34-6.5 12-24 24-12 6.5-34 0-12-6.5-24-24-6.5-12Z"/><path class="tree__star-in" d="M0-18L3.5-3.5 18 0 3.5 3.5 0 18-3.5 3.5-18 0-3.5-3.5Z"/></g>`;
  const ring = `<ellipse class="tree__ring" cx="${cx}" cy="${gy}" rx="${rx}" ry="${f(ry)}"/><ellipse class="tree__pool" cx="${cx}" cy="${gy + 4}" rx="${f(rx * 1.2)}" ry="${f(ry * 2.2)}"/>`;
  return { back: ring + back, front: front + star, glow };
}

export function winterPost(kind = 'village') {
  const cones = (GROVES[kind] || GROVES.village).map((c, i) => cone(c, i));
  const box = 'viewBox="0 0 540 340"';
  const ticks = Array.from({ length: 49 }, (_, i) => `M${30 + i * 10} 318v${i % 6 ? 4 : 9}`).join('');
  const glow = (p) => `<svg class="glow-plane glow-plane--${p}" ${box}>${cones.map((c) => c.glow[p]).join('')}</svg>`;
  return html`<div class="winter-post winter-post--${kind}" aria-hidden="true">${raw(`
    <svg ${box}>
      <circle class="post__orbit" cx="300" cy="176" r="158"/>
      <circle class="post__orbit post__orbit--dash" cx="300" cy="176" r="168"/>
      <path class="post__ground" d="M18 312H522"/><path class="post__ticks" d="${ticks}"/>
      <text class="post__tag" x="522" y="336" text-anchor="end">25.12 // NOEL</text>
      ${cones.map((c) => c.back).join('')}
    </svg>
    ${glow(0)}${glow(1)}
    <svg ${box}>${cones.map((c) => c.front).join('')}</svg>`)}</div>`;
}
