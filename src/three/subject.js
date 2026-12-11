/**
 * SUBJECT 00 — the home hero's object: an entity the Agency has caught and sealed.
 *
 * A silhouette stands backlit at the centre, its image tearing in short glitch bursts. A gold
 * seal tape runs around it (a real ring in 3D: its back half passes behind the figure, its
 * words slide along it). Behind it a great clock face keeps the visitor's real time, a pulse
 * leaves it every few seconds, and two gold orbits with comets cross the figure. Around it float
 * panes of glass, each showing another era (three/eras.js). Embers rise, mist hides the feet.
 *
 * Everything is drawn with ShaderMaterials so colours stay the raw token values: additive light
 * in the dark theme, ink and paper in the day theme. The dark theme also runs a cinematic pass
 * (postprocessing): bloom on the light, a faint colour fringe, film grain; it renders onto the
 * page colour, so the canvas mask still melts it into the hero. Day theme and perf-lite: plain. Effects off, reduced motion or perf-lite:
 * one still frame. No WebGL: the canvas stays empty and the hero still reads.
 */
import * as THREE from 'three';
import { createLoop, pixelRatio, hasWebGL } from './scene-manager.js';
import { onTheme, isDay } from '../utils/theme.js';
import { prefsStore } from '../state/prefs.js';
import { drawEra, eraUrl } from './eras.js';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, NoiseEffect, ChromaticAberrationEffect, BlendFunction } from 'postprocessing';

const TAU = Math.PI * 2;
const CSS = () => getComputedStyle(document.documentElement);
/** A token as raw sRGB numbers: ShaderMaterials write them straight out. */
const token = (n) => new THREE.Color().setStyle(CSS().getPropertyValue(n).trim(), THREE.LinearSRGBColorSpace);

/* ---------- shaders ---------- */
const UV_V = /* glsl */`varying vec2 vUv; varying vec2 vP; void main() { vUv = uv; vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const COMMON = /* glsl */`
varying vec2 vUv; varying vec2 vP;
float aa(float dpx, float w) { return 1.0 - smoothstep(w - 0.5, w + 0.5, dpx); }
float ringLine(float r, float at, float w) { return aa(abs(r - at) / max(fwidth(r), 1e-4), w); }
float angle01(vec2 p) { return fract(atan(p.y, p.x) / 6.2831853 + 1.0); }
float hash(float n) { return fract(sin(n * 91.7) * 43758.5453); }
`;

/** The figure: the cut-out image, torn into sliding slices during a burst. */
const FIGURE_F = /* glsl */`
uniform sampler2D uMap; uniform float uTime, uBurst;
${COMMON}
void main() {
  vec2 uv = vUv;
  float band = floor(uv.y * 70.0); float k = floor(uTime * 14.0);
  float on = step(0.84, hash(band * 1.31 + k)) * uBurst;
  uv.x += (hash(band + k * 7.1) - 0.5) * 0.09 * on;
  vec4 c = texture2D(uMap, uv);
  if (c.a < 0.04) discard;
  gl_FragColor = vec4(c.rgb + on * 0.08, c.a);
}`;

/** The rim light: the figure's alpha, blurred and spread, glowing behind it. */
const RIM_F = /* glsl */`
uniform sampler2D uMap; uniform vec3 uColor; uniform float uStrength, uSpread; ${COMMON}
float A(vec2 p) { vec2 q = step(vec2(0.0), p) * step(p, vec2(1.0)); return texture2D(uMap, p).a * q.x * q.y; }
void main() {
  vec2 uv = (vUv - 0.5) * uSpread + 0.5; float s = 0.0;
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 0.3927; vec2 o = vec2(cos(a), sin(a) * 0.65);
    s += A(uv + o * 0.018) * 0.5 + A(uv + o * 0.045) * 0.32 + A(uv + o * 0.09) * 0.18;
  }
  s /= 16.0;
  s *= smoothstep(0.0, 0.08, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
  gl_FragColor = vec4(uColor, clamp(s * uStrength, 0.0, 1.0));
}`;

/** The clock face: an engraved band with ticks, the cardinal ones in gold. */
const DIAL_F = /* glsl */`
uniform vec3 uColor, uHot, uGold; uniform float uR1, uR2, uN, uMajor, uSpin, uGlow, uStrength;
${COMMON}
void main() {
  float r = length(vP); float a = fract(angle01(vP) + uSpin);
  float t = (r - uR1) / (uR2 - uR1); float fr = max(fwidth(r), 1e-4);
  float edge = max(ringLine(r, uR1, 1.1), ringLine(r, uR2, 1.1));
  float u = a * uN; float fu = fr / (6.2831853 * r) * uN; float idx = floor(u + 0.5);
  float tick = aa(abs(fract(u + 0.5) - 0.5) / fu, 0.9);
  float major = 1.0 - step(0.5, mod(idx, uMajor)); float card = 1.0 - step(0.5, mod(idx, uN * 0.25));
  tick *= step(mix(0.62, mix(0.3, 0.0, card), major), t) * step(t, 0.97);
  float halo = (exp(-abs(r - uR1) / fr * 0.22) + exp(-abs(r - uR2) / fr * 0.22)) * uGlow * 0.22;
  float alpha = 0.03 + edge * 0.9 + tick * mix(0.45, 0.9, major) + halo;
  vec3 col = mix(mix(uColor, uHot, clamp(edge * 0.3 + tick * major * 0.5, 0.0, 1.0)), uGold, card * tick);
  gl_FragColor = vec4(col, clamp(alpha * uStrength, 0.0, 1.0));
}`;

/** Behind the dial: a dotted bezel, a crosshair, the pulse. */
const PLATE_F = /* glsl */`
uniform vec3 uColor, uGold; uniform float uPulse, uStrength;
${COMMON}
void main() {
  float r = length(vP); float a = angle01(vP); float fr = max(fwidth(r), 1e-4);
  float dots = ringLine(r, 4.75, 1.6) * aa(abs(fract(a * 160.0 + 0.5) - 0.5) / (fr / (6.2831853 * r) * 160.0), 1.6);
  vec2 d = abs(vP) / vec2(fwidth(vP.x), fwidth(vP.y));
  float cross = max(aa(d.x, 0.8), aa(d.y, 0.8)) * step(4.9, r) * (1.0 - smoothstep(5.6, 6.4, r)) * step(0.5, fract(r * 5.0)) * 0.6;
  float pulse = uPulse > 0.0 ? exp(-pow((r - uPulse) * 4.0, 2.0)) * (1.0 - uPulse / 6.5) * 0.5 : 0.0;
  gl_FragColor = vec4(mix(uColor, uGold, clamp(pulse * 1.5, 0.0, 1.0)), clamp((dots * 0.6 + cross + pulse) * uStrength, 0.0, 1.0));
}`;

/** A numeral on the dial (canvas alpha, tinted). */
const GLYPH_F = /* glsl */`uniform sampler2D uMap; uniform vec3 uColor; uniform float uStrength; ${COMMON}
void main() { gl_FragColor = vec4(uColor, texture2D(uMap, vUv).a * uStrength); }`;

/** A thin orbit with a comet. */
const ORBIT_F = /* glsl */`
uniform vec3 uColor, uHot; uniform float uR, uHead, uStrength;
${COMMON}
void main() {
  float r = length(vP); float a = angle01(vP); float fr = max(fwidth(r), 1e-4);
  float line = ringLine(r, uR, 0.9); float behind = fract(uHead - a);
  float comet = exp(-behind * 7.0) * line * 1.4 + exp(-behind * 160.0) * aa(abs(r - uR) / fr, 2.8);
  gl_FragColor = vec4(mix(uColor, uHot, clamp(comet, 0.0, 1.0)), clamp((line * 0.4 + comet) * uStrength, 0.0, 1.0));
}`;

/** The backlight: a soft core and slow rays. */
const GLOW_F = /* glsl */`
uniform vec3 uColor, uGold; uniform float uStrength, uTime; ${COMMON}
void main() {
  float r = length(vP); float a = atan(vP.y, vP.x);
  float rays = pow(0.5 + 0.5 * sin(a * 11.0 + sin(a * 4.0 + uTime * 0.15) * 2.2), 8.0) * exp(-r * 0.42) * 0.55;
  float core = exp(-r * r * 0.3) * 0.85 + exp(-r * 0.55) * 0.22;
  gl_FragColor = vec4(mix(uColor, uGold, 0.3 * exp(-r * 0.4)), clamp((core + rays) * uStrength, 0.0, 1.0));
}`;

/** The seal tape: the canvas strip, sliding; the inner face darker. */
const TAPE_F = /* glsl */`
uniform sampler2D uMap; uniform float uOff, uStrength; varying vec2 vUv;
void main() {
  vec4 c = texture2D(uMap, vec2(fract(vUv.x * 2.0 + uOff), vUv.y));
  gl_FragColor = vec4(c.rgb * (gl_FrontFacing ? 1.0 : 0.42), uStrength);
}`;
const TAPE_GLOW_F = /* glsl */`uniform vec3 uColor; uniform float uStrength; varying vec2 vUv;
void main() { float v = abs(vUv.y - 0.5) * 2.0; gl_FragColor = vec4(uColor, exp(-v * 3.5) * 0.35 * uStrength); }`;

/** A pane onto another era: the scene in greys, tinted, a sheen sweeping the glass. */
const PANE_F = /* glsl */`
uniform sampler2D uMap; uniform vec3 uTint, uPaper; uniform float uTime, uSeed, uStrength, uDay; ${COMMON}
void main() {
  vec3 c = texture2D(uMap, vUv).rgb; float l = dot(c, vec3(0.3333));
  // the picture keeps its own colours, leaning a little toward the page's tone
  vec3 col = mix(mix(c * 1.1, l * uTint, 0.3), mix(c, mix(uTint, uPaper, clamp(l * 1.25, 0.0, 1.0)), 0.25), uDay);
  float s = vUv.x + vUv.y; col += exp(-pow((s - fract(uTime * 0.035 + uSeed) * 3.2 + 0.6) * 5.0, 2.0)) * 0.22;
  float vig = smoothstep(0.0, 0.18, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
  gl_FragColor = vec4(col * mix(0.7, 1.0, vig), uStrength);
}`;
const LINE_V = /* glsl */`void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const LINE_F = /* glsl */`uniform vec3 uColor; uniform float uStrength; void main() { gl_FragColor = vec4(uColor, uStrength); }`;

/** The mist at the feet: background colour rising, with slow wisps. */
const MIST_F = /* glsl */`
uniform vec3 uColor, uLight; uniform float uTime, uWisp; ${COMMON}
void main() {
  float base = smoothstep(1.3, -0.6, vP.y);
  float w = 0.5 + 0.25 * sin(vP.x * 0.9 + uTime * 0.25) + 0.25 * sin(vP.x * 2.3 - uTime * 0.18 + vP.y * 3.0);
  float band = exp(-pow((vP.y - 0.2) * 1.6, 2.0)) * w * uWisp;
  gl_FragColor = vec4(mix(uColor, uLight, band), clamp(base + band * 0.4, 0.0, 1.0));
}`;

const MOTE_V = /* glsl */`
uniform float uTime, uSize, uRise; attribute float aSeed; varying float vA;
void main() {
  vec3 p = position; float t = fract(aSeed * 7.0 + uTime * (0.04 + aSeed * 0.05));
  p.y += t * uRise; p.x += sin(t * 6.0 + aSeed * 30.0) * 0.25 * uRise / 6.0;
  vA = (uRise > 0.0 ? sin(t * 3.14159) : 1.0) * (0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * (0.9 + aSeed) + aSeed * 40.0)));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (14.0 / -mv.z) * (0.5 + aSeed);
  gl_Position = projectionMatrix * mv;
}`;
const MOTE_F = /* glsl */`uniform vec3 uColor; uniform float uStrength; varying float vA;
void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * vA * uStrength); }`;

/* ---------- canvases ---------- */
function tapeCanvas() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 96;
  const x = c.getContext('2d'); const css = CSS();
  const gold = css.getPropertyValue('--accent').trim(), ink = css.getPropertyValue('--void').trim(), mono = css.getPropertyValue('--mono').trim();
  x.fillStyle = gold; x.fillRect(0, 0, 2048, 96);
  x.fillStyle = ink; x.fillRect(0, 6, 2048, 3); x.fillRect(0, 87, 2048, 3);
  const hazard = (x0) => { x.save(); x.beginPath(); x.rect(x0, 14, 120, 68); x.clip(); for (let i = -4; i < 12; i++) { x.beginPath(); x.moveTo(x0 + i * 22, 82); x.lineTo(x0 + i * 22 + 11, 82); x.lineTo(x0 + i * 22 + 79, 14); x.lineTo(x0 + i * 22 + 68, 14); x.fill(); } x.restore(); };
  x.font = `700 46px ${mono}`; x.textBaseline = 'middle';
  const text = 'TEMPORAL SEAL // CLASSIFIED // SIGILLUM TEMPORIS //';
  hazard(0); x.fillText(text, 150, 50);
  const w = x.measureText(text).width; hazard(Math.min(1910, 170 + w)); x.fillText(' SUBJECT_00', Math.min(1910, 170 + w) + 140, 50);
  return c;
}
function glyphCanvas(s) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = '500 92px Georgia, "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(s, 128, 68); return c;
}

/* ---------- layout ---------- */
const FIG_H = 7.6, FIG_AR = 708 / 1100, FIG_Y = -3.9; // bottom of the figure
const DIAL = { y: 1.1, z: -2.6, r1: 3.55, r2: 4.1, n: 120, major: 10 };
/** The panes: era, position, size, tilt. x is pulled in on narrow stages. */
const PANES = [
  { era: 'castle', p: [-4.5, 0.9, 0.4], s: 1.3, r: [0.08, 0.6, 0.38], seed: 3 },
  { era: 'forest', p: [-3.3, 3.4, -1.4], s: 1.0, r: [-0.2, 0.5, -0.5], seed: 5 },
  { era: 'future', p: [3.9, 2.7, -1.2], s: 1.1, r: [0.15, -0.55, -0.36], seed: 7 },
  { era: 'clocktower', p: [4.6, -0.5, 0.4], s: 1.3, r: [0.1, -0.6, 0.26], seed: 9 },
  { era: 'ruins', p: [-3.8, -2.2, 1.0], s: 0.95, r: [0.25, 0.4, -0.22], seed: 11 },
];
function paneShape(seed) {
  let s = seed * 7919; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  const P = [[-1.25, -0.55], [0.85, -0.78], [1.3, 0.42], [-0.1, 0.74], [-1.1, 0.36]].map(([x, y]) => new THREE.Vector2(x + r() * 0.22, y + r() * 0.2));
  return P;
}

/**
 * @param {HTMLElement} el  the stage; gets a canvas
 * @param {{ figure: string, still: () => boolean }} opts  figure: URL of the cut-out silhouette
 */
export function createSubject(el, { figure, still = () => false } = {}) {
  if (!hasWebGL()) return { dispose() {} };
  const lite = document.documentElement.classList.contains('perf-lite');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatio(lite ? 1.25 : 2));
  renderer.domElement.className = 'core__canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  el.prepend(renderer.domElement);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the shaders write raw token values: keep them as they are

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const textures = []; const mats = [];
  const tex = (src) => { const t = src instanceof HTMLCanvasElement ? new THREE.CanvasTexture(src) : src; t.anisotropy = 4; textures.push(t); return t; };
  const sm = (fragmentShader, uniforms, role, o = {}) => {
    const m = new THREE.ShaderMaterial({ vertexShader: o.vertexShader || UV_V, fragmentShader, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o.extra });
    mats.push({ m, role, glow: o.glow !== false }); return m;
  };
  const U = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
  const C = () => new THREE.Color();
  const time = { value: 0 };

  // the backlight, the plate and the dial, far behind
  const glowU = { ...U({ uColor: C(), uGold: C(), uStrength: 1 }), uTime: time };
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), sm(GLOW_F, glowU, 'glow')); glow.position.set(0, 1.3, -3.2); glow.renderOrder = -3; scene.add(glow);
  const face = new THREE.Group(); face.position.set(0, DIAL.y, DIAL.z); scene.add(face);
  const plateU = U({ uColor: C(), uGold: C(), uPulse: 0, uStrength: 1 });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 12.5), sm(PLATE_F, plateU, 'plate')); plate.renderOrder = -2; face.add(plate);
  const dialU = U({ uColor: C(), uHot: C(), uGold: C(), uR1: DIAL.r1, uR2: DIAL.r2, uN: DIAL.n, uMajor: DIAL.major, uSpin: 0, uGlow: 1, uStrength: 1 });
  const dial = new THREE.Mesh(new THREE.RingGeometry(DIAL.r1 - 0.05, DIAL.r2 + 0.05, lite ? 160 : 320, 1), sm(DIAL_F, dialU, 'dial')); dial.renderOrder = -1; face.add(dial);
  const glyphU = [];
  [['XII', 0], ['III', -TAU / 4], ['VI', TAU / 2], ['IX', TAU / 4]].forEach(([s, a]) => {
    const u = U({ uMap: tex(glyphCanvas(s)), uColor: C(), uStrength: 1 }); glyphU.push(u);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), sm(GLYPH_F, u, 'glyph'));
    m.position.set(-Math.sin(a) * 4.45, Math.cos(a) * 4.45, 0.01); m.renderOrder = -1; face.add(m);
  });
  // hands: the visitor's own time
  const handU = [];
  const hand = (len, wid, tail, gold) => {
    const g = new THREE.PlaneGeometry(wid, len + tail); g.translate(0, (len - tail) / 2, 0.02);
    const u = U({ uColor: C(), uStrength: 1 }); u.gold = gold; handU.push(u);
    const m = new THREE.Mesh(g, sm(LINE_F, u, 'hand', { vertexShader: LINE_V })); m.renderOrder = -1; face.add(m); return m;
  };
  const hHour = hand(2.2, 0.07, 0.2, false), hMin = hand(3.2, 0.045, 0.3, false), hSec = hand(3.45, 0.022, 0.6, true);
  const setHands = () => {
    const d = new Date(); const s = d.getSeconds() + d.getMilliseconds() / 1000; const m = d.getMinutes() + s / 60; const h = (d.getHours() % 12) + m / 60;
    hSec.rotation.z = -s / 60 * TAU; hMin.rotation.z = -m / 60 * TAU; hHour.rotation.z = -h / 12 * TAU;
  };

  // the figure: writes depth, so the tape and orbits pass behind it
  const figU = U({ uMap: null, uTime: 0, uBurst: 0 });
  const figMat = new THREE.ShaderMaterial({ vertexShader: UV_V, fragmentShader: FIGURE_F, uniforms: figU, transparent: true, depthWrite: true });
  const figW = FIG_H * FIG_AR;
  const fig = new THREE.Mesh(new THREE.PlaneGeometry(figW, FIG_H), figMat); fig.position.set(0, FIG_Y + FIG_H / 2, 0); fig.visible = false; scene.add(fig);
  const rimU = U({ uMap: null, uColor: C(), uStrength: 1, uSpread: 1 / 1.14 });
  const rim = new THREE.Mesh(new THREE.PlaneGeometry(figW * 1.14, FIG_H * 1.14), sm(RIM_F, rimU, 'rim'));
  rim.position.set(0, FIG_Y + FIG_H / 2, -0.4); rim.renderOrder = -1; rim.visible = false; scene.add(rim);
  new THREE.TextureLoader().load(figure, (t) => { tex(t); figU.uMap.value = t; rimU.uMap.value = t; fig.visible = rim.visible = true; draw(); });

  // the seal tape around it, and its glow
  const tapeTex = tex(tapeCanvas()); tapeTex.wrapS = THREE.RepeatWrapping;
  const tapeU = U({ uMap: tapeTex, uOff: 0, uStrength: 1 });
  const tape = new THREE.Group(); tape.position.set(0, -0.75, 0); tape.rotation.set(0.28, 0, -0.12); scene.add(tape);
  const tapeMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.42, 160, 1, true), new THREE.ShaderMaterial({ vertexShader: UV_V, fragmentShader: TAPE_F, uniforms: tapeU, side: THREE.DoubleSide }));
  tapeMesh.renderOrder = 2; tape.add(tapeMesh);
  const tapeGlowU = U({ uColor: C(), uStrength: 1 });
  const tg = new THREE.Mesh(new THREE.CylinderGeometry(2.32, 2.32, 1.3, 160, 1, true), sm(TAPE_GLOW_F, tapeGlowU, 'tapeglow')); tg.renderOrder = 3; tape.add(tg);
  document.fonts?.ready.then(() => { tapeU.uMap.value.image = tapeCanvas(); tapeU.uMap.value.needsUpdate = true; draw(); });

  // two gold orbits crossing the figure
  const orbits = [{ r: 3.2, y: -0.2, rot: [-1.28, 0.1, 0.22], v: 0.05 }, { r: 4.4, y: 0.9, rot: [-1.36, -0.08, -0.16], v: -0.035 }].map((o) => {
    const u = U({ uColor: C(), uHot: C(), uR: o.r, uHead: 0.1, uStrength: 1 });
    const m = new THREE.Mesh(new THREE.RingGeometry(o.r - 0.3, o.r + 0.3, lite ? 160 : 320, 1), sm(ORBIT_F, u, 'orbit', { extra: { depthTest: true } }));
    m.position.y = o.y; m.rotation.set(...o.rot); m.renderOrder = 4; scene.add(m);
    return { ...o, u };
  });

  // panes onto other eras
  const paneU = []; const lineU = [];
  const panes = PANES.map((p) => {
    const g = new THREE.Group(); scene.add(g);
    const pts = paneShape(p.seed);
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts));
    const pos = geo.attributes.position; const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 1.45) / 2.9, (pos.getY(i) + 1.45) / 2.9); // square pictures: crop, never stretch
    geo.scale(p.s, p.s, 1);
    const u = U({ uMap: tex(drawEra(p.era, p.seed)), uTint: C(), uPaper: C(), uTime: 0, uSeed: p.seed * 0.137, uStrength: 0.92, uDay: 0 }); u.uTime = time; paneU.push(u);
    new THREE.TextureLoader().load(eraUrl(p.era), (t) => { tex(t); u.uMap.value = t; draw(); }); // the drawing stands in until the picture arrives
    const m = new THREE.Mesh(geo, sm(PANE_F, u, 'pane', { glow: false })); g.add(m);
    const loop = pts.map((v) => new THREE.Vector3(v.x * p.s, v.y * p.s, 0)); loop.push(loop[0].clone());
    const lg = new THREE.BufferGeometry().setFromPoints(loop);
    const lu = U({ uColor: C(), uStrength: 1 }); lineU.push(lu);
    const edge = new THREE.Line(lg, sm(LINE_F, lu, 'edge', { vertexShader: LINE_V })); edge.position.z = 0.01; g.add(edge);
    const back = new THREE.Line(lg, sm(LINE_F, U({ uColor: lu.uColor.value, uStrength: 0.35 }), 'edgeback', { vertexShader: LINE_V })); back.position.set(0.07, -0.06, -0.1); g.add(back);
    return { p, g };
  });

  // embers rising from the figure, dust drifting everywhere
  let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const points = (count, at, uniforms, role) => {
    const pos = new Float32Array(count * 3); const sd = new Float32Array(count);
    for (let i = 0; i < count; i++) { pos.set(at(), i * 3); sd[i] = rnd(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    const u = { ...U({ uSize: uniforms.size, uRise: uniforms.rise, uColor: C(), uStrength: 1 }), uTime: time };
    const pts = new THREE.Points(g, sm(MOTE_F, u, role, { vertexShader: MOTE_V })); pts.renderOrder = 6; scene.add(pts); return u;
  };
  const emberU = points(lite ? 40 : 110, () => [(rnd() - 0.5) * 5.5, FIG_Y + 0.4 + rnd() * 1.5, (rnd() - 0.5) * 2.5], { size: 4.5, rise: 6.5 }, 'ember');
  const dustU = points(lite ? 70 : 200, () => [(rnd() - 0.5) * 15, (rnd() - 0.5) * 9, -3 + rnd() * 5], { size: 3.2, rise: 0 }, 'dust');

  // mist over the feet, drawn last
  const mistU = { ...U({ uColor: C(), uLight: C(), uWisp: 1 }), uTime: time };
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(34, 4.2), new THREE.ShaderMaterial({ vertexShader: UV_V, fragmentShader: MIST_F, uniforms: mistU, transparent: true, depthWrite: false, depthTest: false }));
  mist.position.set(0, FIG_Y + 0.35, 1.2); mist.renderOrder = 10; scene.add(mist);

  let w = 0, h = 0, k = 1;
  // the cinematic pass, dark theme only
  let composer = null;
  const cinema = () => !lite && !isDay();
  const buildComposer = () => {
    composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new BloomEffect({ intensity: 0.95, luminanceThreshold: 0.5, luminanceSmoothing: 0.3, mipmapBlur: true, radius: 0.7 });
    const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false }); grain.blendMode.opacity.value = 0.22;
    composer.addPass(new EffectPass(camera, bloom, grain));
    composer.addPass(new EffectPass(camera, new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.0011, 0.0007), radialModulation: true, modulationOffset: 0.3 })));
    if (w && h) composer.setSize(w, h, false);
  };
  const draw = () => {
    if (!cinema()) { renderer.render(scene, camera); return; }
    if (!composer) buildComposer();
    composer.render();
  };

  const paint = () => {
    const day = isDay();
    scene.background = cinema() ? token('--bg') : null; // the cinematic pass needs an opaque frame
    const ink = token('--ink'), ink2 = token('--ink-2'), tint = token('--tint'), gold = token('--accent'), bg = token('--bg');
    const line = day ? ink2 : tint;
    mats.forEach(({ m, glow: g }) => { m.blending = day || !g ? THREE.NormalBlending : THREE.AdditiveBlending; m.needsUpdate = true; });
    glowU.uColor.value.copy(day ? new THREE.Color(1, 1, 1) : tint.clone().lerp(new THREE.Color(1, 1, 1), 0.55)); glowU.uGold.value.copy(gold); glowU.uStrength.value = day ? 0.8 : 0.95;
    plateU.uColor.value.copy(line); plateU.uGold.value.copy(gold); plateU.uStrength.value = day ? 0.5 : 0.55;
    dialU.uColor.value.copy(line); dialU.uHot.value.copy(ink); dialU.uGold.value.copy(gold); dialU.uGlow.value = day ? 0 : 1; dialU.uStrength.value = day ? 0.6 : 0.75;
    glyphU.forEach((u) => { u.uColor.value.copy(gold); u.uStrength.value = 0.95; });
    handU.forEach((u) => { u.uColor.value.copy(u.gold ? gold : ink); u.uStrength.value = u.gold ? 0.9 : day ? 0.55 : 0.45; });
    rimU.uColor.value.copy(new THREE.Color(1, 1, 1).lerp(tint, 0.25)); rimU.uStrength.value = day ? 0 : 0.85;
    tapeGlowU.uColor.value.copy(gold); tapeGlowU.uStrength.value = day ? 0 : 1;
    orbits.forEach(({ u }) => { u.uColor.value.copy(day ? gold.clone().lerp(ink, 0.25) : gold); u.uHot.value.copy(day ? gold.clone().lerp(ink, 0.45) : new THREE.Color(1, 1, 1)); u.uStrength.value = day ? 0.75 : 0.85; });
    paneU.forEach((u) => { u.uTint.value.copy(day ? ink : tint.clone().lerp(new THREE.Color(1, 1, 1), 0.5)); u.uPaper.value.copy(token('--surface')); u.uDay.value = day ? 1 : 0; u.uStrength.value = day ? 0.92 : 0.78; });
    lineU.forEach((u) => { u.uColor.value.copy(day ? ink : new THREE.Color(1, 1, 1)); u.uStrength.value = day ? 0.8 : 0.85; });
    emberU.uColor.value.copy(gold); emberU.uStrength.value = 1;
    dustU.uColor.value.copy(day ? ink2 : ink); dustU.uStrength.value = day ? 0.45 : 0.6;
    mistU.uColor.value.copy(bg); mistU.uLight.value.copy(day ? new THREE.Color(1, 1, 1) : tint); mistU.uWisp.value = day ? 0.6 : 0.5;
    tapeU.uMap.value.image = tapeCanvas(); tapeU.uMap.value.needsUpdate = true;
  };
  paint();

  const CAM_Y = 0.7, LOOK_Y = 0.45;
  const frame = () => {
    camera.fov = 30;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); const asp = w / h;
    k = THREE.MathUtils.clamp(asp / 1.7, 0.55, 1);
    panes.forEach(({ p, g }) => { g.position.set(p.p[0] * k, p.p[1], p.p[2]); g.rotation.set(...p.r); g.scale.setScalar(0.75 + 0.25 * k); });
    const d = Math.max(16, Math.max(3.4, 5.8 * k) / (half * asp), 4.3 / half);
    camera.position.set(0, CAM_Y, d); camera.lookAt(0, LOOK_Y, 0); camera.updateProjectionMatrix();
  };
  const resize = () => { w = el.clientWidth; h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); composer?.setSize(w, h, false); camera.aspect = w / h; frame(); draw(); };
  const ro = new ResizeObserver(resize); ro.observe(el);

  // motion: the camera drifts toward the pointer (the layers part), panes float, the tape and the
  // orbits run, the dial turns, the hands keep time, a glitch tears the figure now and then
  let px = 0, py = 0, lx = 0, ly = 0, loop = null;
  const onMove = (e) => { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; };
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const pose = (t) => {
    time.value = t; figU.uTime.value = t;
    const c = t % 3.4; figU.uBurst.value = t > 0 && (c < 0.22 || (c > 0.4 && c < 0.5)) ? 1 : 0;
    tapeU.uOff.value = (t * 0.018) % 1;
    orbits.forEach((o) => { o.u.uHead.value = (0.1 + t * o.v + 1) % 1; });
    dialU.uSpin.value = -t / 300;
    panes.forEach(({ p, g }, i) => { g.position.y = p.p[1] + Math.sin(t * 0.5 + i * 1.7) * 0.12; g.rotation.y = p.r[1] + Math.sin(t * 0.23 + i) * 0.08; g.rotation.z = p.r[2] + Math.sin(t * 0.31 + i * 2.1) * 0.03; });
    setHands();
  };
  const start = () => {
    loop?.dispose(); loop = null;
    if (still() || document.documentElement.classList.contains('perf-lite')) { frame(); pose(0); plateU.uPulse.value = 0; draw(); return; }
    loop = createLoop(el, (t, dt) => {
      lx += (px - lx) * Math.min(1, dt * 2.5); ly += (py - ly) * Math.min(1, dt * 2.5);
      camera.position.x = lx * 1.4; camera.position.y = CAM_Y - ly * 0.7; camera.lookAt(0, LOOK_Y, 0);
      pose(t);
      const c = (t % 6) / 6; plateU.uPulse.value = c < 0.8 ? (c / 0.8) * 6.5 : 0;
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
      textures.forEach((t) => t.dispose());
      composer?.dispose(); renderer.dispose(); renderer.forceContextLoss?.(); renderer.domElement.remove();
    },
  };
}
