/**
 * TOPO MAP — the home hero's object: a holographic survey of the Intermedia.
 *
 * A real terrain mesh (ridged noise, a flat-topped mesa for the sealed headquarters, a peak for
 * each Division) drawn by one GLSL shader: shaded rock, contour lines computed per pixel from the
 * height (minor + every fifth major, anti-aliased with fwidth, a soft glow in the dark theme), a
 * bright "active zone" around HQ that falls off into a faint tactical grid and fog, a ring at each
 * site, and a radar pulse that leaves HQ every few seconds and lights the lines it crosses.
 * Light beams rise from the sites, motes drift up through them, and the HTML tags ride the beams.
 *
 * Dark theme: glowing lines on black rock. Day theme: an ink survey print on paper (same shader,
 * normal blending, no glow). Colours come from the CSS tokens. Effects off, reduced motion or
 * perf-lite: one still frame. No WebGL: the canvas stays empty and the hero still reads.
 */
import * as THREE from 'three';
import { createLoop, pixelRatio, hasWebGL } from './scene-manager.js';
import { onTheme, isDay } from '../utils/theme.js';
import { prefsStore } from '../state/prefs.js';

/* ---------- height field ---------- */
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
function ridged(x, y) {
  let s = 0, amp = 0.55, f = 1, w = 1;
  for (let o = 0; o < 5; o++) {
    let n = 1 - Math.abs(nz(x * f, y * f) * 2 - 1); n *= n; n *= w; w = Math.min(1, n * 1.6);
    s += n * amp; amp *= 0.5; f *= 2.03;
  }
  return s;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Sites in world units: HQ first, then the four Divisions. [x, z] */
const SITES = [[0, 0], [-5.6, 0.2], [5.4, -1.4], [-2.8, 4.4], [3.6, 4.2]];

function height(x, z) {
  let h = ridged(x * 0.16 + 3.1, z * 0.16 + 7.7) * 2.3 + nz(x * 0.6, z * 0.6) * 0.18 - 0.4;
  // the Divisions' peaks
  for (let i = 1; i < SITES.length; i++) { const [sx, sz] = SITES[i]; h += 1.35 * Math.exp(-((x - sx) ** 2 + (z - sz) ** 2) / 2.2); }
  // a valley ring around HQ, then the flat-topped mesa itself
  const r = Math.hypot(x, z);
  h -= 0.45 * Math.exp(-((r - 2.6) ** 2) / 1.2);
  // HQ: a broad summit whose top is cut flat
  h += 1.5 * Math.exp(-(r * r) / 2.6);
  return h + (Math.min(h, 2.0) - h) * smooth(1.2, 0.5, r);
}

/* ---------- shaders ---------- */
const TERRAIN_V = /* glsl */`
varying vec3 vPos; varying vec3 vN; varying float vDepth;
void main() {
  vPos = position; vN = normal;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const TERRAIN_F = /* glsl */`
uniform vec3 uBase, uLine, uHot, uAccent, uBg;
uniform float uGlow, uPulse, uFogNear, uFogFar;
uniform vec3 uSites[5];
varying vec3 vPos; varying vec3 vN; varying float vDepth;
float aaLine(float v, float w) {
  float f = fract(v); float d = min(f, 1.0 - f) / max(fwidth(v), 1e-4);
  return 1.0 - smoothstep(w - 0.5, w + 0.5, d);
}
float dist(float v) { float f = fract(v); return min(f, 1.0 - f) / max(fwidth(v), 1e-4); }
void main() {
  vec3 n = normalize(vN);
  float lam = clamp(dot(n, normalize(vec3(-0.45, 0.85, 0.35))), 0.0, 1.0);
  float r = length(vPos.xz);
  float zone = 1.0 - smoothstep(4.0, 10.5, r);
  float h = vPos.y * 9.0;
  float minor = aaLine(h, 0.4);
  float major = aaLine(h / 5.0, 1.0);
  float halo = exp(-dist(h) * 0.3) * uGlow;
  float ring = uPulse > 0.0 ? exp(-pow((r - uPulse) * 1.4, 2.0)) : 0.0;

  // rock: shaded by the light, darker in the hollows
  vec3 col = uBase * (0.45 + 0.75 * lam) * (0.75 + 0.25 * smoothstep(-0.5, 2.5, vPos.y));
  // a faint tactical grid outside the zone
  vec2 g = abs(fract(vPos.xz * 0.5) - 0.5) / fwidth(vPos.xz * 0.5);
  float grid = 1.0 - min(min(g.x, g.y), 1.0);
  col = mix(col, uLine, grid * 0.16 * (1.0 - zone));

  float lit = minor * 0.5 + major;
  float k = clamp(lit * (0.18 + 0.82 * zone) + ring * (minor * 0.8 + 0.12), 0.0, 1.0);
  vec3 lineCol = mix(uLine, uHot, clamp(major * zone * 0.55 + ring * 0.7, 0.0, 1.0));
  col = mix(col, lineCol, k);
  col += uLine * halo * (0.10 + 0.25 * zone) + uHot * ring * uGlow * 0.06;

  // a ring at each site, gold for HQ
  for (int i = 0; i < 5; i++) {
    float d = length(vPos.xz - uSites[i].xz);
    float rad = i == 0 ? 0.32 : 0.55;
    float rl = 1.0 - smoothstep(0.6, 1.8, abs(d - rad) / max(fwidth(d), 1e-4));
    float dash = step(0.45, fract(atan(vPos.z - uSites[i].z, vPos.x - uSites[i].x) * (i == 0 ? 9.55 : 4.77)));
    col = mix(col, i == 0 ? uAccent : uLine, rl * (i == 0 ? 1.0 : dash) * 0.9);
  }

  float fog = smoothstep(uFogNear, uFogFar, vDepth);
  col = mix(col, uBg, fog);
  float alpha = 1.0 - smoothstep(10.0, 15.5, r);
  gl_FragColor = vec4(col, alpha);
}`;
const BEAM_V = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const BEAM_F = /* glsl */`
uniform vec3 uColor; uniform float uStrength; varying vec2 vUv;
void main() {
  float x = 1.0 - abs(vUv.x - 0.5) * 2.0;
  float a = pow(x, 6.0) * 0.9 + pow(x, 40.0) * 0.8;
  a *= smoothstep(1.0, 0.25, vUv.y) * smoothstep(0.0, 0.06, vUv.y);
  gl_FragColor = vec4(uColor, a * uStrength);
}`;
const MOTE_V = /* glsl */`
uniform float uTime, uSize; attribute float aSeed; varying float vA;
void main() {
  vec3 p = position;
  float t = fract(aSeed + uTime * (0.03 + aSeed * 0.04));
  p.y += t * 3.2;
  vA = sin(t * 3.14159);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (6.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const MOTE_F = /* glsl */`
uniform vec3 uColor; uniform float uStrength; varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * vA * uStrength);
}`;

const css = (n) => new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(n).trim());

/**
 * @param {HTMLElement} el  the stage; gets a canvas
 * @param {{ tags: HTMLElement[], still: () => boolean }} opts  one tag per site (HQ first)
 */
export function createTopoMap(el, { tags = [], still = () => false } = {}) {
  if (!hasWebGL()) return { dispose() {} };
  const lite = document.documentElement.classList.contains('perf-lite');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatio(lite ? 1.25 : 2));
  renderer.domElement.className = 'topo__canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  el.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  const map = new THREE.Group();
  scene.add(map);

  // terrain
  const SEG = lite ? 150 : 260;
  const geo = new THREE.PlaneGeometry(32, 32, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const tu = {
    uBase: { value: new THREE.Color() }, uLine: { value: new THREE.Color() }, uHot: { value: new THREE.Color() },
    uAccent: { value: new THREE.Color() }, uBg: { value: new THREE.Color() },
    uGlow: { value: 1 }, uPulse: { value: 0 }, uFogNear: { value: 19 }, uFogFar: { value: 31 },
    uSites: { value: SITES.map(([x, z]) => new THREE.Vector3(x, 0, z)) },
  };
  const terrainMat = new THREE.ShaderMaterial({ vertexShader: TERRAIN_V, fragmentShader: TERRAIN_F, uniforms: tu, transparent: true });
  map.add(new THREE.Mesh(geo, terrainMat));

  // beams: two crossed planes per site, additive in the dark theme
  const beams = [];
  const anchors = SITES.map(([x, z], i) => {
    const y = height(x, z); const tall = i === 0 ? 2.6 : 1.7;
    const mat = new THREE.ShaderMaterial({ vertexShader: BEAM_V, fragmentShader: BEAM_F, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color() }, uStrength: { value: 1 } } });
    const plane = new THREE.PlaneGeometry(i === 0 ? 0.9 : 0.55, tall); plane.translate(0, tall / 2, 0);
    for (const rot of [0, Math.PI / 2]) { const m = new THREE.Mesh(plane, mat); m.position.set(x, y, z); m.rotation.y = rot; map.add(m); }
    beams.push({ mat, hq: i === 0 });
    return new THREE.Vector3(x, y + tall, z);
  });

  // motes drifting up through the zone and the beams
  const COUNT = lite ? 120 : 420; const mp = new Float32Array(COUNT * 3); const ms = new Float32Array(COUNT);
  const rnd = noise2(5);
  for (let i = 0; i < COUNT; i++) {
    const s = SITES[i % 7 < 5 ? i % 5 : 0]; const spread = i % 7 < 5 ? 0.5 : 7;
    const a = rnd(i * 1.7, 3) * Math.PI * 2, rr = Math.sqrt(rnd(i * 2.3, 9)) * spread;
    const x = s[0] + Math.cos(a) * rr, z = s[1] + Math.sin(a) * rr;
    mp.set([x, height(x, z) + 0.1, z], i * 3); ms[i] = rnd(i * 3.1, 1);
  }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('aSeed', new THREE.BufferAttribute(ms, 1));
  const moteMat = new THREE.ShaderMaterial({ vertexShader: MOTE_V, fragmentShader: MOTE_F, transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uSize: { value: 7 }, uColor: { value: new THREE.Color() }, uStrength: { value: 1 } } });
  map.add(new THREE.Points(mg, moteMat));

  const paint = () => {
    const day = isDay();
    tu.uBase.value.copy(day ? css('--surface') : css('--void').lerp(css('--panel'), 0.55));
    tu.uLine.value.copy(day ? css('--tint') : css('--tint'));
    tu.uHot.value.copy(day ? css('--ink') : css('--ink'));
    tu.uAccent.value.copy(css('--accent')); tu.uBg.value.copy(css('--bg'));
    tu.uGlow.value = day ? 0 : 1;
    const blend = day ? THREE.NormalBlending : THREE.AdditiveBlending;
    beams.forEach((b) => { b.mat.uniforms.uColor.value.copy(b.hq ? css('--accent') : css('--tint')); b.mat.uniforms.uStrength.value = day ? 0.45 : 0.9; b.mat.blending = blend; b.mat.needsUpdate = true; });
    moteMat.uniforms.uColor.value.copy(day ? css('--tint') : css('--ink')); moteMat.uniforms.uStrength.value = day ? 0.6 : 0.85; moteMat.blending = blend; moteMat.needsUpdate = true;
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

  // a low, cinematic camera; pulled back on narrow stages so every site stays in frame
  const frame = () => {
    const narrow = w / h < 1.15;
    camera.fov = narrow ? 38 : 30;
    camera.position.set(0, narrow ? 10.5 : 8.6, narrow ? 19 : 17.5);
    camera.lookAt(0, 0.9, 0);
    camera.updateProjectionMatrix();
  };
  const resize = () => {
    w = el.clientWidth; h = el.clientHeight; if (!w || !h) return;
    tags.forEach((t) => t.classList.remove('is-left')); tw = tags.map((t) => t.offsetWidth);
    renderer.setSize(w, h, false); camera.aspect = w / h; frame(); draw();
  };
  const ro = new ResizeObserver(resize); ro.observe(el);

  // motion: a slow drift, a lean toward the pointer, a radar pulse from HQ every 6 s
  let px = 0, py = 0, lx = 0, ly = 0, loop = null;
  const BASE = -0.3;
  map.rotation.y = BASE;
  const onMove = (e) => { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; };
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const start = () => {
    loop?.dispose(); loop = null;
    if (still() || document.documentElement.classList.contains('perf-lite')) {
      map.rotation.set(0, BASE, 0); map.updateMatrixWorld(); tu.uPulse.value = 5.5; moteMat.uniforms.uTime.value = 0; draw(); return;
    }
    loop = createLoop(el, (t, dt) => {
      lx += (px - lx) * Math.min(1, dt * 2.5); ly += (py - ly) * Math.min(1, dt * 2.5);
      map.rotation.y = BASE + Math.sin(t * 0.045) * 0.22 + lx * 0.18;
      map.rotation.x = ly * 0.05;
      map.updateMatrixWorld();
      const c = (t % 6) / 6; tu.uPulse.value = c < 0.85 ? (c / 0.85) * 13 : 0;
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
