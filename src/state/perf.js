/**
 * Performance tier. `html.perf-lite` stops the ambient loops (castle drift, fog, rings);
 * the look and all interactions stay. Chosen on very weak devices (2 cores or 2 GB) or when
 * a short frame-time probe after load is slow; remembered for the session.
 */
const KEY = 'tsa.perf';
let lite = false;

try { lite = sessionStorage.getItem(KEY) === 'lite'; } catch { /* ignore */ }
if (!lite) {
  const cores = navigator.hardwareConcurrency || 8;
  const mem = navigator.deviceMemory || 8;
  if (cores <= 2 || mem <= 2) lite = true;
}
const apply = () => document.documentElement.classList.toggle('perf-lite', lite);
apply();

export const isLite = () => lite;

/** Sample ~90 frames once the page is idle; if most are slow, switch to lite. */
export function probePerformance(onChange) {
  if (lite) return;
  const samples = [];
  let prev = 0, raf = 0;
  const tick = (t) => {
    if (prev) samples.push(t - prev);
    prev = t;
    if (samples.length < 90) { raf = requestAnimationFrame(tick); return; }
    samples.sort((a, b) => a - b);
    const median = samples[samples.length >> 1];
    if (median > 24) { // under ~40 fps while the page is just sitting there
      lite = true;
      try { sessionStorage.setItem(KEY, 'lite'); } catch { /* ignore */ }
      apply();
      onChange?.();
    }
  };
  setTimeout(() => { raf = requestAnimationFrame(tick); }, 2500);
  return () => cancelAnimationFrame(raf);
}
