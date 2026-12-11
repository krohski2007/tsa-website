import { raw } from '../utils/dom.js';

/** Four corner brackets with a node square on each; place inside a positioned box. size in px. */
export const brackets = ({ size = 18 } = {}) => raw(`<span class="gfx-brs" style="--br:${size}px" aria-hidden="true"><i class="gfx-br gfx-br--tl"></i><i class="gfx-br gfx-br--tr"></i><i class="gfx-br gfx-br--bl"></i><i class="gfx-br gfx-br--br"></i></span>`);
