/**
 * TOPO MAP — the home hero's object: a 3D contour map of the Intermedia, drawn only in thin
 * lines (STYLE-RULE: line art, HUD). A floating island slab: steep edges stack many contour
 * lines into cliffs, the sealed headquarters sits on the central plateau and the Divisions on
 * the hills around it. Markers are pins with a ring on the ground; their tags are HTML,
 * projected each frame and moved with transform only.
 *
 * Colours come from the CSS tokens and follow the theme. With effects off, reduced motion or
 * perf-lite it renders one still frame; otherwise it turns very slowly and leans toward the
 * pointer. No WebGL: the canvas stays empty and the hero still reads (HUD and text are HTML).
 */
import * as THREE from 'three';
import { createLoop, pixelRatio, hasWebGL } from './scene-manager.js';
import { onTheme } from '../utils/theme.js';
import { prefsStore } from '../state/prefs.js';

const S = 5;      // half size of the map in world units
const H = 1.7;    // height scale
const N = 150;    // grid resolution for marching squares
const LEVELS = 30;

/* deterministic value noise */
function noise2(seed = 7) {
  const r = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const sm = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = r(xi, yi), b = r(xi + 1, yi), c = r(xi, yi + 1), d = r(xi + 1, yi + 1);
    const u = sm(xf), v = sm(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
const nz = noise2(11);
const fbm = (x, y) => nz(x, y) * 0.55 + nz(x * 2.1, y * 2.1) * 0.3 + nz(x * 4.3, y * 4.3) * 0.15;

/** Hills: [x, z, height, radius] in -1..1 map space. The first is the HQ plateau. */
export const SITES = [[0, 0.02, 0.5, 0.3], [-0.56, -0.46, 0.42, 0.24], [0.58, -0.44, 0.38, 0.22], [-0.52, 0.52, 0.34, 0.24], [0.54, 0.56, 0.4, 0.22]];

function height(x, z) {
  const edge = Math.pow(Math.pow(Math.abs(x), 4) + Math.pow(Math.abs(z), 4), 0.25) + (fbm(x * 2 + 5, z * 2 + 5) - 0.5) * 0.22;
  const t = Math.min(1, Math.max(0, (0.98 - edge) / 0.2));
  const mask = t * t * (3 - 2 * t);
  if (mask <= 0) return 0;
  let h = 0.22 + (fbm(x * 3, z * 3) - 0.5) * 0.12;
  for (const [hx, hz, hh, hr] of SITES) {
    const d2 = ((x - hx) ** 2 + (z - hz) ** 2) / (hr * hr);
    h += hh * Math.exp(-d2 * 1.4);
  }
  // a flat top on the HQ plateau, cut like a seal stone
  const c2 = (x ** 2 + (z - 0.02) ** 2) / 0.012;
  h = c2 < 1 ? Math.min(h, 0.66) : h;
  return mask * h;
}

/** Marching squares over the height field: one segment list for all levels. */
function contours() {
  const g = new Float32Array((N + 1) * (N + 1));
  let max = 0;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const v = height(i / N * 2 - 1, j / N * 2 - 1);
    g[j * (N + 1) + i] = v; if (v > max) max = v;
  }
  const pos = []; const lv = [];
  let firstLevelEnd = 0;
  for (let k = 0; k < LEVELS; k++) {
    if (k === 1) firstLevelEnd = pos.length;
    const L = 0.015 + (max - 0.02) * (k / (LEVELS - 1));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = g[j * (N + 1) + i], b = g[j * (N + 1) + i + 1], c = g[(j + 1) * (N + 1) + i + 1], d = g[(j + 1) * (N + 1) + i];
      const idx = (a > L) | ((b > L) << 1) | ((c > L) << 2) | ((d > L) << 3);
      if (idx === 0 || idx === 15) continue;
      const P = (e) => {
        // edges: 0 a-b (top), 1 b-c (right), 2 c-d (bottom), 3 d-a (left)
        const [p, q, x0, z0, x1, z1] = e === 0 ? [a, b, i, j, i + 1, j] : e === 1 ? [b, c, i + 1, j, i + 1, j + 1] : e === 2 ? [c, d, i + 1, j + 1, i, j + 1] : [d, a, i, j + 1, i, j];
        const t = (L - p) / (q - p);
        return [((x0 + (x1 - x0) * t) / N * 2 - 1) * S, L * H, ((z0 + (z1 - z0) * t) / N * 2 - 1) * S];
      };
      const segs = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[0, 2]], 10: [[0, 1], [2, 3]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[0, 3]] }[idx];
      for (const [e0, e1] of segs) { pos.push(...P(e0), ...P(e1)); lv.push(k / (LEVELS - 1), k / (LEVELS - 1)); }
    }
  }
  // the slab wall: the outermost contour repeated downward, so the edge reads as a cliff
  const rim = pos.slice(0, firstLevelEnd);
  for (let k = 1; k <= 7; k++) for (let n = 0; n < rim.length; n += 3) { pos.push(rim[n], rim[n + 1] - k * 0.16, rim[n + 2]); if (n % 6 === 0) lv.push(-k / 7 * 0.6, -k / 7 * 0.6); }
  return { pos: new Float32Array(pos), lv: new Float32Array(lv) };
}

const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

/**
 * @param {HTMLElement} el  the stage; gets a canvas
 * @param {{ tags: HTMLElement[] }} opts  one tag per SITES entry, positioned over its pin
 */
export function createTopoMap(el, { tags = [], still = () => false } = {}) {
  if (!hasWebGL()) return { dispose() {} };
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(pixelRatio(2));
  renderer.domElement.className = 'topo__canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  el.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, 10.8, 14.8);
  camera.lookAt(0, 0.1, 0);
  const map = new THREE.Group();
  scene.add(map);

  // contour lines, brighter with height
  const { pos, lv } = contours();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const col = new Float32Array(pos.length);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const lineMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95 });
  map.add(new THREE.LineSegments(geo, lineMat));

  // the ring around the map, and a gold arc on it
  const circle = (r, a0, a1, n = 160) => new THREE.BufferGeometry().setFromPoints(Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r); }));
  const ringMat = new THREE.LineDashedMaterial({ dashSize: 0.12, gapSize: 0.1, transparent: true, opacity: 0.6 });
  const ring = new THREE.Line(circle(S * 1.32, 0, Math.PI * 2, 240), ringMat); ring.computeLineDistances(); map.add(ring);
  const arcMat = new THREE.LineBasicMaterial();
  map.add(new THREE.Line(circle(S * 1.32, -0.5, 0.35, 60), arcMat));

  // pins: a vertical line from the ground and a small ring at its foot
  const pinMat = new THREE.LineBasicMaterial();
  const hqMat = new THREE.LineBasicMaterial();
  const anchors = SITES.map(([x, z], i) => {
    const y = height(x, z) * H; const wx = x * S, wz = z * S; const top = y + (i === 0 ? 1.5 : 1.1);
    const m = i === 0 ? hqMat : pinMat;
    map.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(wx, y, wz), new THREE.Vector3(wx, top, wz)]), m));
    const foot = new THREE.Line(circle(i === 0 ? 0.5 : 0.28, 0, Math.PI * 2, 48), m); foot.position.set(wx, y + 0.01, wz); map.add(foot);
    return new THREE.Vector3(wx, top, wz);
  });

  const paint = () => {
    const lo = new THREE.Color(css('--ink-3')), hi = new THREE.Color(css('--ink')), c = new THREE.Color();
    for (let i = 0; i < lv.length; i++) { if (lv[i] < 0) { c.copy(lo).multiplyScalar(1); } else c.copy(lo).lerp(hi, Math.pow(lv[i], 0.8)); col.set([c.r, c.g, c.b], i * 3); }
    geo.attributes.color.needsUpdate = true;
    ringMat.color.set(css('--tint')); arcMat.color.set(css('--accent')); pinMat.color.set(css('--tint')); hqMat.color.set(css('--accent'));
  };
  paint();

  let w = 0, h = 0; let tw = [];
  const v = new THREE.Vector3();
  const place = () => anchors.forEach((a, i) => {
    const tag = tags[i]; if (!tag) return;
    v.copy(a).applyMatrix4(map.matrixWorld).project(camera);
    const x = (v.x + 1) / 2 * w;
    tag.style.transform = `translate(${x.toFixed(1)}px, ${((1 - v.y) / 2 * h).toFixed(1)}px)`;
    // a label that would run off the right edge goes to the left of its pin (HQ always does)
    const left = i === 0 || x + (tw[i] || 0) + 12 > w; if (tag.classList.contains('is-left') !== left) tag.classList.toggle('is-left', left);
  });
  const draw = () => { renderer.render(scene, camera); place(); };
  const resize = () => {
    w = el.clientWidth; h = el.clientHeight; if (!w || !h) return;
    tags.forEach((t) => t.classList.remove('is-left')); tw = tags.map((t) => t.offsetWidth);
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // keep the whole island in frame on narrow stages
    camera.fov = w / h < 1.1 ? 36 : 28;
    camera.updateProjectionMatrix(); draw();
  };
  const ro = new ResizeObserver(resize); ro.observe(el);

  // motion: a very slow turn plus a lean toward the pointer
  let px = 0, py = 0, lx = 0, ly = 0, loop = null;
  const BASE = -0.42;
  map.rotation.y = BASE;
  const onMove = (e) => { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; };
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const start = () => {
    loop?.dispose(); loop = null;
    if (still() || document.documentElement.classList.contains('perf-lite')) { map.rotation.set(0, BASE, 0); map.updateMatrixWorld(); draw(); return; }
    loop = createLoop(el, (t, dt) => {
      lx += (px - lx) * Math.min(1, dt * 3); ly += (py - ly) * Math.min(1, dt * 3);
      map.rotation.y = BASE + Math.sin(t * 0.05) * 0.18 + lx * 0.22;
      map.rotation.x = ly * 0.08;
      map.updateMatrixWorld();
      draw();
    }, { fps: 45 });
  };
  if (fine) addEventListener('pointermove', onMove, { passive: true });
  start();
  const offTheme = onTheme(() => { paint(); draw(); });
  const offPrefs = prefsStore.subscribe(() => start());

  return {
    dispose() {
      loop?.dispose(); ro.disconnect(); offTheme(); offPrefs();
      removeEventListener('pointermove', onMove);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
      renderer.dispose(); renderer.forceContextLoss?.(); renderer.domElement.remove();
    },
  };
}
