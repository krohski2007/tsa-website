/**
 * Redacted copy: most words of a line sit under solid bars, like a sealed file, and the
 * bars glitch now and then (jitter, junk glyphs, a word that leaks for a split second).
 * `redact()` makes the markup; `mountRedact(root)` runs the glitch and returns a stopper.
 * The bars stay when effects are off; only the glitch stops (fx-off, reduced motion, perf-lite).
 */
import { esc, raw } from '../utils/dom.js';
import { seed } from './seed.js';
import { still } from '../effects/motion.js';
import { t } from '../i18n/index.js';

const KEEP = /^(ETMI|TSA|core|Division|Team)$/i;
const JUNK = '▓▒░█#@$%&*01ΞΨΩ/<>';
const RUN = 3; // most words under one bar

/** Splits trailing punctuation off a word so it stays outside the bar. */
const split = (w) => { const m = w.match(/^(.*?)([,.;:!?…)]*)$/u); return [m[1], m[2]]; };

export function redact(text, { seed: key = text, keep = 0.28 } = {}) {
  const rand = seed(`redact:${key}`);
  const words = String(text).split(/\s+/).filter(Boolean);
  // Decide per word; the first word and the key terms always show, so the line keeps a shape.
  const show = words.map((w, i) => i === 0 || KEEP.test(split(w)[0]) || rand() < keep);
  const out = []; const sr = [];
  for (let i = 0; i < words.length;) {
    if (show[i]) { out.push(esc(words[i])); sr.push(words[i]); i++; continue; }
    let j = i; while (j < words.length && !show[j] && j - i < RUN) j++;
    const run = words.slice(i, j); const [last, tail] = split(run[run.length - 1]);
    const inner = [...run.slice(0, -1), last].join(' ');
    out.push(`<span class="xr__bar"><span class="xr__w">${esc(inner)}</span><i class="xr__f"></i><i class="xr__n"></i></span>${esc(tail)}`);
    const mark = `[${t('sealed.redacted')}]`;
    if (sr[sr.length - 1] === mark) sr[sr.length - 1] += tail; else sr.push(mark + tail);
    i = j;
  }
  return raw(`<span class="xr" aria-hidden="true">${out.join(' ')}</span><span class="sr-only">${esc(sr.join(' '))}</span>`);
}

const calm = () => still() || document.documentElement.classList.contains('perf-lite');
const junk = (n) => Array.from({ length: n }, () => JUNK[(Math.random() * JUNK.length) | 0]).join('');
const STEP = 'steps(1, end)';

/** One glitch on one bar. `hard` (hover) jitters further and leaks more often. */
function burst(bar, hard) {
  const fill = bar.querySelector('.xr__f'); const noise = bar.querySelector('.xr__n');
  if (!fill || !noise) return;
  const len = Math.max(3, Math.round(bar.querySelector('.xr__w').textContent.length * 0.8));
  const d = hard ? 6 : 3; const dur = hard ? 340 : 240;
  const r = () => (Math.random() * 2 - 1) * d;
  fill.animate([
    { transform: 'translateX(0) scaleX(1)', easing: STEP },
    { transform: `translateX(${r()}px) scaleX(${1 + Math.random() * 0.06})`, offset: 0.2, easing: STEP },
    { transform: `translateX(${r()}px) scaleX(${1 - Math.random() * 0.05})`, offset: 0.45, easing: STEP },
    { transform: `translateX(${r() * 0.5}px) scaleX(1)`, offset: 0.7, easing: STEP },
    { transform: 'translateX(0) scaleX(1)' },
  ], { duration: dur });
  // Junk glyphs flicker over the bar; swap them a few times while it runs.
  noise.textContent = junk(len);
  const swaps = [dur * 0.3, dur * 0.6].map((ms) => setTimeout(() => { noise.textContent = junk(len); }, ms));
  noise.animate([
    { opacity: 0, transform: 'translateX(0)', easing: STEP },
    { opacity: 1, transform: `translateX(${r()}px)`, offset: 0.1, easing: STEP },
    { opacity: 0.2, offset: 0.35, easing: STEP },
    { opacity: 1, transform: `translateX(${r()}px)`, offset: 0.5, easing: STEP },
    { opacity: 0, offset: 0.85 },
    { opacity: 0 },
  ], { duration: dur });
  // Sometimes the bar drops for a beat and the real word shows through.
  if (Math.random() < (hard ? 0.45 : 0.2)) {
    fill.animate([{ opacity: 1, easing: STEP }, { opacity: 0, offset: 0.55, easing: STEP }, { opacity: 1, offset: 0.55 + 90 / dur }, { opacity: 1 }], { duration: dur });
  }
  return () => swaps.forEach(clearTimeout);
}

export function mountRedact(root) {
  const lines = [...root.querySelectorAll('.xr')];
  if (!lines.length) return () => {};
  const seen = new Set(); let timer = 0; let dead = false; const stops = [];
  const io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target))));
  lines.forEach((l) => io.observe(l));

  const shake = (line, hard) => {
    if (calm()) return;
    const bars = [...line.querySelectorAll('.xr__bar')];
    if (!bars.length) return;
    // A burst hits one or two bars; a hover hits most of the line.
    const pick = hard ? bars.filter(() => Math.random() < 0.75) : [bars[(Math.random() * bars.length) | 0]];
    if (!hard && bars.length > 2 && Math.random() < 0.4) pick.push(bars[(Math.random() * bars.length) | 0]);
    new Set(pick).forEach((b, i) => setTimeout(() => { if (!dead) { const s = burst(b, hard); if (s) stops.push(s); } }, i * 40));
    line.animate([
      { transform: 'translateX(0)', easing: STEP },
      { transform: `translateX(${hard ? 3 : 1.5}px) skewX(-4deg)`, offset: 0.3, easing: STEP },
      { transform: `translateX(${hard ? -2 : -1}px)`, offset: 0.55, easing: STEP },
      { transform: 'translateX(0)' },
    ], { duration: 180 });
  };

  const tick = () => {
    if (dead) return;
    const live = [...seen];
    if (live.length && !document.hidden) shake(live[(Math.random() * live.length) | 0], false);
    stops.splice(0, Math.max(0, stops.length - 12));
    timer = setTimeout(tick, 1600 + Math.random() * 1600);
  };
  timer = setTimeout(tick, 1200);

  const hovers = lines.map((l) => {
    const host = l.parentElement; let last = 0;
    const fn = () => { const now = performance.now(); if (now - last > 420) { last = now; shake(l, true); } };
    host.addEventListener('pointerenter', fn);
    host.addEventListener('pointermove', fn);
    return () => { host.removeEventListener('pointerenter', fn); host.removeEventListener('pointermove', fn); };
  });

  return () => { dead = true; clearTimeout(timer); io.disconnect(); hovers.forEach((h) => h()); stops.forEach((s) => s()); };
}
