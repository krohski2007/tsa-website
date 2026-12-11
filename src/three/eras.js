/**
 * ERAS — the scenes seen through the floating panes around Subject 00: other times, cut out of
 * reality. A castle, a clock tower, a dead forest, temple ruins, a far-future city.
 * The real pictures are FLUX renders (public/assets/v8/eras/, sources in art-source/generated/);
 * the procedural drawings below stand in while they load, or if they fail. In greys either way
 * (blocky cartoon voxel scenes; the hero shader leans them toward the page tone). Seeded.
 */
import { asset } from '../utils/asset.js';

/** URL of an era's picture. */
export const eraUrl = (name) => asset(`assets/v8/eras/${name}.webp`);
const S = 512;

function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
const grey = (v, a = 1) => `rgba(${v},${v},${Math.min(255, v + 8)},${a})`;

function sky(x, r, { top = 18, low = 120, moon = [0.72, 0.26, 34] } = {}) {
  const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, grey(top)); g.addColorStop(0.62, grey(low)); g.addColorStop(1, grey(low - 30));
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  if (moon) {
    const [mx, my, mr] = moon; const h = x.createRadialGradient(mx * S, my * S, 0, mx * S, my * S, mr * 4);
    h.addColorStop(0, grey(230, 0.55)); h.addColorStop(1, grey(230, 0)); x.fillStyle = h; x.fillRect(0, 0, S, S);
    x.fillStyle = grey(235); x.beginPath(); x.arc(mx * S, my * S, mr, 0, Math.PI * 2); x.fill();
  }
  for (let i = 0; i < 90; i++) { x.fillStyle = grey(220, r() * 0.7); x.fillRect(r() * S, r() * S * 0.5, 1.4, 1.4); }
}
function ridge(x, r, y, amp, v, step = 18) {
  x.fillStyle = grey(v); x.beginPath(); x.moveTo(0, S);
  for (let px = 0; px <= S + step; px += step) x.lineTo(px, y - Math.abs(Math.sin(px * 0.011 + r() * 0.6)) * amp - r() * amp * 0.35);
  x.lineTo(S, S); x.fill();
}
function fog(x, y, h, a = 0.5) {
  const g = x.createLinearGradient(0, y - h, 0, y + h); g.addColorStop(0, grey(200, 0)); g.addColorStop(0.5, grey(200, a)); g.addColorStop(1, grey(200, 0));
  x.fillStyle = g; x.fillRect(0, y - h, S, h * 2);
}
function tower(x, cx, base, w, h, roof, v) {
  x.fillStyle = grey(v); x.fillRect(cx - w / 2, base - h, w, h);
  x.beginPath(); x.moveTo(cx - w / 2 - 3, base - h); x.lineTo(cx, base - h - roof); x.lineTo(cx + w / 2 + 3, base - h); x.fill();
}
function windows(x, r, x0, y0, w, h, n, a = 0.8) { for (let i = 0; i < n; i++) { x.fillStyle = grey(240, r() * a); x.fillRect(x0 + r() * w, y0 + r() * h, 2, 3); } }

const SCENES = {
  castle(x, r) {
    sky(x, r, { moon: [0.24, 0.24, 26] });
    ridge(x, r, 330, 90, 62); fog(x, 330, 40, 0.35);
    ridge(x, r, 400, 50, 34);
    const b = 372; x.fillStyle = grey(16);
    x.beginPath(); x.moveTo(150, S); x.lineTo(190, b); x.lineTo(350, b); x.lineTo(390, S); x.fill();
    x.fillRect(205, b - 95, 130, 95);
    for (let i = 0; i < 9; i++) x.fillRect(205 + i * 15, b - 104, 8, 10);
    tower(x, 205, b, 30, 150, 60, 16); tower(x, 335, b, 30, 135, 54, 16); tower(x, 270, b - 95, 38, 110, 80, 16); tower(x, 240, b - 60, 18, 90, 40, 16);
    windows(x, r, 200, b - 200, 140, 180, 14);
    fog(x, 430, 50, 0.45);
  },
  clocktower(x, r) {
    sky(x, r, { moon: false, top: 26, low: 135 });
    for (let i = 0; i < 7; i++) tower(x, 30 + i * 80 + r() * 20, S, 50 + r() * 30, 80 + r() * 70, 30, 52);
    fog(x, 420, 40, 0.4);
    const cx = 256; x.fillStyle = grey(14); x.fillRect(cx - 52, 150, 104, S);
    x.beginPath(); x.moveTo(cx - 60, 150); x.lineTo(cx, 30); x.lineTo(cx + 60, 150); x.fill();
    x.fillRect(cx - 4, 8, 8, 30);
    const cy = 215; x.fillStyle = grey(190); x.beginPath(); x.arc(cx, cy, 38, 0, Math.PI * 2); x.fill();
    x.strokeStyle = grey(20); x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, 33, 0, Math.PI * 2); x.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26); x.lineTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32); x.stroke(); }
    x.lineWidth = 3; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + 14, cy - 18); x.moveTo(cx, cy); x.lineTo(cx - 4, cy + 26); x.stroke();
    windows(x, r, cx - 40, 270, 80, 200, 10, 0.6);
    fog(x, 480, 50, 0.5);
  },
  forest(x, r) {
    sky(x, r, { moon: [0.7, 0.3, 30], top: 22, low: 110 });
    for (let i = 0; i < 26; i++) { const bx = r() * S, h = 80 + r() * 90; x.fillStyle = grey(70 + r() * 20); x.fillRect(bx, 420 - h, 3 + r() * 3, h); }
    fog(x, 380, 60, 0.45); ridge(x, r, 440, 20, 20, 24);
    const branch = (bx, by, len, ang, wdt, d) => {
      const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
      x.strokeStyle = grey(12); x.lineWidth = wdt; x.lineCap = 'round'; x.beginPath(); x.moveTo(bx, by); x.lineTo(ex, ey); x.stroke();
      if (d > 0) { const n = 2 + (r() > 0.6 ? 1 : 0); for (let i = 0; i < n; i++) branch(ex, ey, len * (0.62 + r() * 0.2), ang + (r() - 0.5) * 1.3, wdt * 0.66, d - 1); }
    };
    branch(250, 450, 95, -Math.PI / 2 + 0.05, 18, 7);
    fog(x, 470, 40, 0.5);
  },
  ruins(x, r) {
    sky(x, r, { moon: [0.5, 0.5, 46], top: 34, low: 160 });
    ridge(x, r, 380, 30, 96, 30); fog(x, 380, 30, 0.35);
    x.fillStyle = grey(22); x.beginPath(); x.moveTo(0, S); x.quadraticCurveTo(160, 380, 300, 420); x.quadraticCurveTo(420, 450, S, 400); x.lineTo(S, S); x.fill();
    const H = [210, 230, 150, 230, 90];
    H.forEach((h, i) => { const cx = 120 + i * 62; x.fillStyle = grey(18); x.fillRect(cx - 13, 430 - h, 26, h); x.fillRect(cx - 18, 430 - h - 10, 36, 10);
      for (let k = 0; k < 3; k++) { x.fillStyle = grey(40, 0.6); x.fillRect(cx - 9 + k * 8, 430 - h + 6, 2, h - 12); } });
    x.fillStyle = grey(18); x.fillRect(95, 430 - 250, 165, 16);
    x.save(); x.translate(380, 440); x.rotate(0.3); x.fillRect(-40, -12, 80, 24); x.restore();
    fog(x, 470, 40, 0.4);
  },
  future(x, r) {
    sky(x, r, { moon: [0.8, 0.2, 18], top: 16, low: 100 });
    for (let layer = 0; layer < 3; layer++) {
      const v = [70, 42, 16][layer]; const base = [380, 430, S][layer];
      for (let px = -10; px < S; px += 18 + r() * 26) {
        const w = 12 + r() * 26, h = (80 + r() * 220) * (1 - layer * 0.15);
        x.fillStyle = grey(v); x.fillRect(px, base - h, w, h);
        if (r() > 0.6) x.fillRect(px + w / 2 - 1, base - h - 40, 2, 40);
        if (layer === 2) windows(x, r, px, base - h, w, h, 8, 0.9);
      }
      fog(x, base - 60, 50, 0.3);
    }
  },
};
export const ERA_NAMES = Object.keys(SCENES);

/** A canvas with one era drawn on it, ready for a CanvasTexture. */
export function drawEra(name, seed = 1) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'); SCENES[name](x, rng(seed * 9301 + 49297));
  // film grain
  const r = rng(seed + 7); for (let i = 0; i < 2600; i++) { x.fillStyle = grey(r() > 0.5 ? 255 : 0, 0.05); x.fillRect(r() * S, r() * S, 1, 1); }
  return c;
}
