import { createStore } from './store.js';
import { clearLite } from './perf.js';

const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Visual-effects preference. Defaults off when the OS asks for reduced motion. */
export const prefsStore = createStore('tsa.prefs.v2', { effects: !reduced, seenLoader: false });
export const effectsOn = () => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return prefsStore.get()?.effects !== false;
};
export function setEffects(on) {
  prefsStore.set((p) => ({ ...p, effects: on }));
  document.documentElement.classList.toggle('fx-off', !on);
  if (on) clearLite();
}
