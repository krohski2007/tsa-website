/**
 * Heading stamp: TSA's horizontal block wipe, winterised. One ink bar per line sweeps across the
 * heading from the left, a beat apart like dossier lines being typed; the words appear under
 * them, then the bars run off to the right and shake a little frost loose: a few flakes drift
 * down off their trail and melt.
 * Transform and opacity only (bars are scaleX/translateX, the words and flakes fade).
 * Effects off or reduced motion: nothing runs and the heading simply shows. perf-lite: no flakes.
 */
import { effectsOn } from '../state/prefs.js';

const GROW = 250, RETREAT = 330, STAGGER = 70;
const SNAP = 'cubic-bezier(0.7, 0, 0.2, 1)';
const lite = () => document.documentElement.classList.contains('perf-lite');

/** The heading's words as one element: its own child when it has a single one, else a wrapper. */
function words(el) {
  const kids = [...el.childNodes].filter((n) => !(n.nodeType === 1 && /hstamp__/.test(n.className)) && !(n.nodeType === 3 && !n.textContent.trim()));
  if (kids.length === 1 && kids[0].nodeType === 1) return kids[0];
  const w = document.createElement('span');
  w.className = 'hstamp__txt';
  kids.forEach((n) => w.append(n));
  el.prepend(w);
  return w;
}

/** One box per rendered line of the words, relative to the heading. */
function lines(el, txt) {
  const range = document.createRange();
  range.selectNodeContents(txt);
  const box = el.getBoundingClientRect(), out = [];
  [...range.getClientRects()].forEach((r) => {
    if (r.width < 2 || r.height < 2) return;
    const same = out.find((l) => Math.abs(l.top - (r.top - box.top)) < r.height * 0.5);
    if (same) { const right = Math.max(same.left + same.width, r.right - box.left); same.left = Math.min(same.left, r.left - box.left); same.width = right - same.left; same.height = Math.max(same.height, r.height); }
    else out.push({ left: r.left - box.left, top: r.top - box.top, width: r.width, height: r.height });
  });
  return out.sort((a, b) => a.top - b.top);
}

/**
 * @param {Element|null} el  the heading
 * @param {{ duration?: number, delay?: number }} [o]  duration scales the whole stamp (640 = normal)
 */
export function stamp(el, { duration = 640, delay = 0 } = {}) {
  if (!el || !effectsOn() || !el.isConnected) return;
  el.querySelectorAll(':scope > .hstamp__bar').forEach((b) => b.remove());
  const txt = words(el);
  el.classList.add('is-stamped');
  const rows = lines(el, txt);
  if (!rows.length) return;
  const k = duration / 640, g = GROW * k, r = RETREAT * k, s = STAGGER * k;
  const show = (rows.length - 1) * s + g;          // every line is covered: the words switch on
  const total = show + (rows.length - 1) * s + r;
  rows.forEach((row, i) => {
    const bar = document.createElement('i');
    bar.className = 'hstamp__bar';
    bar.setAttribute('aria-hidden', 'true');
    Object.assign(bar.style, { left: `${row.left - 4}px`, top: `${row.top + row.height * 0.06}px`, width: `${row.width + 8}px`, height: `${row.height * 0.9}px` });
    el.appendChild(bar);
    const a = i * s, b = a + g, c = show + i * s, d = c + r;
    // grow from the left; hold; leave to the right (translateX(100%) scaleX(0) keeps the right edge put)
    bar.animate([
      { transform: 'translateX(0%) scaleX(0)', offset: 0 },
      { transform: 'translateX(0%) scaleX(0)', offset: a / total, easing: SNAP },
      { transform: 'translateX(0%) scaleX(1)', offset: b / total },
      { transform: 'translateX(0%) scaleX(1)', offset: c / total, easing: SNAP },
      { transform: 'translateX(100%) scaleX(0)', offset: d / total },
      { transform: 'translateX(100%) scaleX(0)', offset: 1 },
    ], { duration: total, delay, fill: 'backwards' }).finished.then(() => bar.remove(), () => bar.remove());
    if (!lite()) frost(el, row, delay + c + r * 0.25, r);
  });
  txt.animate([{ opacity: 0 }, { opacity: 0, offset: show / total }, { opacity: 1, offset: Math.min(1, (show + 20) / total) }, { opacity: 1 }], { duration: total, delay, fill: 'backwards' });
}

/** A few flakes shaken off one bar's trail as it leaves. */
function frost(el, row, at, sweep) {
  const n = Math.max(3, Math.min(8, Math.round(row.width / 90)));
  for (let i = 0; i < n; i++) {
    const f = document.createElement('i');
    f.className = 'hstamp__flake';
    f.setAttribute('aria-hidden', 'true');
    const k = (i + Math.random() * 0.8) / n; // along the line, in the order the trail passes
    const sz = 3 + Math.random() * 4;
    Object.assign(f.style, { left: `${row.left + k * row.width}px`, top: `${row.top + row.height * (0.3 + Math.random() * 0.6)}px`, width: `${sz}px`, height: `${sz}px` });
    el.appendChild(f);
    const dx = 8 + Math.random() * 30, dy = 22 + Math.random() * 40, spin = Math.random() * 180 - 90;
    f.animate([
      { opacity: 0, transform: 'translate(0, 0) rotate(0deg) scale(.6)' },
      { opacity: 1, transform: `translate(${dx * 0.25}px, ${dy * 0.15}px) rotate(${spin * 0.3}deg) scale(1)`, offset: 0.18 },
      { opacity: 0, transform: `translate(${dx}px, ${dy}px) rotate(${spin}deg) scale(.4)` },
    ], { duration: 1000 + Math.random() * 700, delay: at + sweep * k * 0.7, easing: 'cubic-bezier(0.3, 0.6, 0.4, 1)', fill: 'backwards' })
      .finished.then(() => f.remove(), () => f.remove());
  }
}
