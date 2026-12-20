/**
 * Performance tier. `html.perf-lite` stops the ambient loops (castle drift, fog, rings);
 * the look and all interactions stay. Chosen on very weak devices (2 cores or 2 GB) or when
 * a short frame-time probe after load is slow; remembered for the session. Turning the effects
 * switch on clears it: the visitor has asked for the full site.
 */
const KEY = 'tsa.perf.v2'; // v2: flags set by the old, stricter probe are ignored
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

let chosen = false; // the visitor turned effects on: no probe overrides that this session
export function clearLite() {
  chosen = true;
  if (!lite) return;
  lite = false;
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
  apply();
}

/** Sample ~90 frames once the page is idle; if most are slow, switch to lite. */
export function probePerformance(onChange) {
  if (lite || chosen) return;
  const samples = [];
  let prev = 0, raf = 0;
  const tick = (t) => {
    if (prev) samples.push(t - prev);
    prev = t;
    if (samples.length < 90) { raf = requestAnimationFrame(tick); return; }
    samples.sort((a, b) => a - b);
    const at = (k) => samples[Math.floor(samples.length * k)];
    const median = at(0.5);
    // A browser that holds a fixed low rate (battery saver, a 30 Hz cap) delivers even frames:
    // it is not struggling, and freezing the hero there looked like a crash. Slow means uneven
    // frames under ~40 fps, or a rate so low (under ~22 fps) that even an even beat is too slow.
    const even = at(0.9) - at(0.1) < 6;
    if (!chosen && ((median > 24 && !even) || median > 45)) {
      lite = true;
      try { sessionStorage.setItem(KEY, 'lite'); } catch { /* ignore */ }
      apply();
      onChange?.();
    }
  };
  // wait for a quiet moment: on the live site chunks, fonts and the hero's shaders are still landing at 2.5 s
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
  setTimeout(() => idle(() => { raf = requestAnimationFrame(tick); }, { timeout: 2000 }), 2500);
  return () => cancelAnimationFrame(raf);
}
