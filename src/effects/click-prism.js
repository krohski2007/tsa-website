/** Press feedback: primary actions answer with a shard burst, everything else with a target lock. */
import { burst, ring } from './burst.js';

export function initClickPrism() {
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.target.closest?.('a[href], button, [role="tab"], summary')) return;
    if (e.target.closest('[data-open-menu]')) return; // opening the menu has its own burst
    if (e.target.closest('.btn:not(.btn--ghost)')) burst(e.clientX, e.clientY, { size: 'sm' });
    else ring(e.clientX, e.clientY);
  }, { passive: true });
}
