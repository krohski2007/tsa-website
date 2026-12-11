/**
 * Press feedback in the HUD language (STYLE-RULE), kept quiet on purpose.
 *   ring  — four small corner brackets close in on the point and fade.
 *   burst — the same brackets, plus one thin gold square that widens and fades.
 * A small pool of SVGs is created once and reused; only transform and opacity animate.
 */
import { still, OUT } from './motion.js';

const NS = 'http://www.w3.org/2000/svg';
const SNAP = 'cubic-bezier(0.2, 0, 0, 1)';
const pools = { burst: [], ring: [] };
let turn = 0;

const corners = (d, l) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => `<path d="M${x * d} ${y * (d - l)}V${y * d}H${x * (d - l)}"/>`).join('');

const MARKUP = {
  ring: `<g class="fx-lock">${corners(14, 5)}</g>`,
  burst: `<rect class="fx-sq" x="-18" y="-18" width="36" height="36"/><g class="fx-lock">${corners(22, 7)}</g>`,
};

export function initSprites() {
  for (const kind of ['burst', 'ring']) {
    for (let i = 0; i < 3; i++) {
      const s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', '-80 -80 160 160');
      s.setAttribute('class', `fx-spr fx-spr--${kind}`);
      s.setAttribute('aria-hidden', 'true');
      s.innerHTML = MARKUP[kind];
      document.body.append(s);
      pools[kind].push(s);
    }
  }
}

function play(kind, x, y, scale, duration) {
  const s = pools[kind][turn++ % 3];
  if (!s || still()) return Promise.resolve();
  [s, ...s.children].forEach((n) => n.getAnimations().forEach((a) => a.cancel()));
  s.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
  const anims = [s.querySelector('.fx-lock').animate([{ transform: 'scale(1.6)', opacity: 0, easing: SNAP }, { transform: 'scale(1)', opacity: 1, offset: 0.35, easing: 'ease-in' }, { transform: 'scale(1)', opacity: 1, offset: 0.6, easing: 'ease-in' }, { transform: 'scale(1)', opacity: 0 }], { duration })];
  const sq = s.querySelector('.fx-sq');
  if (sq) anims.push(sq.animate([{ transform: 'scale(0.5)', opacity: 1, easing: OUT }, { transform: 'scale(1.3)', opacity: 1, offset: 0.45, easing: 'ease-in' }, { transform: 'scale(1.6)', opacity: 0 }], { duration }));
  return Promise.all(anims.map((a) => a.finished.catch(() => {})));
}

export function burst(x, y, { size = 'lg' } = {}) {
  return size === 'lg' ? play('burst', x, y, 1.6, 700) : play('burst', x, y, 1, 460);
}
export const ring = (x, y) => play('ring', x, y, 1, 340);

export function burstAt(target, opts) {
  if (!target) return Promise.resolve();
  const r = target.getBoundingClientRect();
  return burst(r.left + r.width / 2, r.top + r.height / 2, opts);
}
