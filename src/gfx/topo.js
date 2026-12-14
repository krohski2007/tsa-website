import { seed } from './seed.js';

/**
 * Topographic contour map, drawn in code: seeded noise height field → marching squares →
 * chained, smoothed SVG paths. The same key always draws the same terrain.
 * Returns path data split into minor and major (index) lines, plus a few summit points
 * for spot-height labels. Results are cached per key and size.
 */
const cache = new Map();

function field(key, cols, rows, scale, octaves) {
  const r = seed(key);
  // value noise lattice
  const N = 64;
  const lat = Float32Array.from({ length: N * N }, () => r());
  const ox = r() * 50, oy = r() * 50;
  const smooth = (t) => t * t * (3 - 2 * t);
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = smooth(x - xi), fy = smooth(y - yi);
    const at = (i, j) => lat[(((j % N) + N) % N) * N + (((i % N) + N) % N)];
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const fbm = (x, y) => {
    let v = 0, amp = 0.55, f = 1;
    for (let o = 0; o < octaves; o++) { v += amp * noise(x * f + o * 17.3, y * f - o * 9.1); amp *= 0.5; f *= 2.03; }
    return v;
  };
  const h = new Float32Array((cols + 1) * (rows + 1));
  let lo = Infinity, hi = -Infinity;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const x = ox + (i / cols) * scale * (cols / rows), y = oy + (j / rows) * scale;
      // domain warp: pulls the rings into ridges and valleys instead of round blobs
      const wx = fbm(x + 3.1, y - 1.7) * 1.6, wy = fbm(x - 6.4, y + 2.2) * 1.6;
      const v = fbm(x + wx, y + wy);
      h[j * (cols + 1) + i] = v;
      if (v < lo) lo = v; if (v > hi) hi = v;
    }
  }
  for (let k = 0; k < h.length; k++) h[k] = (h[k] - lo) / (hi - lo || 1);
  return h;
}

/** Marching squares for one level; returns chained polylines in grid units. */
function isolines(h, cols, rows, level) {
  const W = cols + 1;
  const val = (i, j) => h[j * W + i];
  // edge ids: horizontal edge (i,j)-(i+1,j) → 2*(j*W+i); vertical edge (i,j)-(i,j+1) → 2*(j*W+i)+1
  const point = (id) => {
    const base = id >> 1, i = base % W, j = (base - i) / W;
    if (id & 1) { const a = val(i, j), b = val(i, j + 1); return [i, j + (level - a) / (b - a)]; }
    const a = val(i, j), b = val(i + 1, j); return [i + (level - a) / (b - a), j];
  };
  const links = new Map();
  const link = (a, b) => {
    (links.get(a) || links.set(a, []).get(a)).push(b);
    (links.get(b) || links.set(b, []).get(b)).push(a);
  };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const tl = val(i, j), tr = val(i + 1, j), br = val(i + 1, j + 1), bl = val(i, j + 1);
      const c = (tl > level) << 3 | (tr > level) << 2 | (br > level) << 1 | (bl > level);
      if (c === 0 || c === 15) continue;
      const T = 2 * (j * W + i), B = 2 * ((j + 1) * W + i), L = 2 * (j * W + i) + 1, R = 2 * (j * W + i + 1) + 1;
      switch (c) {
        case 1: case 14: link(L, B); break;
        case 2: case 13: link(B, R); break;
        case 3: case 12: link(L, R); break;
        case 4: case 11: link(T, R); break;
        case 6: case 9: link(T, B); break;
        case 7: case 8: link(L, T); break;
        case 5: link(L, T); link(B, R); break; // saddles: pick one pairing, consistently
        case 10: link(T, R); link(L, B); break;
        default: break;
      }
    }
  }
  const lines = [];
  const seen = new Set();
  const walk = (start) => {
    const ids = [start]; seen.add(start);
    let prev = -1, cur = start;
    for (;;) {
      const next = (links.get(cur) || []).find((n) => n !== prev && !seen.has(n));
      if (next === undefined) {
        if ((links.get(cur) || []).includes(start) && ids.length > 2) ids.push(start); // closed ring
        break;
      }
      ids.push(next); seen.add(next); prev = cur; cur = next;
    }
    return ids;
  };
  // open lines start at an end (one neighbour), then the closed rings that remain
  for (const [id, n] of links) if (n.length === 1 && !seen.has(id)) lines.push(walk(id));
  for (const id of links.keys()) if (!seen.has(id)) lines.push(walk(id));
  return lines.map((ids) => ids.map(point));
}

/** Smooth a polyline with quadratic curves through the midpoints; drops points closer than `min`. */
function toPath(pts, sx, sy, min, dp) {
  const p = [];
  for (const [x, y] of pts) {
    const X = x * sx, Y = y * sy;
    const last = p[p.length - 1];
    if (!last || Math.abs(X - last[0]) + Math.abs(Y - last[1]) >= min) p.push([X, Y]);
  }
  if (p.length < 6) return ''; // specks read as noise, not terrain
  const k10 = 10 ** dp;
  const f = (n) => Math.round(n * k10) / k10;
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let k = 1; k < p.length - 1; k++) {
    const mx = (p[k][0] + p[k + 1][0]) / 2, my = (p[k][1] + p[k + 1][1]) / 2;
    d += `Q${f(p[k][0])} ${f(p[k][1])} ${f(mx)} ${f(my)}`;
  }
  const z = p[p.length - 1];
  return `${d}L${f(z[0])} ${f(z[1])}`;
}

/**
 * @param key   seed
 * @param w,h   viewBox size
 * @param cell  grid cell in viewBox units (smaller = finer, slower)
 * @param levels number of contour levels; every `every`-th is a major (index) line
 * @param scale  terrain zoom (higher = more hills)
 */
export function topo(key = 'tsa', { w = 1600, h = 1000, cell = 16, levels = 18, every = 5, scale = 3, octaves = 3, dp = 0 } = {}) {
  const id = `${key}|${w}|${h}|${cell}|${levels}|${every}|${scale}|${octaves}|${dp}`;
  if (cache.has(id)) return cache.get(id);
  const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
  const hf = field(key, cols, rows, scale, octaves);
  const sx = w / cols, sy = h / rows;
  let minor = '', major = '';
  for (let l = 1; l < levels; l++) {
    const level = l / levels;
    const d = isolines(hf, cols, rows, level).map((pts) => toPath(pts, sx, sy, cell * 0.6, dp)).join('');
    if (l % every === 0) major += d; else minor += d;
  }
  // summits: the highest grid points, kept apart from each other
  const W = cols + 1;
  const tops = [];
  const order = [...hf.keys()].sort((a, b) => hf[b] - hf[a]);
  for (const k of order) {
    const i = k % W, j = (k - i) / W;
    if (i < 3 || j < 3 || i > cols - 3 || j > rows - 3) continue;
    if (tops.some((t) => Math.hypot(t.i - i, t.j - j) < Math.min(cols, rows) * 0.35)) continue;
    tops.push({ i, j, x: Math.round(i * sx), y: Math.round(j * sy), v: hf[k] });
    if (tops.length === 4) break;
  }
  const out = { w, h, minor, major, tops };
  cache.set(id, out);
  return out;
}

/** The map as an inline SVG string; stroke colours come from CSS (.topo-svg). */
export function topoSvg(key, opts = {}, { cls = '', labels = false } = {}) {
  const m = topo(key, opts);
  const marks = labels ? m.tops.map((t) => `<g class="topo-svg__peak" transform="translate(${t.x} ${t.y})"><path d="M-5 0h10M0-5v10"/><text x="9" y="-7">▲ ${(400 + t.v * 900).toFixed(1)}</text></g>`).join('') : '';
  return `<svg class="topo-svg ${cls}" viewBox="0 0 ${m.w} ${m.h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><path class="topo-svg__minor" d="${m.minor}"/><path class="topo-svg__major" d="${m.major}"/>${marks}</svg>`;
}

/** The map as a CSS url() with its colours baked in (for backgrounds on the always-dark panels). */
export function topoUrl(key, opts, { minor, major, width = 1 }) {
  const m = topo(key, opts);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${m.w} ${m.h}" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke-width="${width}"><path vector-effect="non-scaling-stroke" stroke="${minor}" d="${m.minor}"/><path vector-effect="non-scaling-stroke" stroke="${major}" d="${m.major}"/></g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
