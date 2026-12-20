/**
 * Heading print: the title is stamped in from the left edge by an ink bar that leaves a little
 * frost behind (effects/stamp.js). Skipped under reduced motion / effects off.
 * (File keeps its old name so existing imports stay valid.)
 */
import { stamp } from '../effects/stamp.js';

export function pulse(el, { duration = 640, delay = 0 } = {}) {
  stamp(el, { duration: Math.min(duration, 900), delay });
}
