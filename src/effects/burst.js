/**
 * Press feedback in the HUD language (STYLE-RULE): drawn in code, coloured by tokens.
 *   ring  — a target lock: four corner brackets and a crosshair snap onto the point.
 *   burst — a vector shard explosion (ref 12): gold and outlined shards fly out, a dashed
 *           orbit turns, corner brackets close in.
 * A small pool of SVGs is created once and reused; only transform and opacity animate.
 */
import { still, OUT } from './motion.js';
import { seed } from '../gfx/seed.js';

const NS = 'http://www.w3.org/2000/svg';
const SNAP = 'cubic-bezier(0.7, 0, 0.2, 1)';
const pools = { burst: [], ring: [] };
let turn = 0;

const corners = (d, l) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) =>
  `<path d="M${x * d} ${y * (d - l)}V${y * d}H${x * (d - l)}"/><rect x="${x * d - 2}" y="${y * d - 2}" width="4" height="4" class="fx-node"/>`).join('');

function shards() {
  const r = seed('tsa-burst'); let out = '';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + r() * 0.3;
    const r0 = 16 + r() * 8; const r1 = 64 + r() * 80; const w = 0.12 + r() * 0.14;
    const p = (rad, ang) => `${(Math.cos(ang) * rad).toFixed(1)} ${(Math.sin(ang) * rad).toFixed(1)}`;
    out += `<path class="${i % 3 === 0 ? 'fx-sh fx-sh--line' : i % 2 ? 'fx-sh fx-sh--gold' : 'fx-sh fx-sh--ink'}" d="M${p(r0, a - w)}L${p(r1, a)}L${p(r0, a + w)}Z"/>`;
  }
  return out;
}

const MARKUP = {
  ring: `<g class="fx-lock">${corners(22, 9)}</g><path class="fx-cross" d="M-7 0H7M0 -7V7"/>`,
  burst: `<g class="fx-shards">${shards()}</g><circle class="fx-orbit" r="64"/><circle class="fx-orbit fx-orbit--in" r="30"/><g class="fx-lock">${corners(46, 14)}</g><path class="fx-core" d="M0 -7L7 0 0 7-7 0Z"/>`,
};

export function initSprites() {
  for (const kind of ['burst', 'ring']) {
    for (let i = 0; i < 3; i++) {
      const s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', '-160 -160 320 320');
      s.setAttribute('class', `fx-spr fx-spr--${kind}`);
      s.setAttribute('aria-hidden', 'true');
      s.innerHTML = MARKUP[kind];
      document.body.append(s);
      pools[kind].push(s);
    }
  }
}

const done = (anims) => Promise.all(anims.map((a) => a.finished.catch(() => {})));

function play(kind, x, y, scale, duration) {
  const s = pools[kind][turn++ % 3];
  if (!s || still()) return Promise.resolve();
  [s, ...s.querySelectorAll('g, circle')].forEach((n) => n.getAnimations().forEach((a) => a.cancel()));
  const at = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
  const anims = [s.animate([{ transform: at, opacity: 1 }, { transform: at, opacity: 1, offset: 0.7 }, { transform: at, opacity: 0 }], { duration, easing: 'linear' })];
  const lock = s.querySelector('.fx-lock');
  if (kind === 'ring') {
    anims.push(lock.animate([{ transform: 'scale(1.9) rotate(45deg)', opacity: 0 }, { transform: 'scale(1) rotate(0deg)', opacity: 1, offset: 0.45 }, { transform: 'scale(1.05)', opacity: 0 }], { duration, easing: SNAP }));
  } else {
    anims.push(s.querySelector('.fx-shards').animate([{ transform: 'scale(0.2) rotate(-12deg)', opacity: 1 }, { transform: 'scale(1) rotate(2deg)', opacity: 1, offset: 0.45 }, { transform: 'scale(1.15) rotate(6deg)', opacity: 0 }], { duration, easing: OUT }));
    anims.push(s.querySelector('.fx-orbit').animate([{ transform: 'scale(0.4) rotate(0deg)', opacity: 1 }, { transform: 'scale(1.2) rotate(120deg)', opacity: 0 }], { duration, easing: OUT }));
    anims.push(lock.animate([{ transform: 'scale(1.8)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.35 }, { transform: 'scale(1)', opacity: 0 }], { duration, easing: SNAP }));
  }
  return done(anims);
}

export function burst(x, y, { size = 'lg' } = {}) {
  const big = size === 'lg';
  return play('burst', x, y, big ? 1.6 : 0.8, big ? 1100 : 620);
}
export const ring = (x, y) => play('ring', x, y, 1, 420);

export function burstAt(target, opts) {
  if (!target) return Promise.resolve();
  const r = target.getBoundingClientRect();
  return burst(r.left + r.width / 2, r.top + r.height / 2, opts);
}
