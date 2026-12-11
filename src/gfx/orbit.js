import { raw } from '../utils/dom.js';

/** Orbit rings: ellipses [rx, ry, rotateDeg]; the dashed one turns slowly. */
export function orbit({ rings = [[290, 120, -24], [236, 236, 0, true], [170, 290, 32]], cls = '' } = {}) {
  const e = rings.map(([rx, ry, rot = 0, dash]) => `<ellipse cx="300" cy="300" rx="${rx}" ry="${ry}" style="--rot:${rot}deg"${dash ? ' class="is-dash"' : ''}/>`).join('');
  return raw(`<svg class="gfx-orbit ${cls}" viewBox="0 0 600 600" aria-hidden="true">${e}</svg>`);
}
