/**
 * TOPO MAP — the home hero's object: the Intermedia, fractured.
 *
 * Reality is split into floating shards, one dimension each. The sealed headquarters holds the
 * central shard; every Division lives on its own shard, at its own height and tilt, with its own
 * colour and its own kind of ground (ridged peaks, dunes, terraces, a crater with a spire). Each
 * shard is a terrain patch cut to a jagged polygon, with cliff walls whose strata continue the
 * contour lines. Rift links run from HQ to each shard with light flowing along them; a sealed
 * Division's shard is dimmed, its contours broken, its link severed. Below, an empty grid: the
 * void between dimensions. A radar pulse leaves HQ every few seconds.
 *
 * One GLSL shader draws tops and walls: shaded rock, per-pixel contour lines (fwidth
 * anti-aliased, glow in the dark theme), a bright rim along each cut edge. Day theme: ink on
 * paper. Colours from the CSS tokens and the Division accents. Effects off, reduced motion or
 * perf-lite: one still frame. No WebGL: the canvas stays empty and the hero still reads.
 */
import * as THREE from 'three';
import { createLoop, pixelRatio, hasWebGL } from './scene-manager.js';
import { onTheme, isDay } from '../utils/theme.js';
import { prefsStore } from '../state/prefs.js';

/* ---------- noise ---------- */
function noise2(seed) {
  const r = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const sm = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = r(xi, yi), b = r(xi + 1, yi), c = r(xi, yi + 1), d = r(xi + 1, yi + 1);
    const u = sm(xf), v = sm(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
const nz = noise2(23);
const fbm = (x, y) => nz(x, y) * 0.55 + nz(x * 2.1 + 9, y * 2.1) * 0.3 + nz(x * 4.3, y * 4.3 + 4) * 0.15;
function ridged(x, y) {
  let s = 0, amp = 0.55, f = 1, w = 1;
  for (let o = 0; o < 5; o++) { let n = 1 - Math.abs(nz(x * f, y * f) * 2 - 1); n *= n * w; w = Math.min(1, n * 1.6); s += n * amp; amp *= 0.5; f *= 2.03; }
  return s;
}

/** Each dimension's ground, in shard-local coordinates. */
const GROUND = {
  hq(x, z) { const r = Math.hypot(x, z); const h = 0.3 + ridged(x * 0.5 + 3, z * 0.5) * 0.35 + 1.0 * Math.exp(-(r * r) / 1.4); return r < 0.75 ? Math.min(h, 1.22) : h; },
  ridge(x, z) { return 0.15 + ridged(x * 0.42 + 11, z * 0.42 + 2) * 1.75; },
  dune(x, z) { return 0.45 + 0.24 * Math.sin(x * 2.3 + Math.sin(z * 1.2) * 1.6) + fbm(x * 0.7, z * 0.7) * 0.4; },
  terrace(x, z) { const v = (fbm(x * 0.38 + 5, z * 0.38) * 1.6 + Math.exp(-(x * x + z * z) / 2.4) * 0.7) * 7; const f = v - Math.floor(v); return (Math.floor(v) + f ** 6) / 7; },
  crater(x, z) { const r = Math.hypot(x, z); return 0.22 + fbm(x, z) * 0.22 + Math.exp(-((r - 1.25) ** 2) / 0.12) * 0.85 + Math.exp(-(r * r) / 0.05) * 1.5; },
};

/** HQ first, then the four Divisions: centre, float height, size, tilt, ground. */
const SHARDS = [
  { c: [0, 0], y: 0, R: 2.9, tilt: [0, 0], g: 'hq' },
  { c: [-6.8, -1.6], y: 0.8, R: 2.3, tilt: [0.06, -0.05], g: 'ridge' },
  { c: [6.8, -1.2], y: 0.2, R: 2.3, tilt: [-0.05, 0.07], g: 'dune' },
  { c: [-5.0, 4.6], y: -1.2, R: 2.1, tilt: [0.07, 0.04], g: 'terrace' },
  { c: [5.0, 4.9], y: -0.9, R: 2.1, tilt: [-0.04, -0.06], g: 'crater' },
];
const POLY_N = 9;
function polygon(R, seed) {
  const rnd = noise2(seed);
  return Array.from({ length: POLY_N }, (_, i) => {
    const a = (i + (rnd(i, 1) - 0.5) * 0.55) / POLY_N * Math.PI * 2;
    const r = R * (0.74 + rnd(i, 7) * 0.36);
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
  });
}

/* ---------- shaders ---------- */
const SHARD_V = /* glsl */`
varying vec3 vPos; varying vec3 vW; varying vec3 vN; varying float vDepth; varying float vFade;
#ifdef WALL
attribute float aFade;
#endif
void main() {
  vPos = position; vN = normal;
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  vec4 mv = viewMatrix * w; vDepth = -mv.z;
#ifdef WALL
  vFade = aFade;
#else
  vFade = 1.0;
#endif
  gl_Position = projectionMatrix * mv;
}`;
const SHARD_F = /* glsl */`
uniform vec2 uPoly[${POLY_N}];
uniform vec3 uBase, uLine, uHot, uAccent, uBg;
uniform float uGlow, uPulse, uScan, uDim, uFogNear, uFogFar, uHQ;
varying vec3 vPos; varying vec3 vW; varying vec3 vN; varying float vDepth; varying float vFade;
float dist(float v) { float f = fract(v); return min(f, 1.0 - f) / max(fwidth(v), 1e-4); }
float aaLine(float v, float w) { return 1.0 - smoothstep(w - 0.5, w + 0.5, dist(v)); }
void main() {
  float rim = 0.0;
#ifndef WALL
  vec2 p = vPos.xz; bool inside = false; float edge = 1e3;
  for (int i = 0; i < ${POLY_N}; i++) {
    int j = i == 0 ? ${POLY_N - 1} : i - 1;
    vec2 a = uPoly[i], b = uPoly[j];
    if (((a.y > p.y) != (b.y > p.y)) && (p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x)) inside = !inside;
    vec2 pa = p - a, ba = b - a; float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    edge = min(edge, length(pa - ba * t));
  }
  if (!inside) discard;
  rim = 1.0 - smoothstep(0.0, 0.05, edge);
#endif
  // hologram: nothing is filled. Only light: contour lines, a faint dot lattice on the ground,
  // strata on the cliffs, the cut rim, a scan band rising through, the radar pulse from HQ.
  float h = vPos.y * 9.0;
  float minor = aaLine(h, 0.35), major = aaLine(h / 5.0, 0.9);
  // a sealed dimension: contours broken into dashes
  float dash = mix(1.0, step(0.42, fract((vPos.x - vPos.z) * 2.4)), uDim);
  float lit = (minor * 0.5 + major) * dash;
  float r = length(vW.xz);
  float ring = uPulse > 0.0 ? exp(-pow((r - uPulse) * 1.3, 2.0)) : 0.0;
  float scan = exp(-pow((vW.y - uScan) * 2.2, 2.0));
  float halo = exp(-dist(h) * 0.35) * uGlow * 0.32;
  float a = lit * (1.0 - 0.45 * uDim) + halo * (1.0 - 0.6 * uDim) + ring * (minor * 0.9 + 0.06) + scan * (minor * 0.7 + 0.04);
#ifdef WALL
  a *= 0.55 * vFade * vFade;
#else
  vec2 q = vPos.xz * 3.0; vec2 dq = abs(fract(q) - 0.5) / max(fwidth(q), vec2(1e-4));
  a += (1.0 - smoothstep(0.7, 1.5, length(dq))) * 0.28;
  a += rim * 0.95;
  // the site marker at the shard's heart: gold on HQ
  float d = length(vPos.xz);
  float sr = 1.0 - smoothstep(0.6, 1.8, abs(d - (uHQ > 0.5 ? 0.32 : 0.42)) / max(fwidth(d), 1e-4));
#endif
  vec3 col = mix(uLine, uHot, clamp(major * 0.4 + rim * 0.8 + ring * 0.7 + scan * 0.4, 0.0, 1.0));
#ifndef WALL
  col = mix(col, uHQ > 0.5 ? uAccent : uHot, sr); a += sr;
#endif
  a *= (1.0 - smoothstep(uFogNear, uFogFar, vDepth)) * (1.0 - 0.3 * uDim);
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
}`;
const LINK_V = /* glsl */`attribute float aT; varying float vT; void main() { vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const LINK_F = /* glsl */`
uniform vec3 uColor; uniform float uTime, uSealed, uStrength; varying float vT;
void main() {
  if (uSealed > 0.5 && vT > 0.44 && vT < 0.56) discard; // severed
  float flow = step(0.55, fract(vT * 28.0 - uTime * 0.7));
  float ends = smoothstep(0.0, 0.08, vT) * smoothstep(1.0, 0.92, vT);
  gl_FragColor = vec4(uColor, (0.25 + 0.75 * flow) * ends * uStrength * (1.0 - 0.5 * uSealed));
}`;
const BEAM_V = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const BEAM_F = /* glsl */`
uniform vec3 uColor; uniform float uStrength; varying vec2 vUv;
void main() {
  float x = 1.0 - abs(vUv.x - 0.5) * 2.0;
  float a = (pow(x, 6.0) * 0.9 + pow(x, 40.0) * 0.8) * smoothstep(1.0, 0.25, vUv.y) * smoothstep(0.0, 0.06, vUv.y);
  gl_FragColor = vec4(uColor, a * uStrength);
}`;
const MOTE_V = /* glsl */`
uniform float uTime, uSize; attribute float aSeed; varying float vA;
void main() {
  vec3 p = position; float t = fract(aSeed + uTime * (0.03 + aSeed * 0.04));
  p.y += t * 3.0; vA = sin(t * 3.14159);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (6.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const MOTE_F = /* glsl */`
uniform vec3 uColor; uniform float uStrength; varying float vA;
void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * vA * uStrength); }`;

const token = (n) => new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(n).trim());

/** Cliff walls: the outline, top at the ground, bottom ragged and fading out. */
function wallGeometry(poly, ground, seed) {
  const rnd = noise2(seed + 40); const pos = []; const fade = []; const idx = []; const STEP = 10;
  let k = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    for (let s = 0; s <= STEP; s++) {
      const t = s / STEP; const x = a.x + (b.x - a.x) * t, z = a.y + (b.y - a.y) * t;
      const top = ground(x, z); const bottom = -0.9 - rnd(i * 11 + s, 3) * 1.1;
      pos.push(x, top, z, x, bottom, z); fade.push(1, 0);
      if (s > 0) { const q = k - 2; idx.push(q, q + 1, k, q + 1, k + 1, k); }
      k += 2;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFade', new THREE.Float32BufferAttribute(fade, 1));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/**
 * @param {HTMLElement} el  the stage; gets a canvas
 * @param {{ tags: HTMLElement[], realms: {accent: string, sealed: boolean}[], still: () => boolean }} opts
 *   one tag per shard (HQ first); realms describe the four Divisions in order
 */
export function createTopoMap(el, { tags = [], realms = [], still = () => false } = {}) {
  if (!hasWebGL()) return { dispose() {} };
  const lite = document.documentElement.classList.contains('perf-lite');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatio(lite ? 1.25 : 2));
  renderer.domElement.className = 'topo__canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  el.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0, 18, 34);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 90);
  const map = new THREE.Group();
  scene.add(map);

  // the void between dimensions: an empty grid far below
  const grid = new THREE.GridHelper(70, 70);
  grid.position.y = -4.2; grid.material.transparent = true; grid.material.opacity = 0.16; grid.material.fog = true;
  map.add(grid);

  const pulse = { value: 0 }; const scanY = { value: -9 };
  const shards = SHARDS.map((s, i) => {
    const realm = i === 0 ? null : realms[i - 1] || {};
    const ground = GROUND[s.g];
    const poly = polygon(s.R, i * 13 + 3);
    const group = new THREE.Group();
    group.position.set(s.c[0], s.y, s.c[1]); group.rotation.set(s.tilt[0], 0, s.tilt[1]);
    map.add(group);
    const uniforms = {
      uPoly: { value: poly }, uBase: { value: new THREE.Color() }, uLine: { value: new THREE.Color() }, uHot: { value: new THREE.Color() },
      uAccent: { value: new THREE.Color() }, uBg: { value: new THREE.Color() }, uGlow: { value: 1 }, uPulse: pulse, uScan: scanY,
      uDim: { value: realm?.sealed ? 1 : 0 }, uFogNear: { value: 18 }, uFogFar: { value: 32 }, uHQ: { value: i === 0 ? 1 : 0 },
    };
    const SEG = lite ? 70 : 120; const size = s.R * 2.3;
    const top = new THREE.PlaneGeometry(size, size, SEG, SEG); top.rotateX(-Math.PI / 2);
    const tp = top.attributes.position;
    for (let v = 0; v < tp.count; v++) tp.setY(v, ground(tp.getX(v), tp.getZ(v)));
    top.computeVertexNormals();
    const topMat = new THREE.ShaderMaterial({ vertexShader: SHARD_V, fragmentShader: SHARD_F, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const wallMat = new THREE.ShaderMaterial({ vertexShader: SHARD_V, fragmentShader: SHARD_F, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, defines: { WALL: '' } });
    group.add(new THREE.Mesh(top, topMat), new THREE.Mesh(wallGeometry(poly, ground, i), wallMat));
    group.updateMatrix();
    const base = new THREE.Vector3(0, ground(0, 0), 0).applyMatrix4(group.matrix);
    return { s, realm, uniforms, group, base, mats: [topMat, wallMat] };
  });

  // rift links from HQ to each Division's shard, arcing over the void
  const links = shards.slice(1).map((sh) => {
    const a = shards[0].base.clone().add(new THREE.Vector3(0, 0.15, 0)), b = sh.base.clone().add(new THREE.Vector3(0, 0.15, 0));
    const mid = a.clone().lerp(b, 0.5); mid.y += 1.6;
    const pts = new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(80);
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    g.setAttribute('aT', new THREE.Float32BufferAttribute(pts.map((_, i) => i / 80), 1));
    const mat = new THREE.ShaderMaterial({ vertexShader: LINK_V, fragmentShader: LINK_F, transparent: true, depthWrite: false,
      uniforms: { uColor: { value: new THREE.Color() }, uTime: { value: 0 }, uSealed: { value: sh.realm?.sealed ? 1 : 0 }, uStrength: { value: 1 } } });
    map.add(new THREE.Line(g, mat));
    return { mat, sh };
  });

  // beams from each shard's heart; the tags ride their tops
  const beams = [];
  const anchors = shards.map((sh, i) => {
    const tall = i === 0 ? 2.6 : 1.7;
    const mat = new THREE.ShaderMaterial({ vertexShader: BEAM_V, fragmentShader: BEAM_F, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color() }, uStrength: { value: 1 } } });
    const plane = new THREE.PlaneGeometry(i === 0 ? 0.9 : 0.55, tall); plane.translate(0, tall / 2, 0);
    for (const rot of [0, Math.PI / 2]) { const m = new THREE.Mesh(plane, mat); m.position.copy(sh.base); m.rotation.y = rot; map.add(m); }
    beams.push({ mat, sh });
    return sh.base.clone().add(new THREE.Vector3(0, tall, 0));
  });

  // motes rising from every shard
  const COUNT = lite ? 120 : 400; const mp = new Float32Array(COUNT * 3); const ms = new Float32Array(COUNT);
  const rnd = noise2(5);
  for (let i = 0; i < COUNT; i++) {
    const sh = shards[i % shards.length]; const a = rnd(i * 1.7, 3) * Math.PI * 2, rr = Math.sqrt(rnd(i * 2.3, 9)) * sh.s.R * 0.8;
    mp.set([sh.base.x + Math.cos(a) * rr, sh.base.y - 0.2, sh.base.z + Math.sin(a) * rr], i * 3); ms[i] = rnd(i * 3.1, 1);
  }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('aSeed', new THREE.BufferAttribute(ms, 1));
  const moteMat = new THREE.ShaderMaterial({ vertexShader: MOTE_V, fragmentShader: MOTE_F, transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uSize: { value: 7 }, uColor: { value: new THREE.Color() }, uStrength: { value: 1 } } });
  map.add(new THREE.Points(mg, moteMat));

  const paint = () => {
    const day = isDay();
    const ink = token('--ink'), ink3 = token('--ink-3'), tint = token('--tint'), gold = token('--accent'), bg = token('--bg');
    const base = day ? token('--surface') : token('--void').lerp(token('--panel'), 0.55);
    // a Division's own colour, held to contrast on paper; a sealed one fades toward grey
    const own = (sh) => {
      if (!sh.realm) return tint.clone();
      const c = new THREE.Color(sh.realm.accent || '#888');
      if (day) c.lerp(ink, 0.45);
      return sh.realm.sealed ? c.lerp(ink3, 0.55) : c;
    };
    shards.forEach((sh) => {
      const u = sh.uniforms;
      sh.mats.forEach((m) => { m.blending = day ? THREE.NormalBlending : THREE.AdditiveBlending; m.needsUpdate = true; });
      u.uBase.value.copy(base); u.uLine.value.copy(own(sh)); u.uHot.value.copy(ink); u.uAccent.value.copy(gold); u.uBg.value.copy(bg); u.uGlow.value = day ? 0 : 1;
    });
    const blend = day ? THREE.NormalBlending : THREE.AdditiveBlending;
    links.forEach((l) => { l.mat.uniforms.uColor.value.copy(own(l.sh)); l.mat.blending = blend; l.mat.needsUpdate = true; });
    beams.forEach((b, i) => { b.mat.uniforms.uColor.value.copy(i === 0 ? gold : own(b.sh)); b.mat.uniforms.uStrength.value = day ? 0.45 : 0.9; b.mat.blending = blend; b.mat.needsUpdate = true; });
    moteMat.uniforms.uColor.value.copy(day ? tint : ink); moteMat.uniforms.uStrength.value = day ? 0.6 : 0.85; moteMat.blending = blend; moteMat.needsUpdate = true;
    grid.material.color.copy(tint); scene.fog.color.copy(bg);
  };
  paint();

  let w = 0, h = 0; let tw = [];
  const v = new THREE.Vector3();
  const place = () => anchors.forEach((a, i) => {
    const tag = tags[i]; if (!tag) return;
    v.copy(a).applyMatrix4(map.matrixWorld).project(camera);
    const x = (v.x + 1) / 2 * w;
    tag.style.transform = `translate(${x.toFixed(1)}px, ${((1 - v.y) / 2 * h).toFixed(1)}px)`;
    // a label that would run off the right edge goes to the left of its beam
    const left = x + (tw[i] || 0) + 12 > w; if (tag.classList.contains('is-left') !== left) tag.classList.toggle('is-left', left);
  });
  const draw = () => { renderer.render(scene, camera); place(); };

  // a low, cinematic camera, pulled back as far as the stage needs to hold every shard
  const DIR = new THREE.Vector3(0, 9.2, 18.2); const BASE_D = DIR.length(); DIR.normalize();
  const frame = () => {
    camera.fov = 31;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = Math.max(BASE_D, 7.6 / (half * (w / h)), 6.2 / half);
    camera.position.copy(DIR).multiplyScalar(d);
    camera.lookAt(0, -0.2, 1.4);
    camera.updateProjectionMatrix();
  };
  const resize = () => {
    w = el.clientWidth; h = el.clientHeight; if (!w || !h) return;
    tags.forEach((t) => t.classList.remove('is-left')); tw = tags.map((t) => t.offsetWidth);
    renderer.setSize(w, h, false); camera.aspect = w / h; frame(); draw();
  };
  const ro = new ResizeObserver(resize); ro.observe(el);

  // motion: shards bob out of phase, the map drifts and leans toward the pointer, links flow,
  // a radar pulse leaves HQ every 6 s
  let px = 0, py = 0, lx = 0, ly = 0, loop = null;
  const BASE = -0.22;
  map.rotation.y = BASE;
  const onMove = (e) => { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; };
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const start = () => {
    loop?.dispose(); loop = null;
    if (still() || document.documentElement.classList.contains('perf-lite')) {
      map.rotation.set(0, BASE, 0); map.updateMatrixWorld(); pulse.value = 6; scanY.value = -9; draw(); return;
    }
    loop = createLoop(el, (t, dt) => {
      lx += (px - lx) * Math.min(1, dt * 2.5); ly += (py - ly) * Math.min(1, dt * 2.5);
      map.rotation.y = BASE + Math.sin(t * 0.045) * 0.2 + lx * 0.18;
      map.rotation.x = ly * 0.05;
      shards.forEach((sh, i) => { if (i) sh.group.position.y = sh.s.y + Math.sin(t * 0.6 + i * 1.7) * 0.08; });
      map.updateMatrixWorld();
      const c = (t % 6) / 6; pulse.value = c < 0.85 ? (c / 0.85) * 14 : 0;
      links.forEach((l) => { l.mat.uniforms.uTime.value = t; });
      scanY.value = -2.5 + ((t * 0.55) % 6);
      moteMat.uniforms.uTime.value = t;
      draw();
    }, { fps: 50 });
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
