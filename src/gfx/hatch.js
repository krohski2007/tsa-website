import { raw } from '../utils/dom.js';

/** A hatch band or block (fine diagonal stripes from --hazard). w/h are CSS lengths. */
export const hatch = ({ w = '100%', h = '8px', cls = '' } = {}) => raw(`<i class="gfx-hatch ${cls}" style="--w:${w};--h:${h}" aria-hidden="true"></i>`);
