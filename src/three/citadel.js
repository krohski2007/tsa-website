/**
 * CITADEL — the home hero's object: the TSA headquarters, converging.
 *
 * The castle (the old HQ picture, used only as a silhouette) is pure void black with a gold rim.
 * It is cut into tiles that fly in from all around and lock into place when the page opens;
 * afterwards a few tiles keep drifting loose and returning, flashing gold as they lock. Below
 * it, a 3D stack of map layers (contours, grid, dotted rings, radar) settles toward its base,
 * each layer turning on its own. Gold GFX: a seal ring over the clock face, a beam through the
 * layers, an orbit with a comet, sparks spiralling inward to the core, a backlight.
 *
 * ShaderMaterials write raw token values. Dark theme: additive light and a cinematic pass
 * (bloom, grain) onto the page colour. Day theme: ink and gold on paper. Effects off, reduced
 * motion or perf-lite: the citadel assembled, one still frame. No WebGL: an empty stage.
 */
import * as THREE from 'three';
import { createLoop, pixelRatio, hasWebGL } from './scene-manager.js';
import { onTheme, isDay } from '../utils/theme.js';
import { prefsStore } from '../state/prefs.js';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, NoiseEffect, BlendFunction } from 'postprocessing';

const TAU = Math.PI * 2;
const CSS = () => getComputedStyle(document.documentElement);
const token = (n) => new THREE.Color().setStyle(CSS().getPropertyValue(n).trim(), THREE.LinearSRGBColorSpace);

/* ---------- layout ---------- */
// the castle picture: 1766 x 1349, opaque area x 137..1530, y 80..1089
const IMG = { w: 1766, h: 1349, x0: 137, y0: 80, x1: 1530, y1: 1089 };
const UV0 = new THREE.Vector2(IMG.x0 / IMG.w, 1 - IMG.y1 / IMG.h), UV1 = new THREE.Vector2(IMG.x1 / IMG.w, 1 - IMG.y0 / IMG.h);
const CW = 7.6, CH = CW * (IMG.y1 - IMG.y0) / (IMG.x1 - IMG.x0); // castle size in the world
const BASE_Y = -2.35;                                              // where its foot stands
const COLS = 18, ROWS = 13;
const CLOCK = new THREE.Vector3(CW * (0.539 - 0.5), BASE_Y + CH * (1 - 0.327), 0.05); // the clock face
const PLATES = 4;

/* ---------- shaders ---------- */
const COMMON = /* glsl */`
float aa(float dpx, float w) { return 1.0 - smoothstep(w - 0.5, w + 0.5, dpx); }
float ringLine(float r, float at, float w) { return aa(abs(r - at) / max(fwidth(r), 1e-4), w); }
float gridLine(float v, float w) { float f = abs(fract(v + 0.5) - 0.5); return aa(f / max(fwidth(v), 1e-4), w); }
float angle01(vec2 p) { return fract(atan(p.y, p.x) / 6.2831853 + 1.0); }
`;

/** Castle tiles: each samples its own piece of the picture; position = home + scatter * looseness. */
const TILE_V = /* glsl */`
attribute vec2 aCell; attribute vec3 aScatter; attribute float aSpin, aPhase, aDelay, aLoop;
uniform float uTime, uIntro, uCycle, uLoopT, uGhost; uniform vec2 uGrid, uSize, uUv0, uUv1; uniform float uBase;
varying vec2 vUv, vLocal; varying float vLoose, vFlash, vY, vFade;
float ease(float x) { return 1.0 - pow(1.0 - clamp(x, 0.0, 1.0), 3.0); }
void main() {
  // the opening: tiles converge, staggered
  float intro = 1.0 - ease((uIntro * 1.8 - aDelay) / 0.8);
  // then it never finishes: tiles keep crumbling away and being laid back on
  float k = fract(aPhase + uLoopT / uCycle); float live = aLoop * step(0.999, uIntro);
  float inc = 1.0 - ease(k / 0.24);                    // flying in
  float out_ = smoothstep(0.8, 0.97, k);               // crumbling off
  float s = max(intro, live * max(inc * step(k, 0.24), out_ * 0.18));
  vFade = 1.0 - live * (out_ + (1.0 - smoothstep(0.0, 0.07, k)) * 0.8);
  if (uGhost > 0.5) { s = 0.0; vFade = 1.0; }
  vec3 p = position; float a = aSpin * s; p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy;
  vec3 home = vec3((aCell.x + 0.5) * uSize.x - uGrid.x * uSize.x * 0.5, uBase + (aCell.y + 0.5) * uSize.y, 0.0);
  vec3 w = home + p + aScatter * s * s * mix(0.4, 1.0, step(0.001, intro)); // after the opening, pieces come from closer by
  vLocal = uv; vUv = mix(uUv0, uUv1, (aCell + uv) / uGrid); vLoose = s; vY = w.y;
  vFlash = live * exp(-abs(k - 0.24) * 30.0) + exp(-abs(uIntro * 1.8 - aDelay - 0.8) * 9.0) * (1.0 - step(0.999, uIntro));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(w, 1.0);
}`;
const TILE_F = /* glsl */`
uniform sampler2D uMap; uniform vec3 uVoid, uGold; uniform vec2 uTexel; uniform float uScan, uRim, uGhost;
varying vec2 vUv, vLocal; varying float vLoose, vFlash, vY, vFade;
float A(vec2 p) { vec2 q = step(vec2(0.0), p) * step(p, vec2(1.0)); return texture2D(uMap, p).a * q.x * q.y; }
void main() {
  float a = A(vUv); float hi = 0.0; float lo = 1.0;
  for (int i = 0; i < 8; i++) { float t = float(i) * 0.785398; float n = A(vUv + vec2(cos(t), sin(t)) * uTexel * 3.2); hi = max(hi, n); lo = min(lo, n); }
  float rim = clamp(max(hi - a, a - lo) * 2.6, 0.0, 1.0) * uRim;
  vec2 e = min(vLocal, 1.0 - vLocal); float border = 1.0 - smoothstep(0.0, 0.05, min(e.x, e.y));
  float loose = step(0.002, vLoose);
  float body = smoothstep(0.25, 0.6, a);
  if (uGhost > 0.5) { // the scaffold: where a tile is missing, its outline still shows
    float g = (border * 0.55 + rim * 0.5) * step(0.05, max(a, hi));
    if (g < 0.02) discard; gl_FragColor = vec4(uGold, g * 0.4); return;
  }
  if (body < 0.01 && rim < 0.03 && (border * loose) < 0.01) discard;
  float scan = exp(-pow((vY - uScan) * 5.0, 2.0)) * body * 0.45;
  vec3 col = mix(uVoid, uGold, clamp(rim + scan, 0.0, 1.0));
  float edge = border * (loose * 0.8 + vFlash);
  col = mix(col, uGold, clamp(edge, 0.0, 1.0));
  float alpha = max(max(body, rim), edge * step(0.02, a + loose));
  gl_FragColor = vec4(col, clamp(alpha * (1.0 - 0.35 * vLoose) * vFade, 0.0, 1.0));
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
  float frame = ringLine(r, 5.7, 1.0) + ringLine(r, 5.95, 0.8) * 0.5;
  float u = fract(a + uSpin) * 120.0; float tick = aa(abs(fract(u + 0.5) - 0.5) / (fr / (6.2831853 * r) * 120.0), 0.9) * step(5.7, r) * step(r, 5.95);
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
  float alpha = (l + frame * 0.9 + tick * 0.8) * fade;
  vec3 col = mix(uLine, uGold, clamp(g * 1.4 + tick * 0.3, 0.0, 1.0));
  gl_FragColor = vec4(col, clamp((alpha + g * fade) * uStrength, 0.0, 1.0));
}`;

/** The seal over the clock face: gold ring, ticks, a hand. */
const SEAL_F = /* glsl */`
uniform vec3 uGold; uniform float uTime, uStrength; varying vec2 vP;
${COMMON}
void main() {
  float r = length(vP); float a = angle01(vP); float fr = max(fwidth(r), 1e-4);
  float rings = ringLine(r, 0.62, 1.6) + ringLine(r, 0.74, 1.0) * 0.8 + ringLine(r, 0.92, 0.8) * step(0.5, fract(a * 48.0 - uTime * 0.05));
  float u = fract(a - uTime * 0.02) * 60.0; float tick = aa(abs(fract(u + 0.5) - 0.5) / (fr / (6.2831853 * r) * 60.0), 0.9) * step(0.47, r) * step(r, 0.6);
  float h = angle01(vec2(-vP.y, vP.x)); float hand = aa(abs(fract(h - uTime * 0.05 + 0.5) - 0.5) * 6.2831853 * r / fr, 1.2) * step(r, 0.55) * step(0.06, r);
  float core = exp(-r * r * 60.0);
  gl_FragColor = vec4(uGold, clamp((rings + tick * 0.9 + hand + core) * uStrength, 0.0, 1.0));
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

const ORBIT_F = /* glsl */`
uniform vec3 uColor, uHot; uniform float uR, uHead, uStrength; varying vec2 vP;
${COMMON}
void main() {
  float r = length(vP); float a = angle01(vP); float fr = max(fwidth(r), 1e-4);
  float line = ringLine(r, uR, 0.9); float behind = fract(uHead - a);
  float comet = exp(-behind * 7.0) * line * 1.4 + exp(-behind * 160.0) * aa(abs(r - uR) / fr, 2.8);
  gl_FragColor = vec4(mix(uColor, uHot, clamp(comet, 0.0, 1.0)), clamp((line * 0.35 * step(0.4, fract(a * 120.0)) + comet) * uStrength, 0.0, 1.0));
}`;

/** Sparks spiralling in toward the core. */
const SPARK_V = /* glsl */`
uniform float uTime, uSize; uniform vec3 uCore; attribute float aSeed, aR, aA, aY; varying float vA;
void main() {
  float k = fract(aSeed * 13.0 + uTime * (0.05 + aSeed * 0.06));
  float r = mix(aR, 0.3, k * k); float a = aA + k * 2.2;
  vec3 p = vec3(uCore.x + cos(a) * r, mix(aY, uCore.y, k * k), uCore.z + sin(a) * r * 0.6);
  vA = sin(k * 3.14159) * (0.5 + aSeed * 0.5);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (14.0 / -mv.z) * (0.5 + aSeed);
  gl_Position = projectionMatrix * mv;
}`;
const SPARK_F = /* glsl */`uniform vec3 uColor; uniform float uStrength; varying float vA;
void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * vA * uStrength); }`;

/**
 * @param {HTMLElement} el  the stage; gets a canvas
 * @param {{ picture: string, still: () => boolean }} opts  picture: URL of the castle (transparent PNG/WebP)
 */
export function createCitadel(el, { picture, still = () => false } = {}) {
  if (!hasWebGL()) return { dispose() {} };
  const lite = document.documentElement.classList.contains('perf-lite');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatio(lite ? 1.25 : 2));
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
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(18, 14), sm(GLOW_F, glowU)); glow.position.set(0, CLOCK.y - 0.8, -2.5); glow.renderOrder = -5; scene.add(glow);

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

  // the castle tiles (built once the picture arrives)
  const tileU = { ...U({ uMap: null, uVoid: C(), uGold: C(), uTexel: new THREE.Vector2(1 / IMG.w, 1 / IMG.h), uScan: -9, uRim: 1, uIntro: 0, uCycle: 9, uLoopT: 0, uGhost: 0,
    uGrid: new THREE.Vector2(COLS, ROWS), uSize: new THREE.Vector2(CW / COLS, CH / ROWS), uUv0: UV0, uUv1: UV1, uBase: BASE_Y }), uTime: time };
  const tileMat = new THREE.ShaderMaterial({ vertexShader: TILE_V, fragmentShader: TILE_F, uniforms: tileU, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  let tiles = null;
  const buildTiles = (image) => {
    // which cells hold any castle at all
    const probe = document.createElement('canvas'); probe.width = COLS * 6; probe.height = ROWS * 6;
    const px = probe.getContext('2d', { willReadFrequently: true });
    px.drawImage(image, IMG.x0, IMG.y0, IMG.x1 - IMG.x0, IMG.y1 - IMG.y0, 0, 0, probe.width, probe.height);
    const data = px.getImageData(0, 0, probe.width, probe.height).data;
    const cells = [];
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      let on = 0; for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) on = Math.max(on, data[(((ROWS - 1 - row) * 6 + y) * probe.width + col * 6 + x) * 4 + 3]);
      if (on > 20) cells.push([col, row]);
    }
    let s = 11; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const n = cells.length; const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(CW / COLS * 1.002, CH / ROWS * 1.002));
    const cell = new Float32Array(n * 2), sc = new Float32Array(n * 3), spin = new Float32Array(n), ph = new Float32Array(n), dl = new Float32Array(n), lp = new Float32Array(n);
    cells.forEach(([c, w], i) => {
      cell.set([c, w], i * 2);
      const ang = r() * TAU, dist = 5 + r() * 7;
      sc.set([Math.cos(ang) * dist, (r() - 0.35) * 6, Math.sin(ang) * dist * 0.8 + 2], i * 3);
      spin[i] = (r() - 0.5) * 6; ph[i] = 0.25 + r() * 0.55; dl[i] = r() * 0.6 + (1 - w / ROWS) * 0.4; lp[i] = r() < 0.12 + 0.24 * (w / ROWS) ? 1 : 0; // the spires stay most unfinished
    });
    const A = (arr, k) => new THREE.InstancedBufferAttribute(arr, k);
    g.setAttribute('aCell', A(cell, 2)); g.setAttribute('aScatter', A(sc, 3)); g.setAttribute('aSpin', A(spin, 1)); g.setAttribute('aPhase', A(ph, 1)); g.setAttribute('aDelay', A(dl, 1)); g.setAttribute('aLoop', A(lp, 1));
    g.instanceCount = n;
    tiles = new THREE.Mesh(g, tileMat); tiles.frustumCulled = false; tiles.renderOrder = 2; scene.add(tiles);
    const ghostMat = tileMat.clone(); ghostMat.uniforms = { ...tileU, uGhost: { value: 1 } }; mats.push({ m: ghostMat, glow: true });
    const ghost = new THREE.Mesh(g, ghostMat); ghost.frustumCulled = false; ghost.renderOrder = 1; ghost.position.z = -0.02; scene.add(ghost);
    paint();
  };

  // gold GFX: the seal on the clock face, an orbit, sparks
  const sealU = { ...U({ uGold: C(), uStrength: 1 }), uTime: time };
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), sm(SEAL_F, sealU)); seal.position.copy(CLOCK); seal.position.z = 0.1; seal.renderOrder = 4; scene.add(seal);
  const orbitU = U({ uColor: C(), uHot: C(), uR: 5.0, uHead: 0, uStrength: 1 });
  const orbit = new THREE.Mesh(new THREE.RingGeometry(4.7, 5.3, lite ? 160 : 320, 1), sm(ORBIT_F, orbitU)); orbit.position.y = BASE_Y + CH * 0.42; orbit.rotation.set(-Math.PI / 2 + 0.2, 0, 0.12); orbit.renderOrder = 3; scene.add(orbit);
  const SPARKS = lite ? 60 : 180;
  const sg = new THREE.BufferGeometry(); let sd = 5; const r2 = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const sp = new Float32Array(SPARKS * 3), sSeed = new Float32Array(SPARKS), sR = new Float32Array(SPARKS), sA = new Float32Array(SPARKS), sY = new Float32Array(SPARKS);
  for (let i = 0; i < SPARKS; i++) { sSeed[i] = r2(); sR[i] = 4 + r2() * 5; sA[i] = r2() * TAU; sY[i] = BASE_Y - 1 + r2() * (CH + 2); }
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 1)); sg.setAttribute('aR', new THREE.BufferAttribute(sR, 1)); sg.setAttribute('aA', new THREE.BufferAttribute(sA, 1)); sg.setAttribute('aY', new THREE.BufferAttribute(sY, 1));
  const sparkU = { ...U({ uSize: 4.5, uCore: CLOCK.clone(), uColor: C(), uStrength: 1 }), uTime: time };
  const sparks = new THREE.Points(sg, sm(SPARK_F, sparkU, { vertexShader: SPARK_V })); sparks.frustumCulled = false; sparks.renderOrder = 5; scene.add(sparks);

  new THREE.TextureLoader().load(picture, (t) => { textures.push(t); tileU.uMap.value = t; buildTiles(t.image); draw(); });

  // cinematic pass, dark theme only
  let w = 0, h = 0, composer = null;
  const cinema = () => !lite && !isDay();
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
    scene.background = cinema() ? token('--bg') : null;
    const ink = token('--ink'), ink2 = token('--ink-2'), tint = token('--tint'), gold = token('--accent'), voidC = token('--void');
    const line = day ? ink2 : tint;
    mats.forEach(({ m, glow: g }) => { m.blending = day || !g ? THREE.NormalBlending : THREE.AdditiveBlending; m.needsUpdate = true; });
    glowU.uColor.value.copy(day ? new THREE.Color(1, 1, 1) : tint); glowU.uGold.value.copy(gold); glowU.uStrength.value = day ? 0.7 : 0.75;
    plateU.forEach((u, i) => { u.uLine.value.copy(line); u.uGold.value.copy(gold); u.uStrength.value = (day ? 0.5 : 0.55) * (1 - i * 0.14); });
    beamU.uGold.value.copy(gold); beamU.uStrength.value = day ? 0.6 : 0.9;
    tileU.uVoid.value.copy(voidC); tileU.uGold.value.copy(gold);
    sealU.uGold.value.copy(gold); sealU.uStrength.value = 1;
    orbitU.uColor.value.copy(day ? gold.clone().lerp(ink, 0.3) : gold); orbitU.uHot.value.copy(day ? ink : new THREE.Color(1, 1, 1)); orbitU.uStrength.value = day ? 0.7 : 0.85;
    sparkU.uColor.value.copy(gold); sparkU.uStrength.value = day ? 0.85 : 1;
  };
  paint();

  // the layers: spread apart at first, they settle into a tight stack under the castle
  const stack = (settle) => {
    const gap = 0.8 + (1 - settle) * 1.8;
    plates.forEach((m, i) => { m.position.y = BASE_Y - 0.25 - i * gap; });
    const bottom = plates[PLATES - 1].position.y;
    beams.forEach((b) => { b.position.y = bottom; b.scale.y = BASE_Y + CH * 0.25 - bottom; });
  };
  const frame = () => {
    camera.fov = 30;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); const asp = w / h;
    const d = Math.max(13, 5.2 / (half * asp), 3.9 / half);
    camera.position.set(0, d * 0.34, d); camera.lookAt(0, -0.6, 0); camera.updateProjectionMatrix();
  };
  const resize = () => { w = el.clientWidth; h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); composer?.setSize(w, h, false); camera.aspect = w / h; frame(); draw(); };
  const ro = new ResizeObserver(resize); ro.observe(el);

  let px = 0, py = 0, lx = 0, ly = 0, loop = null, t0 = -1;
  const onMove = (e) => { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; };
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const pose = (t, intro) => {
    time.value = t; tileU.uIntro.value = intro;
    stack(intro);
    plateU.forEach((u, i) => { u.uSpin.value = t * (i % 2 ? -1 : 1) * (0.006 + i * 0.003); });
    plates.forEach((m, i) => { m.rotation.z = t * (i % 2 ? -1 : 1) * 0.02; });
    tileU.uScan.value = BASE_Y - 0.5 + ((t * 0.7) % (CH + 3));
    orbitU.uHead.value = (t * 0.045) % 1;
  };
  const start = () => {
    loop?.dispose(); loop = null;
    if (still() || document.documentElement.classList.contains('perf-lite')) { pose(0, 1); tileU.uLoopT.value = 3.2; tileU.uScan.value = -99; draw(); return; }
    loop = createLoop(el, (t, dt) => {
      if (t0 < 0) t0 = t;
      const intro = Math.min(1, (t - t0) / 3.4);
      lx += (px - lx) * Math.min(1, dt * 2.5); ly += (py - ly) * Math.min(1, dt * 2.5);
      const base = camera.position.length();
      camera.position.x = lx * 2.2; camera.position.y = base * 0.33 - ly * 1.2; camera.lookAt(0, -0.6, 0);
      pose(t, intro); tileU.uLoopT.value = Math.max(0, t - t0 - 3.4);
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
