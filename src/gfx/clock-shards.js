/**
 * Where the TSA clock broke. One crack point near the centre, four jagged cracks running out
 * from it: four shards. The WebGL hologram (three/clock-model.js) and the SVG print
 * (gfx/clock-print.js) both cut along these lines, so the loading print and the projection match.
 * Dial units: 500 to the outer edge, y down (SVG space). The shader repeats jag() exactly.
 */
const TAU = Math.PI * 2;

export const CRACK = { x: -28, y: 22 };
/** Angle of each crack at the crack point, in radians (0 = right, y down). */
export const BOUNDS = [-1.32, 0.46, 2.12, 3.58];

/** How far crack i bends away from its angle, r units out from the crack point. */
// sideways wander of about ±26 units at any radius (an angle, so divided by r), none at the crack point
export const jag = (i, r) => (18 * Math.sin(r * 0.045 + i * 1.7) + 7 * Math.sin(r * 0.13 + i * 4.1)) / Math.max(r, 40) * Math.min(1, r / 70);

/** Per shard: its two cracks, how far it has drifted apart, and how it hangs. */
const DRIFT = [62, 48, 74, 56], SPIN = [-5, 6, -7, 4], TILT = [[11, -9], [-8, 13], [9, 10], [-12, -7]], LIFT = [60, -40, 90, -70];
export const SHARDS = BOUNDS.map((b0, i) => {
  const b1 = i < BOUNDS.length - 1 ? BOUNDS[i + 1] : BOUNDS[0] + TAU;
  const mid = (b0 + b1) / 2;
  const dir = [Math.cos(mid), Math.sin(mid)];
  return {
    i, b0, b1, dir,
    centre: [CRACK.x + dir[0] * 250, CRACK.y + dir[1] * 250],
    drift: [dir[0] * DRIFT[i], dir[1] * DRIFT[i]],
    spin: SPIN[i], tilt: TILT[i], lift: LIFT[i],
  };
});

/** The shard's outline as SVG points, out to radius R (past the dial edge, so the disc clips it). */
export function outline(s, R = 560, steps = 24) {
  const pts = [[CRACK.x, CRACK.y]];
  const along = (k, b, back) => {
    for (let j = 1; j <= steps; j++) {
      const r = (back ? steps + 1 - j : j) * R / steps;
      const a = b + jag(k, r);
      pts.push([CRACK.x + Math.cos(a) * r, CRACK.y + Math.sin(a) * r]);
    }
  };
  along(s.i, s.b0, false);
  for (let j = 1; j < 12; j++) { const a = s.b0 + jag(s.i, R) + (s.b1 + jag((s.i + 1) % 4, R) - s.b0 - jag(s.i, R)) * j / 12; pts.push([CRACK.x + Math.cos(a) * R, CRACK.y + Math.sin(a) * R]); }
  along((s.i + 1) % 4, s.b1, true);
  return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}
