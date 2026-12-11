/**
 * TIME CORE — the home hero's object: the clockwork at the heart of the Agency.
 *
 * An armillary of time. A great dial faces the viewer, engraved with 120 ticks, and its hands
 * keep the real time of the visitor. Inside it, one gimbal ring per Division, each tilted on its
 * own axis, each running its own timeline: the engraving slides through a fixed node (where the
 * Division's tag rides) at its own speed. A sealed Division's ring is frozen: no spin, its
 * engraving broken, its node dimmed. The TSA seal sits at the centre (HTML, over the canvas);
 * a pulse leaves it every few seconds. Behind: a dotted bezel, a crosshair, an orbit with a
 * comet, and drifting motes.
 *
 * Everything is drawn in GLSL as light on flat annuli (fwidth anti-aliased): additive glow in the
 * dark theme, ink on paper in the day theme. Colours from the CSS tokens and the Division
 * accents. Effects off, reduced motion or perf-lite: one still frame. No WebGL: the canvas stays
 * empty and the hero still reads.
 */
import * as THREE from 'three';
import { createLoop, pixelRatio, hasWebGL } from './scene-manager.js';
import { onTheme, isDay } from '../utils/theme.js';
import { prefsStore } from '../state/prefs.js';

const TAU = Math.PI * 2;

/* ---------- shaders ---------- */
const FLAT_V = /* glsl */`varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** px(): distance in screen pixels; for angles the width comes from the radius, never from
 *  fwidth(angle), which jumps where atan wraps. */
const COMMON = /* glsl */`
varying vec2 vP;
float aa(float dpx, float w) { return 1.0 - smoothstep(w - 0.5, w + 0.5, dpx); }
float ringLine(float r, float at, float w) { return aa(abs(r - at) / max(fwidth(r), 1e-4), w); }
float angle01(vec2 p) { return fract(atan(p.y, p.x) / 6.2831853 + 1.0); }
`;

/** An engraved band: edges, ticks (minor/major/cardinal), an arc in the Division's colour. */
const BAND_F = /* glsl */`
uniform vec3 uColor, uHot, uGold;
uniform float uR1, uR2, uN, uMajor, uSpin, uSealed, uGlow, uFill, uArc0, uArc1, uStrength;
${COMMON}
void main() {
  float r = length(vP);
  float a = fract(angle01(vP) + uSpin);
  float t = (r - uR1) / (uR2 - uR1);
  float fr = max(fwidth(r), 1e-4);
  // edges; a frozen band's edges are broken
  float brk = mix(1.0, step(0.45, fract(a * 96.0)), uSealed);
  float edge = max(ringLine(r, uR1, 1.1), ringLine(r, uR2, 1.1)) * brk;
  // ticks: u counts ticks around; its pixel width comes from the radius
  float u = a * uN; float fu = fr / (6.2831853 * r) * uN;
  float idx = floor(u + 0.5);
  float tick = aa(abs(fract(u + 0.5) - 0.5) / fu, 0.9);
  float major = 1.0 - step(0.5, mod(idx, uMajor));
  float card = 1.0 - step(0.5, mod(idx, uN * 0.25));
  float reach = mix(0.62, mix(0.3, 0.0, card), major);
  tick *= step(reach, t) * step(t, 0.97);
  // the Division's arc, on the inner track
  float arc = step(uArc0, a) * step(a, uArc1) * step(0.12, t) * step(t, 0.42) * (1.0 - uSealed);
  float halo = (exp(-abs(r - uR1) / fr * 0.22) + exp(-abs(r - uR2) / fr * 0.22)) * uGlow * 0.22 * (1.0 - 0.6 * uSealed);
  float alpha = uFill * (1.0 - uSealed) + edge * 0.95 + tick * mix(0.5, 0.95, major) * (1.0 - 0.6 * uSealed) + arc * 0.55 + halo;
  vec3 col = mix(uColor, uHot, clamp(edge * 0.35 + tick * major * 0.5, 0.0, 1.0));
  col = mix(col, uGold, card * tick);
  gl_FragColor = vec4(col, clamp(alpha * uStrength * (1.0 - 0.4 * uSealed), 0.0, 1.0));
}`;

/** The plate behind the dial: dotted bezel, outer rule, crosshair, the pulse. */
const PLATE_F = /* glsl */`
uniform vec3 uColor, uGold; uniform float uPulse, uStrength;
${COMMON}
void main() {
  float r = length(vP); float a = angle01(vP); float fr = max(fwidth(r), 1e-4);
  float dots = ringLine(r, 5.42, 1.6) * aa(abs(fract(a * 180.0 + 0.5) - 0.5) / (fr / (6.2831853 * r) * 180.0), 1.6);
  float rule = ringLine(r, 5.85, 0.8) * 0.45;
  vec2 d = abs(vP) / vec2(fwidth(vP.x), fwidth(vP.y));
  float cross = max(aa(d.x, 0.8), aa(d.y, 0.8)) * step(5.1, r) * (1.0 - smoothstep(6.2, 7.0, r)) * step(0.5, fract(r * 5.0)) * 0.6;
  float pulse = uPulse > 0.0 ? exp(-pow((r - uPulse) * 4.0, 2.0)) * (1.0 - uPulse / 6.6) * 0.55 : 0.0;
  vec3 col = mix(uColor, uGold, clamp(pulse * 1.5, 0.0, 1.0));
  gl_FragColor = vec4(col, clamp((dots * 0.7 + rule + cross + pulse) * uStrength, 0.0, 1.0));
}`;

/** An orbit around the whole core, with a comet running it. */
const ORBIT_F = /* glsl */`
uniform vec3 uColor, uHot; uniform float uR, uHead, uStrength;
${COMMON}
void main() {
  float r = length(vP); float a = angle01(vP); float fr = max(fwidth(r), 1e-4);
  float line = ringLine(r, uR, 0.9);
  float dash = step(0.35, fract(a * 140.0));
  float behind = fract(uHead - a);
  float comet = exp(-behind * 9.0) * line + exp(-behind * 140.0) * aa(abs(r - uR) / fr, 2.6);
  vec3 col = mix(uColor, uHot, clamp(comet, 0.0, 1.0));
  gl_FragColor = vec4(col, clamp((line * dash * 0.35 + comet) * uStrength, 0.0, 1.0));
}`;

const GLOW_F = /* glsl */`
uniform vec3 uColor; uniform float uStrength; varying vec2 vP;
void main() { float r = length(vP); gl_FragColor = vec4(uColor, (exp(-r * r * 1.4) * 0.6 + exp(-r * 0.9) * 0.18) * uStrength); }`;

const MOTE_V = /* glsl */`
uniform float uTime, uSize; attribute float aSeed; varying float vA;
void main() {
  vA = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * (0.8 + aSeed) + aSeed * 40.0));
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uSize * (14.0 / -mv.z) * (0.6 + aSeed * 0.8);
  gl_Position = projectionMatrix * mv;
}`;
const MOTE_F = /* glsl */`
uniform vec3 uColor; uniform float uStrength; varying float vA;
void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * vA * uStrength); }`;

const token = (n) => new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue(n).trim());

/** Dial, then the four Division rings, outside in: radii, ticks, tilt, spin, node angle, arc. */
const DIAL = { r1: 4.35, r2: 5.0, n: 120, major: 10, spin: -1 / 240, arc: [0.0, 0.0] };
/* Each ring is tipped about its own axis in the dial's plane (axis: direction, tip: how far),
 * so together they open like a rosette. Its node sits on that axis, where the tip never moves
 * it: the tags stay steady while the gimbals sway. */
const RINGS = [
  { r1: 3.9, r2: 4.14, n: 72, major: 6, axis: 2.7, tip: 1.0, spin: 1 / 70, arc: [0.08, 0.3] },
  { r1: 3.4, r2: 3.62, n: 60, major: 5, axis: 0.55, tip: -1.08, spin: -1 / 50, arc: [0.55, 0.7] },
  { r1: 2.9, r2: 3.1, n: 48, major: 4, axis: 4.05, tip: 1.12, spin: 1 / 38, arc: [0.3, 0.42] },
  { r1: 2.42, r2: 2.6, n: 36, major: 3, axis: 5.4, tip: -0.98, spin: -1 / 30, arc: [0.7, 0.85] },
];

/**
 * @param {HTMLElement} el  the stage; gets a canvas
 * @param {{ tags: HTMLElement[], realms: {accent: string, sealed: boolean}[], still: () => boolean }} opts
 *   one tag per node (HQ first, then the Divisions); realms describe the four Divisions in order
 */
export function createTimeCore(el, { tags = [], realms = [], still = () => false } = {}) {
  if (!hasWebGL()) return { dispose() {} };
  const lite = document.documentElement.classList.contains('perf-lite');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatio(lite ? 1.25 : 2));
  renderer.domElement.className = 'core__canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  el.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const core = new THREE.Group(); // leans toward the pointer
  core.rotation.x = 0.12;
  scene.add(core);
  const mats = []; // [material, role]
  const mat = (fragmentShader, uniforms, role, extra = {}) => {
    const m = new THREE.ShaderMaterial({ vertexShader: FLAT_V, fragmentShader, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...extra });
    mats.push([m, role]); return m;
  };
  const SEG = lite ? 160 : 320;

  // the dial and the plate behind it share a frame, turned a little away from the viewer
  const face = new THREE.Group(); face.rotation.set(-0.16, 0.22, 0); core.add(face);
  const band = (b, realm) => ({
    uColor: { value: new THREE.Color() }, uHot: { value: new THREE.Color() }, uGold: { value: new THREE.Color() },
    uR1: { value: b.r1 }, uR2: { value: b.r2 }, uN: { value: b.n }, uMajor: { value: b.major }, uSpin: { value: 0 },
    uSealed: { value: realm?.sealed ? 1 : 0 }, uGlow: { value: 1 }, uFill: { value: 0.04 }, uArc0: { value: b.arc[0] }, uArc1: { value: b.arc[1] }, uStrength: { value: 1 },
  });
  const plateU = { uColor: { value: new THREE.Color() }, uGold: { value: new THREE.Color() }, uPulse: { value: 0 }, uStrength: { value: 1 } };
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 14.5), mat(PLATE_F, plateU, 'plate'));
  plate.position.z = -0.02; face.add(plate);
  const dialU = band(DIAL, null);
  face.add(new THREE.Mesh(new THREE.RingGeometry(DIAL.r1 - 0.05, DIAL.r2 + 0.05, SEG, 1), mat(BAND_F, dialU, 'dial')));

  // hands: the visitor's own time
  const hand = (len, wid, tail, role) => {
    const g = new THREE.PlaneGeometry(wid, len + tail); g.translate(0, (len - tail) / 2, 0.01);
    const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    mats.push([m, role]);
    const mesh = new THREE.Mesh(g, m); face.add(mesh); return mesh;
  };
  const hHour = hand(2.5, 0.075, 0.25, 'hand'), hMin = hand(3.75, 0.045, 0.35, 'hand'), hSec = hand(4.25, 0.022, 0.8, 'sec');
  const setHands = () => {
    const d = new Date(); const s = d.getSeconds() + d.getMilliseconds() / 1000; const m = d.getMinutes() + s / 60; const hr = (d.getHours() % 12) + m / 60;
    hSec.rotation.z = -s / 60 * TAU; hMin.rotation.z = -m / 60 * TAU; hHour.rotation.z = -hr / 12 * TAU;
  };

  // the Division rings: each in its own gimbal; the node stays put, the engraving slides through it
  const nodeGeo = new THREE.OctahedronGeometry(0.11, 0);
  const rings = RINGS.map((b, i) => {
    const realm = realms[i] || {};
    const pivot = new THREE.Group(); pivot.rotation.z = b.axis; face.add(pivot);
    const gimbal = new THREE.Group(); gimbal.rotation.x = b.tip; pivot.add(gimbal);
    const u = band(b, realm);
    gimbal.add(new THREE.Mesh(new THREE.RingGeometry(b.r1 - 0.04, b.r2 + 0.04, SEG, 1), mat(BAND_F, u, 'ring')));
    const nm = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }); mats.push([nm, 'node']);
    const node = new THREE.Mesh(nodeGeo, nm);
    node.position.set((b.r1 + b.r2) / 2, 0, 0.0);
    gimbal.add(node);
    return { b, realm, pivot, gimbal, u, node, nm, anchor: node.position.clone() };
  });

  // the orbit around everything, nearly flat, a comet running it
  const orbitU = { uColor: { value: new THREE.Color() }, uHot: { value: new THREE.Color() }, uR: { value: 6.3 }, uHead: { value: 0.2 }, uStrength: { value: 1 } };
  const orbit = new THREE.Mesh(new THREE.RingGeometry(6.0, 6.6, SEG, 1), mat(ORBIT_F, orbitU, 'orbit'));
  orbit.rotation.set(-Math.PI / 2 + 0.24, 0, 0.1); core.add(orbit);

  // the light at the heart, under the seal
  const glowU = { uColor: { value: new THREE.Color() }, uStrength: { value: 1 } };
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(6, 6), mat(GLOW_F, glowU, 'glow')));

  // motes drifting in a flattened shell
  const COUNT = lite ? 90 : 260; const mp = new Float32Array(COUNT * 3); const ms = new Float32Array(COUNT);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < COUNT; i++) {
    const a = rnd() * TAU, r = 2.2 + Math.sqrt(rnd()) * 5.2, y = (rnd() - 0.5) * 4.5 * (1 - r / 9);
    mp.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); ms[i] = rnd();
  }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('aSeed', new THREE.BufferAttribute(ms, 1));
  const moteMat = new THREE.ShaderMaterial({ vertexShader: MOTE_V, fragmentShader: MOTE_F, transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uSize: { value: 5 }, uColor: { value: new THREE.Color() }, uStrength: { value: 1 } } });
  mats.push([moteMat, 'mote']);
  const motes = new THREE.Points(mg, moteMat); core.add(motes);

  const paint = () => {
    const day = isDay();
    const ink = token('--ink'), ink2 = token('--ink-2'), ink3 = token('--ink-3'), tint = token('--tint'), gold = token('--accent');
    // a Division's own colour, held to contrast on paper; a frozen one fades toward grey
    const own = (realm) => {
      const c = new THREE.Color(realm.accent || '#888');
      if (day) c.lerp(ink, 0.4);
      return realm.sealed ? c.lerp(ink3, 0.6) : c;
    };
    const line = day ? ink2.clone() : tint.clone();
    const blend = day ? THREE.NormalBlending : THREE.AdditiveBlending;
    mats.forEach(([m]) => { m.blending = blend; m.needsUpdate = true; });
    const setBand = (u, color, strength, fill) => {
      u.uColor.value.copy(color); u.uHot.value.copy(ink); u.uGold.value.copy(gold);
      u.uGlow.value = day ? 0 : 1; u.uFill.value = fill; u.uStrength.value = strength;
    };
    // the dial is a frame, not a disc: on paper it stays light
    setBand(dialU, line, day ? 0.6 : 0.75, day ? 0.012 : 0.05);
    rings.forEach((r) => { setBand(r.u, own(r.realm), 1, day ? 0.07 : 0.08); r.nm.color.copy(r.realm.sealed ? own(r.realm) : day ? own(r.realm) : ink); r.nm.opacity = r.realm.sealed ? 0.6 : 1; });
    plateU.uColor.value.copy(line); plateU.uGold.value.copy(gold); plateU.uStrength.value = day ? 0.55 : 0.6;
    orbitU.uColor.value.copy(line); orbitU.uHot.value.copy(day ? ink : gold); orbitU.uStrength.value = day ? 0.7 : 0.8;
    glowU.uColor.value.copy(gold); glowU.uStrength.value = day ? 0.28 : 0.55;
    mats.forEach(([m, role]) => {
      if (role === 'hand') { m.color.copy(day ? ink : ink); m.opacity = day ? 0.7 : 0.55; }
      if (role === 'sec') { m.color.copy(gold); m.opacity = 0.95; }
    });
    moteMat.uniforms.uColor.value.copy(day ? tint : ink); moteMat.uniforms.uStrength.value = day ? 0.55 : 0.8;
  };
  paint();

  let w = 0, h = 0; let tw = [];
  const v = new THREE.Vector3();
  const anchorOf = (i) => (i === 0 ? v.set(0, 0, 0) : v.copy(rings[i - 1].anchor).applyMatrix4(rings[i - 1].gimbal.matrixWorld));
  const place = () => tags.forEach((tag, i) => {
    if (i > rings.length) return;
    anchorOf(i).project(camera);
    const x = (v.x + 1) / 2 * w;
    tag.style.transform = `translate(${x.toFixed(1)}px, ${((1 - v.y) / 2 * h).toFixed(1)}px)`;
    // a label that would run off the right edge goes to the left of its node
    const left = i > 0 && x + (tw[i] || 0) + 12 > w; if (tag.classList.contains('is-left') !== left) tag.classList.toggle('is-left', left);
  });
  const draw = () => { scene.updateMatrixWorld(); renderer.render(scene, camera); place(); };

  // straight on, pulled back as far as the stage needs to hold the dial
  const frame = () => {
    camera.fov = 30;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = Math.max(5.9 / (half * (w / h)), 5.7 / half);
    camera.position.set(0, d * 0.06, d);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  };
  const resize = () => {
    w = el.clientWidth; h = el.clientHeight; if (!w || !h) return;
    tags.forEach((t) => t.classList.remove('is-left')); tw = tags.map((t) => t.offsetWidth);
    renderer.setSize(w, h, false); camera.aspect = w / h; frame(); draw();
  };
  const ro = new ResizeObserver(resize); ro.observe(el);

  // motion: each live ring slides at its own speed and its gimbal sways; frozen rings stand still.
  // The dial turns slowly, the hands keep time, a pulse leaves the seal every 6 s.
  let px = 0, py = 0, lx = 0, ly = 0, loop = null;
  const onMove = (e) => { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; };
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const pose = (t) => {
    rings.forEach((r, i) => {
      if (r.realm.sealed) return;
      r.u.uSpin.value = t * r.b.spin;
      r.gimbal.rotation.x = r.b.tip + Math.sin(t * 0.21 + i * 1.9) * 0.16;
      r.pivot.rotation.z = r.b.axis + Math.sin(t * 0.09 + i * 2.3) * 0.03;
    });
    dialU.uSpin.value = t * DIAL.spin;
    orbitU.uHead.value = (0.2 + t * 0.035) % 1;
    motes.rotation.y = t * 0.02;
    moteMat.uniforms.uTime.value = t;
    setHands();
  };
  const start = () => {
    loop?.dispose(); loop = null;
    if (still() || document.documentElement.classList.contains('perf-lite')) {
      core.rotation.set(0.12, 0, 0); pose(0); plateU.uPulse.value = 0; draw(); return;
    }
    loop = createLoop(el, (t, dt) => {
      lx += (px - lx) * Math.min(1, dt * 2.5); ly += (py - ly) * Math.min(1, dt * 2.5);
      core.rotation.y = lx * 0.22; core.rotation.x = 0.12 + ly * 0.12;
      pose(t);
      const c = (t % 6) / 6; plateU.uPulse.value = c < 0.8 ? (c / 0.8) * 6.6 : 0;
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
