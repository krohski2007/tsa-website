/**
 * CITADEL — the home hero's object: the TSA headquarters, converging.
 *
 * The castle is a gold hologram with scanlines and slipping bands,
 * cast up by a projector on the map through a cone of light. It assembles from the bottom up,
 * with a faint scaffold in the unassembled areas. Below
 * it, a 3D stack of map layers (contours, grid, dotted rings, radar) settles toward its base,
 * each layer turning on its own. The projector emits a cone of light and drifting sparks.
 *
 * ShaderMaterials write raw token values. Dark theme: additive light and a cinematic pass
 * (bloom, grain) onto the page colour. Day theme: ink and gold on paper. Effects off, reduced
 * motion or perf-lite: the citadel assembled, one still frame. No WebGL: an empty stage.
 */
import * as THREE from 'three';
import { createLoop, pixelRatio, hasWebGL } from './scene-manager.js';
import { onTheme, isDay } from '../utils/theme.js';
import { prefsStore } from '../state/prefs.js';
import { createDress } from './xmas-dress.js';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, NoiseEffect, BlendFunction } from 'postprocessing';

const TAU = Math.PI * 2;
const CSS = () => getComputedStyle(document.documentElement);
const token = (n) => new THREE.Color().setStyle(CSS().getPropertyValue(n).trim(), THREE.LinearSRGBColorSpace);

/* ---------- layout ---------- */
// the castle picture: 1766 x 1349, opaque area x 137..1530, y 80..1089
const IMG = { w: 1766, h: 1349, x0: 137, y0: 80, x1: 1530, y1: 1089 };
const UV0 = new THREE.Vector2(IMG.x0 / IMG.w, 1 - IMG.y1 / IMG.h), UV1 = new THREE.Vector2(IMG.x1 / IMG.w, 1 - IMG.y0 / IMG.h);
const CW = 7.6, CH = CW * (IMG.y1 - IMG.y0) / (IMG.x1 - IMG.x0); // castle size in the world
const FLOOR = -2.6;                                                // the top map layer, where the projector sits
const BASE_Y = -1.6;                                               // the projected castle's foot, floating above it
const PLATES = 4;

/* ---------- shaders ---------- */
const COMMON = /* glsl */`
float aa(float dpx, float w) { return 1.0 - smoothstep(w - 0.5, w + 0.5, dpx); }
float ringLine(float r, float at, float w) { return aa(abs(r - at) / max(fwidth(r), 1e-4), w); }
float gridLine(float v, float w) { float f = abs(fract(v + 0.5) - 0.5); return aa(f / max(fwidth(v), 1e-4), w); }
float angle01(vec2 p) { return fract(atan(p.y, p.x) / 6.2831853 + 1.0); }
`;

/** The reconstruction front reveals the gold projection from the bottom up. */
const CASTLE_V = /* glsl */`varying vec2 L; varying float vY;
void main() { L = uv; vec4 w = modelMatrix * vec4(position, 1.0); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }`;
const CASTLE_F = /* glsl */`
uniform sampler2D uMap; uniform vec3 uGold, uSnow; uniform vec2 uUv0, uUv1; uniform float uTime, uBuild, uScan, uDim, uXmas, uTexel;
varying vec2 L; varying float vY;
${COMMON}
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main() {
  // a projection: now and then a band of it slips sideways
  float band = floor(L.y * 34.0);
  float slip = step(0.94, hash(vec3(band, floor(uTime * 7.0), 1.0)));
  vec2 vL = L + vec2((hash(vec3(band, floor(uTime * 14.0), 2.0)) - 0.5) * 0.035 * slip, 0.0);
  vec2 uv = mix(uUv0, uUv1, vL);
  vec4 tx = texture2D(uMap, uv);
  float body = smoothstep(0.12, 0.88, tx.a);
  // the build front: bottom first, broken up by drifting noise
  float f = fbm(vec3(vL * vec2(5.0, 4.0), uTime * 0.07)) * 0.7 + vL.y * 0.45;
  float d = f - uBuild;
  float built = 1.0 - smoothstep(-0.006, 0.006, d);
  float front = exp(-abs(d) * 45.0) * body;
  float ahead = exp(-max(d, 0.0) * 12.0) * (1.0 - built) * body;
  // scaffold: hatching where nothing is laid yet
  float hatch = gridLine(vL.y * 64.0, 0.55) * 0.55 + gridLine(vL.x * 22.0, 0.5) * 0.3;
  float scaff = body * (1.0 - built) * (0.12 + hatch * 0.28 + ahead * 0.12);
  float scan = exp(-pow((vY - uScan) * 5.0, 2.0));
  float lines = gridLine(vL.y * 80.0, 0.5);
  float energy = clamp(0.48 + lines * 0.16 + scan * 0.12 + front * 0.18, 0.0, 1.0);
  // Christmas: the picture's own light shows through, so arches, windows and the clock read
  float detail = smoothstep(0.12, 0.8, dot(tx.rgb, vec3(0.299, 0.587, 0.114)));
  energy = mix(energy, clamp(0.18 + detail * 0.7 + lines * 0.08 + scan * 0.1 + front * 0.18, 0.0, 1.0), uXmas);
  vec3 gold = mix(uGold * 0.52, uGold, energy);
  vec3 color = mix(gold, mix(vec3(1.0, 0.92, 0.58), uSnow, uXmas), energy * energy * mix(0.68, 0.5, uXmas));
  float alpha = max(body * built, scaff + front * 0.16);
  alpha *= (0.38 + energy * 0.62) * smoothstep(0.0, 0.16, vL.y);
  alpha *= 1.0 - 0.14 * step(0.9, hash(vec3(floor(uTime * 18.0), 3.0, 3.0)));
  // Christmas: snow lies on every edge with open sky above it, thicker on the flats
  float depth = (9.0 + 10.0 * noise(vec3(vL.x * 70.0, 0.0, 0.0))) * uTexel;
  float sky = texture2D(uMap, uv + vec2(0.0, depth)).a;
  float cap = uXmas * body * built * (1.0 - smoothstep(0.12, 0.5, sky)) * smoothstep(0.3, 0.42, vL.y);
  color = mix(color, uSnow, cap * 0.92);
  alpha = max(alpha, cap * 0.95);
  alpha *= uDim;

  if (alpha < 0.01) discard;
  gl_FragColor = vec4(color, alpha);
}`;

const FLAT_V = /* glsl */`varying vec2 vP; varying vec2 vUv; void main() { vP = position.xy; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** A map layer: what it shows depends on uKind. */
const PLATE_F = /* glsl */`
uniform vec3 uLine, uGold; uniform float uKind, uTime, uStrength, uSpin;
varying vec2 vP;
${COMMON}
float terrain(vec2 p) { return sin(p.x * 0.9 + sin(p.y * 0.7) * 1.3) * 0.5 + sin(p.y * 1.1 - p.x * 0.4) * 0.35 + sin(length(p) * 1.4) * 0.4; }
void main() {
  float r = length(vP); float a = angle01(vP);
  float fade = 1.0 - smoothstep(4.6, 6.1, r);
  float fr = max(fwidth(r), 1e-4);
  // every layer: an outer ring with degree ticks
  float frame = ringLine(r, 5.7, 0.42);
  float u = fract(a + uSpin) * 120.0; float tick = aa(abs(fract(u + 0.5) - 0.5) / (fr / (6.2831853 * r) * 120.0), 0.45) * step(5.7, r) * step(r, 5.88);
  float l = 0.0; float g = 0.0;
  if (uKind < 0.5) {            // contours, the castle's footprint ringed in gold
    float h = terrain(vP) * 5.0; l = aa(abs(fract(h + 0.5) - 0.5) / max(fwidth(h), 1e-4), 0.8) * 0.8;
    g = ringLine(r, 1.7, 1.6) + ringLine(r, 1.95, 0.8) * 0.6;
  } else if (uKind < 1.5) {     // survey grid with crosses
    l = max(gridLine(vP.x, 0.7), gridLine(vP.y, 0.7)) * 0.45;
    vec2 c = abs(fract(vP + 0.5) - 0.5) / vec2(fwidth(vP.x), fwidth(vP.y));
    l += (aa(min(c.x, c.y), 1.2) * step(max(c.x, c.y), 6.0)) * 0.8;
  } else if (uKind < 2.5) {     // dotted rings and a dot lattice
    vec2 q = abs(fract(vP * 1.5) - 0.5) / vec2(fwidth(vP.x * 1.5), fwidth(vP.y * 1.5)); l = aa(length(q), 1.4) * 0.6;
    float dots = step(0.5, fract(a * 90.0 + uSpin * 3.0));
    l += (ringLine(r, 2.6, 1.0) + ringLine(r, 3.7, 1.0)) * dots;
    g = ringLine(r, 4.6, 1.2) * step(0.62, fract(a * 6.0 + uSpin));
  } else {                      // radar: rings and a gold sweep
    l = (ringLine(r, 1.2, 0.8) + ringLine(r, 2.4, 0.8) + ringLine(r, 3.6, 0.8) + ringLine(r, 4.8, 0.8)) * 0.7;
    l += max(aa(abs(vP.x) / fwidth(vP.x), 0.6), aa(abs(vP.y) / fwidth(vP.y), 0.6)) * 0.35;
    float sw = fract(uTime * 0.12) ; float d = fract(sw - a); g = exp(-d * 14.0) * step(r, 5.4) * 0.55;
  }
  float alpha = (l * 0.82 + frame * 0.45 + tick * 0.4) * fade;
  vec3 col = mix(uLine, uGold, clamp(g * 1.4 + tick * 0.3, 0.0, 1.0));
  gl_FragColor = vec4(col, clamp((alpha + g * fade) * uStrength, 0.0, 1.0));
}`;

const GLOW_F = /* glsl */`
uniform vec3 uColor, uGold; uniform float uStrength, uTime; varying vec2 vP;
void main() {
  float r = length(vP); float a = atan(vP.y, vP.x);
  float rays = pow(0.5 + 0.5 * sin(a * 9.0 + sin(a * 3.0 + uTime * 0.12) * 2.0), 8.0) * exp(-r * 0.5) * 0.45;
  float core = exp(-r * r * 0.22) * 0.8 + exp(-r * 0.6) * 0.2;
  gl_FragColor = vec4(mix(uColor, uGold, 0.45 * exp(-r * 0.5)), clamp((core + rays) * uStrength, 0.0, 1.0));
}`;

const BEAM_F = /* glsl */`
uniform vec3 uGold; uniform float uStrength, uTime; varying vec2 vUv;
void main() {
  float x = 1.0 - abs(vUv.x - 0.5) * 2.0;
  float pulse = 0.6 + 0.4 * sin(vUv.y * 30.0 - uTime * 4.0);
  float a = (pow(x, 8.0) * 0.8 + pow(x, 60.0)) * smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.8, vUv.y) * pulse;
  gl_FragColor = vec4(uGold, a * uStrength);
}`;

/** The projection: a cone of light from the projector up to the castle, pulses climbing it. */
const CONE_F = /* glsl */`
uniform vec3 uGold, uTint; uniform float uStrength, uTime; varying vec2 vUv;
void main() {
  float u = vUv.x * 6.2831853; float y = vUv.y;
  float ray = pow(0.5 + 0.5 * sin(u * 23.0 + sin(u * 7.0 + uTime * 0.5) * 2.0), 6.0);
  float fade = pow(1.0 - y, 0.85) * smoothstep(0.0, 0.035, y);
  float pulse = exp(-pow((fract(y * 1.5 - uTime * 0.4) - 0.5) * 12.0, 2.0)) * 0.45;
  vec3 col = mix(uTint, uGold, 0.35 + 0.65 * (1.0 - y));
  gl_FragColor = vec4(col, clamp((0.16 + ray * 0.5 + pulse) * fade * uStrength, 0.0, 1.0));
}`;

/** The projector on the top map layer: a lens, rings, ticks. */
const EMIT_F = /* glsl */`
uniform vec3 uGold; uniform float uTime, uStrength; varying vec2 vP;
${COMMON}
void main() {
  float r = length(vP); float a = angle01(vP); float fr = max(fwidth(r), 1e-4);
  float rings = ringLine(r, 0.3, 1.6) + ringLine(r, 0.5, 1.0) * step(0.5, fract(a * 24.0 + uTime * 0.2)) + ringLine(r, 0.95, 0.8) * 0.6;
  float u = fract(a - uTime * 0.05) * 36.0; float tick = aa(abs(fract(u + 0.5) - 0.5) / (fr / (6.2831853 * r) * 36.0), 0.9) * step(0.68, r) * step(r, 0.82);
  float core = exp(-r * r * 50.0) * 1.4 + exp(-r * 3.0) * 0.25;
  gl_FragColor = vec4(uGold, clamp((rings + tick * 0.8 + core) * uStrength, 0.0, 1.0));
}`;

/** Sparks spiralling in toward the core. */
const SPARK_V = /* glsl */`
uniform float uTime, uSize; uniform vec3 uCore, uSpan; attribute float aSeed, aR, aA, aY; varying float vA;
void main() {
  float k = fract(aSeed * 13.0 + uTime * (0.05 + aSeed * 0.06));
  float r = mix(aR, 0.3, k * k); float a = aA + k * 2.2;
  vec3 c = mix(uCore, vec3((fract(aSeed * 91.7) - 0.5) * uSpan.x, uSpan.y + uSpan.z * (0.25 + 0.65 * fract(aSeed * 57.3)), 0.0), step(0.3, fract(aSeed * 7.1)));
  vec3 p = vec3(c.x + cos(a) * r, mix(aY, c.y, k * k), c.z + sin(a) * r * 0.6);
  vA = sin(k * 3.14159) * (0.5 + aSeed * 0.5);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (14.0 / -mv.z) * (0.5 + aSeed);
  gl_Position = projectionMatrix * mv;
}`;
const SPARK_F = /* glsl */`uniform vec3 uColor; uniform float uStrength; varying float vA;
void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * vA * uStrength); }`;

/**
 * @param {HTMLElement} el  the stage; gets a canvas
 * @param {{ picture: string, still: () => boolean, xmas?: boolean }} opts  picture: URL of the castle (transparent PNG/WebP);
 *   xmas: the Christmas edition, the castle dressed in lights and snow (xmas-dress.js)
 */
export function createCitadel(el, { picture, still = () => false, xmas = false } = {}) {
  if (!hasWebGL()) return { dispose() {} };
  const lite = document.documentElement.classList.contains('perf-lite');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  let dpr = pixelRatio(lite ? 1.25 : 2);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the shaders write raw token values
  renderer.domElement.className = 'core__canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  el.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const mats = []; const textures = [];
  const U = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
  const C = () => new THREE.Color();
  const time = { value: 0 };
  const sm = (fragmentShader, uniforms, o = {}) => {
    const m = new THREE.ShaderMaterial({ vertexShader: o.vertexShader || FLAT_V, fragmentShader, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    mats.push({ m, glow: o.glow !== false }); return m;
  };

  // backlight behind the castle
  const glowU = { ...U({ uColor: C(), uGold: C(), uStrength: 1 }), uTime: time };
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(12, 9), sm(GLOW_F, glowU)); glow.position.set(0, BASE_Y + 0.45, -2.5); glow.renderOrder = -5; scene.add(glow);

  // the map layers, settling toward the castle's foot
  const plateU = [];
  const plates = Array.from({ length: PLATES }, (_, i) => {
    const u = { ...U({ uLine: C(), uGold: C(), uKind: i, uStrength: 1, uSpin: 0 }), uTime: time }; plateU.push(u);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 12.4), sm(PLATE_F, u)); m.rotation.x = -Math.PI / 2; m.renderOrder = -4 + i * 0; scene.add(m);
    return m;
  });
  const beamU = { ...U({ uGold: C(), uStrength: 1 }), uTime: time };
  const beamGeo = new THREE.PlaneGeometry(0.5, 1); beamGeo.translate(0, 0.5, 0);
  const beams = [0, Math.PI / 2].map((ry) => { const b = new THREE.Mesh(beamGeo, sm(BEAM_F, beamU)); b.rotation.y = ry; scene.add(b); return b; });

  // the projector and its cone of light
  const emitU = { ...U({ uGold: C(), uStrength: 1 }), uTime: time };
  const emitter = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), sm(EMIT_F, emitU)); emitter.rotation.x = -Math.PI / 2; emitter.renderOrder = 1; scene.add(emitter);
  const coneU = { ...U({ uGold: C(), uTint: C(), uStrength: 1 }), uTime: time };
  const coneH = BASE_Y + CH * 0.62 - FLOOR;
  const coneGeo = new THREE.CylinderGeometry(CW * 0.5, 0.22, coneH, lite ? 48 : 96, 1, true); coneGeo.translate(0, coneH / 2, 0);
  const cone = new THREE.Mesh(coneGeo, sm(CONE_F, coneU)); cone.renderOrder = 1; scene.add(cone);

  // the castle (its picture arrives later)
  const tileU = { ...U({ uMap: null, uGold: C(), uScan: -9, uBuild: -0.2, uUv0: UV0, uUv1: UV1, uDim: 1, uXmas: xmas ? 1 : 0, uTexel: 1 / IMG.h, uSnow: C() }), uTime: time };
  const castle = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), new THREE.ShaderMaterial({ vertexShader: CASTLE_V, fragmentShader: CASTLE_F, uniforms: tileU, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  castle.position.set(0, BASE_Y + CH / 2, 0); castle.renderOrder = 2; castle.visible = false; scene.add(castle);

  // Christmas: lights along the skyline, swags, a wreath on the clock, a star on the spire
  const dress = xmas ? createDress({ img: IMG, width: CW, height: CH, base: BASE_Y, lite, time }) : null;
  if (dress) { scene.add(dress.group); dress.materials.forEach((m) => mats.push({ m, glow: true })); mats.push({ m: dress.wire, glow: false }); }

  // Sparks around the projected base.
  const SPARKS = lite ? 60 : 180;
  const sg = new THREE.BufferGeometry(); let sd = 5; const r2 = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const sp = new Float32Array(SPARKS * 3), sSeed = new Float32Array(SPARKS), sR = new Float32Array(SPARKS), sA = new Float32Array(SPARKS), sY = new Float32Array(SPARKS);
  for (let i = 0; i < SPARKS; i++) { sSeed[i] = r2(); sR[i] = 4 + r2() * 5; sA[i] = r2() * TAU; sY[i] = BASE_Y - 1 + r2() * (CH + 2); }
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 1)); sg.setAttribute('aR', new THREE.BufferAttribute(sR, 1)); sg.setAttribute('aA', new THREE.BufferAttribute(sA, 1)); sg.setAttribute('aY', new THREE.BufferAttribute(sY, 1));
  const sparkU = { ...U({ uSize: 4.5, uCore: new THREE.Vector3(0, BASE_Y + 0.25, 0), uSpan: new THREE.Vector3(CW * 0.75, BASE_Y, CH), uColor: C(), uStrength: 1 }), uTime: time };
  const sparks = new THREE.Points(sg, sm(SPARK_F, sparkU, { vertexShader: SPARK_V })); sparks.frustumCulled = false; sparks.renderOrder = 5; scene.add(sparks);

  new THREE.TextureLoader().load(picture, (t) => { textures.push(t); tileU.uMap.value = t; castle.visible = true; dress?.dress(t.image); draw(); });

  // cinematic pass, dark theme only
  let w = 0, h = 0, composer = null, bloomOff = false;
  const cinema = () => !lite && !bloomOff && !isDay();
  const draw = () => {
    if (!cinema()) { renderer.render(scene, camera); return; }
    if (!composer) {
      composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
      composer.addPass(new RenderPass(scene, camera));
      const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false }); grain.blendMode.opacity.value = 0.2;
      composer.addPass(new EffectPass(camera, new BloomEffect({ intensity: 1.05, luminanceThreshold: 0.42, luminanceSmoothing: 0.3, mipmapBlur: true, radius: 0.7 }), grain));
      if (w && h) composer.setSize(w, h, false);
    }
    composer.render();
  };

  const paint = () => {
    const day = isDay();
    scene.background = cinema() ? (xmas ? new THREE.Color(0, 0, 0) : token('--bg')) : null;
    renderer.domElement.classList.toggle('core__canvas--screen', !!xmas && !day);
    const ink2 = token('--ink-2'), tint = token('--tint'), gold = token('--projection');
    const line = day ? ink2 : tint;
    mats.forEach(({ m, glow: g }) => { m.blending = day || !g ? THREE.NormalBlending : THREE.AdditiveBlending; m.needsUpdate = true; });
    glowU.uColor.value.copy(day ? new THREE.Color(1, 1, 1) : tint); glowU.uGold.value.copy(gold); glowU.uStrength.value = day ? 0.7 : 0.75;
    plateU.forEach((u, i) => { u.uLine.value.copy(line); u.uGold.value.copy(gold); u.uStrength.value = (day ? 0.36 : 0.48) * (1 - i * 0.14); });
    beamU.uGold.value.copy(gold); beamU.uStrength.value = day ? 0.6 : 0.9;
    tileU.uGold.value.copy(gold); tileU.uSnow.value.copy(token('--roof-snow'));
    emitU.uGold.value.copy(gold); emitU.uStrength.value = day ? 0.9 : 1;
    coneU.uGold.value.copy(gold); coneU.uTint.value.copy(tint); coneU.uStrength.value = (day ? 0.74 : 0.95) * (xmas ? 0.4 : 1);
    sparkU.uColor.value.copy(gold); sparkU.uStrength.value = day ? 0.85 : 1;
    dress?.paint(token, day);
  };
  paint();

  // the layers: spread apart at first, they settle into a tight stack under the castle
  const stack = (settle) => {
    const gap = 0.8 + (1 - settle) * 1.8;
    plates.forEach((m, i) => { m.position.y = FLOOR - i * gap; });
    emitter.position.y = FLOOR + 0.01; cone.position.y = FLOOR;
    const bottom = plates[PLATES - 1].position.y;
    beams.forEach((b) => { b.position.y = bottom; b.scale.y = BASE_Y + CH * 0.25 - bottom; });
  };
  const frame = () => {
    camera.fov = 30;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); const asp = w / h;
    const d = Math.max(13, 5.2 / (half * asp), 3.9 / half);
    camera.position.set(0, d * 0.34, d); camera.lookAt(0, -0.15, 0); camera.updateProjectionMatrix();
  };
  const resize = () => { w = el.clientWidth; h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); composer?.setSize(w, h, false); camera.aspect = w / h; frame(); draw(); };
  const ro = new ResizeObserver(resize); ro.observe(el);

  // adaptive quality: if frames keep running late, render fewer pixels; at the floor, drop the bloom
  let slow = 0, seen = 0;
  const budget = (t, dt) => {
    if (t - t0 < 2.5) return; // the opening frames compile shaders and load the picture
    seen++; if (dt > 0.028) slow++;
    if (seen < 45) return;
    if (slow > seen * 0.6) {
      if (dpr > 1.01) { dpr = Math.max(1, dpr - 0.35); renderer.setPixelRatio(dpr); resize(); }
      else if (cinema()) { bloomOff = true; paint(); }
    }
    slow = 0; seen = 0;
  };

  let px = 0, py = 0, lx = 0, ly = 0, loop = null, t0 = -1;
  const onMove = (e) => { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; };
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const pose = (t, intro) => {
    time.value = t; tileU.uBuild.value = -0.2 + (1 - Math.pow(1 - intro, 3)) * (xmas ? 1.3 : 0.8 + 0.05 * Math.sin(t * 0.35));
    stack(intro);
    plateU.forEach((u, i) => { u.uSpin.value = t * (i % 2 ? -1 : 1) * (0.006 + i * 0.003); });
    plates.forEach((m, i) => { m.rotation.z = t * (i % 2 ? -1 : 1) * 0.02; });
    tileU.uScan.value = BASE_Y - 0.5 + ((t * 0.7) % (CH + 3));
    dress?.pose(tileU.uBuild.value, camera, dpr);
  };
  const start = () => {
    loop?.dispose(); loop = null;
    if (still() || document.documentElement.classList.contains('perf-lite')) { pose(0, 1); tileU.uScan.value = -99; draw(); return; }
    loop = createLoop(el, (t, dt) => {
      if (t0 < 0) t0 = t;
      const intro = Math.min(1, (t - t0) / 3.4);
      lx += (px - lx) * Math.min(1, dt * 2.5); ly += (py - ly) * Math.min(1, dt * 2.5);
      const base = camera.position.length();
      camera.position.x = lx * 2.2; camera.position.y = base * 0.33 - ly * 1.2; camera.lookAt(0, -0.15, 0);
      pose(t, intro);
      draw();
      budget(t, dt);
    }, { fps: 50 });
  };
  if (fine) addEventListener('pointermove', onMove, { passive: true });
  start();
  const offTheme = onTheme(() => { paint(); draw(); });
  const offPrefs = prefsStore.subscribe(() => start());
  // the page can switch to perf-lite after a slow-frame probe: settle into the still frame at once
  const perfWatch = new MutationObserver(() => { if (loop && document.documentElement.classList.contains('perf-lite')) start(); });
  perfWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  return {
    dispose() {
      loop?.dispose(); ro.disconnect(); offTheme(); offPrefs(); perfWatch.disconnect();
      removeEventListener('pointermove', onMove);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
      textures.forEach((t) => t.dispose());
      composer?.dispose(); renderer.dispose(); renderer.forceContextLoss?.(); renderer.domElement.remove();
    },
  };
}
