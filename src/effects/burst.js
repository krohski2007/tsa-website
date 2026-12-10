/**
 * Prism sprites: pre-rendered light (public/assets/v8/burst + ring), reused from a small
 * pool. No DOM is created and no gradient, mask or blur is drawn while you interact.
 */
import { asset } from '../utils/asset.js';
import { still, OUT } from './motion.js';

const pools = { burst: [], ring: [] };
let turn = 0;

export function initSprites() {
  for (const kind of ['burst', 'ring']) {
    for (let i = 0; i < 3; i++) {
      const s = new Image();
      s.src = asset(`assets/v8/${kind}.webp`);
      s.alt = ''; s.className = 'sprite'; s.setAttribute('aria-hidden', 'true'); s.decoding = 'async';
      document.body.append(s);
      pools[kind].push(s);
    }
  }
}

function play(kind, x, y, scale, duration) {
  const s = pools[kind][turn++ % 3];
  if (!s || still()) return Promise.resolve();
  s.getAnimations().forEach((a) => a.cancel());
  const at = `translate3d(${x}px, ${y}px, 0)`;
  return s.animate([
    { transform: `${at} scale(${scale * 0.15}) rotate(-14deg)`, opacity: 0 },
    { transform: `${at} scale(${scale * 0.75}) rotate(-3deg)`, opacity: 1, offset: 0.2 },
    { transform: `${at} scale(${scale}) rotate(8deg)`, opacity: 0 },
  ], { duration, easing: OUT }).finished.catch(() => {});
}

export function burst(x, y, { size = 'lg' } = {}) {
  const big = size === 'lg';
  play('ring', x, y, big ? 2.4 : 0.6, big ? 1500 : 700);
  return play('burst', x, y, big ? 3.2 : 0.9, big ? 1500 : 700);
}
export const ring = (x, y) => play('ring', x, y, 0.42, 620);

export function burstAt(target, opts) {
  if (!target) return Promise.resolve();
  const r = target.getBoundingClientRect();
  return burst(r.left + r.width / 2, r.top + r.height / 2, opts);
}
