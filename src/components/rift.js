/**
 * A rift: a broken patch of space the world is rejecting, with blocks of the old world
 * drifting around its core. Drawn once as SVG; the blocks float with CSS transforms only.
 * Hover pushes the blocks outward; pressing the core makes it flare.
 */
import { raw } from '../utils/dom.js';

const r = (n) => Math.round(n * 10) / 10;
// isometric block at (x, y), size s
function cube(x, y, s, i, glitch) {
  const w = s * 0.866;
  const top = `M${r(x)} ${r(y - s)}L${r(x + w)} ${r(y - s / 2)}L${r(x)} ${r(y)}L${r(x - w)} ${r(y - s / 2)}Z`;
  const left = `M${r(x - w)} ${r(y - s / 2)}L${r(x)} ${r(y)}L${r(x)} ${r(y + s)}L${r(x - w)} ${r(y + s / 2)}Z`;
  const right = `M${r(x)} ${r(y)}L${r(x + w)} ${r(y - s / 2)}L${r(x + w)} ${r(y + s / 2)}L${r(x)} ${r(y + s)}Z`;
  const dx = r((x - 240) / 6), dy = r((y - 240) / 6);
  return `<g class="rift__cube" style="--t:${5 + (i % 4) * 1.3}s;--at:${-i * 0.7}s;--ox:${dx}px;--oy:${dy}px">
    ${glitch ? `<path d="${top}${left}${right}" class="rift__ghost rift__ghost--c"/><path d="${top}${left}${right}" class="rift__ghost rift__ghost--r"/>` : ''}
    <path d="${left}" class="rift__l"/><path d="${right}" class="rift__r"/><path d="${top}" class="rift__t"/></g>`;
}

const CUBES = [[120, 140, 26, 1], [356, 118, 18, 0], [392, 248, 30, 1], [92, 300, 20, 0], [168, 388, 16, 0], [330, 372, 24, 1], [214, 78, 12, 0], [64, 196, 12, 0], [420, 358, 12, 0], [276, 436, 14, 0], [300, 160, 10, 0], [186, 318, 10, 0]];
// the tear: a jagged closed shape around the core
const TEAR = 'M238 86L254 136L246 166L276 192L262 224L294 258L268 286L278 330L246 380L240 336L216 312L226 276L200 248L222 214L204 180L228 150Z';

export function rift(label) {
  return raw(`<figure class="rift" data-rift data-loop role="img" aria-label="${label}">
  <svg viewBox="0 0 480 480" aria-hidden="true">
    <defs>
      <radialGradient id="rift-core" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#bfe9ff"/><stop offset="1" stop-color="#6a5cff" stop-opacity="0"/></radialGradient>
      <linearGradient id="rift-in" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a1230"/><stop offset=".55" stop-color="#040714"/><stop offset="1" stop-color="#14103a"/></linearGradient>
    </defs>
    <radialGradient id="rift-aura"><stop offset="0" class="rift__a0"/><stop offset="1" class="rift__a1"/></radialGradient><circle cx="240" cy="232" r="200" fill="url(#rift-aura)"/>
    <g class="rift__edge rift__edge--c"><path d="${TEAR}"/></g>
    <g class="rift__edge rift__edge--r"><path d="${TEAR}"/></g>
    <path class="rift__tear" d="${TEAR}"/>
    ${CUBES.map(([x, y, s, g], i) => cube(x, y, s, i, g)).join('')}
    <g class="rift__core" data-core>
      <circle cx="240" cy="228" r="40" fill="url(#rift-core)"/>
      <path d="M240 212L252 228L240 244L228 228Z" class="rift__gem"/>
    </g>
  </svg></figure>`);
}
