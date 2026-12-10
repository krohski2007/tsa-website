/**
 * Heading print: the title is stamped in from the left edge, like a dossier line being
 * typed onto the screen. clip-path only; skipped under reduced motion / effects off.
 * (File keeps its old name so existing imports stay valid.)
 */
import { still } from '../effects/motion.js';

export function pulse(el, { duration = 520 } = {}) {
  if (!el || still()) return;
  el.animate(
    [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }],
    { duration, easing: 'cubic-bezier(0.7, 0, 0.2, 1)' },
  );
}
