/** Press feedback: primary actions answer with a burst, everything else with a ring. */
import { burst, ring } from './burst.js';

export function initClickPrism() {
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.target.closest?.('a[href], button, [role="tab"], summary')) return;
    if (e.target.closest('.btn:not(.btn--ghost)')) burst(e.clientX, e.clientY, { size: 'sm' });
    else ring(e.clientX, e.clientY);
  }, { passive: true });
}
