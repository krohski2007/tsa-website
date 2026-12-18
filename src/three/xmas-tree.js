/**
 * The Christmas edition's projection: a holographic fir cast up by the HQ projector.
 * A mist of points lays out the tiers of a fir, two strings of LED bulbs wind up around it,
 * and a star burns on top. The tree turns slowly and assembles from the bottom, like the castle.
 * Colours come from tokens.css (--projection for the body, --led-* for the bulbs).
 */
import * as THREE from 'three';

const TAU = Math.PI * 2;

const TREE_V = /* glsl */`
uniform float uTime, uBuild, uSize, uPix, uBase, uH, uR, uScan;
attribute float aSeed, aKind; attribute vec3 aColor;
varying vec3 vC; varying float vA;
void main() {
  float y01 = (position.y - uBase) / uH;
  float built = smoothstep(0.0, 0.05, uBuild - y01 - aSeed * 0.04);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec4 axis = modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0);
  float depth = clamp((mv.z - axis.z) / max(0.05, uR * (1.0 - y01)), -1.0, 1.0); // +1 faces the viewer
  float led = step(0.5, aKind);
  float front = mix(0.28, 1.0, smoothstep(-1.0, 0.9, depth));
  float tw = mix(0.75 + 0.25 * sin(uTime * 0.9 + aSeed * 31.0), 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * (1.4 + aSeed * 2.6) + aSeed * 57.0), 2.0), led);
  float scan = exp(-pow((position.y - uScan) * 3.0, 2.0)) * (1.0 - led);
  float rim = step(0.2, aKind) * (1.0 - led);
  vA = built * front * (tw + scan * 0.8) * mix(mix(0.5, 0.9, rim), 1.25, led);
  vC = aColor;
  gl_PointSize = uSize * uPix * mix(mix(0.8 + aSeed * 0.8, 1.1 + aSeed * 0.5, rim), 3.3 + aSeed * 0.9, led) * (14.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const TREE_F = /* glsl */`
uniform float uStrength; varying vec3 vC; varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d); a = a * a * 0.55 + smoothstep(0.2, 0.0, d) * 0.7;
  a *= vA * uStrength;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vC, a);
}`;

const STAR_V = /* glsl */`varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const STAR_F = /* glsl */`
uniform vec3 uGold, uWhite; uniform float uTime, uStrength, uBuild; varying vec2 vP;
float ray(vec2 p, float w, float l) { return exp(-abs(p.x) * w) * exp(-abs(p.y) * l); }
void main() {
  vec2 p = vP; float r = length(p);
  vec2 q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * p;
  float pulse = 0.85 + 0.15 * sin(uTime * 1.7);
  float rays = (ray(p, 20.0, 1.7) + ray(p.yx, 20.0, 1.7)) * 1.1 + (ray(q, 26.0, 3.6) + ray(q.yx, 26.0, 3.6)) * 0.55;
  float core = exp(-r * r * 40.0) * 1.6 + exp(-r * 3.2) * 0.45;
  float a = (rays * pulse + core) * uStrength * smoothstep(0.96, 1.0, uBuild);
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(uGold, uWhite, clamp(core, 0.0, 1.0)), clamp(a, 0.0, 1.0));
}`;

/**
 * @param {{ base: number, height: number, radius: number, lite: boolean, time: {value:number} }} o
 */
export function createTree({ base, height: H, radius: R, lite, time }) {
  let sd = 11; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const BODY = lite ? 1400 : 3200; const PER = lite ? 90 : 140; const STRANDS = 2; const RIM = lite ? 50 : 90; const TIERS = 7;
  const n = BODY + PER * STRANDS + RIM * TIERS;
  const pos = new Float32Array(n * 3); const seed = new Float32Array(n); const kind = new Float32Array(n); const col = new Float32Array(n * 3);
  const ledOf = new Int8Array(n).fill(-1);
  // the fir: each tier flares out at its foot and draws in toward the next
  for (let i = 0; i < BODY; i++) {
    const y01 = Math.pow(rnd(), 0.8) * 0.97;
    const tier = (y01 * TIERS) % 1;
    const env = R * (1 - y01) * (0.58 + 0.42 * (1 - tier));
    const r = env * (rnd() < 0.7 ? 0.86 + rnd() * 0.14 : Math.sqrt(rnd()));
    const a = rnd() * TAU;
    pos.set([Math.cos(a) * r, base + y01 * H - tier * 0.12, Math.sin(a) * r], i * 3);
    seed[i] = rnd();
  }
  // two strings of bulbs winding up the tree, colours in turn
  for (let s = 0; s < STRANDS; s++) {
    for (let j = 0; j < PER; j++) {
      const i = BODY + s * PER + j; const t = j / PER;
      const y01 = 0.03 + t * 0.9; const a = t * 6.5 * TAU + s * Math.PI;
      const r = R * (1 - y01) * 0.98 + 0.06;
      pos.set([Math.cos(a) * r, base + y01 * H, Math.sin(a) * r], i * 3);
      seed[i] = rnd(); kind[i] = 1; ledOf[i] = j % 4;
    }
  }
  // the foot of every tier, drawn as a ring of light: it gives the fir its stepped outline
  for (let k = 0; k < TIERS; k++) {
    for (let j = 0; j < RIM; j++) {
      const i = BODY + PER * STRANDS + k * RIM + j; const y01 = k / TIERS + 0.004;
      const a = (j / RIM) * TAU + k * 0.4; const r = R * (1 - y01) * (0.99 + rnd() * 0.04);
      pos.set([Math.cos(a) * r, base + y01 * H - 0.02, Math.sin(a) * r], i * 3);
      seed[i] = rnd(); kind[i] = 0.3;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  const colAttr = new THREE.BufferAttribute(col, 3); g.setAttribute('aColor', colAttr);

  const U = { uTime: time, uBuild: { value: 1 }, uSize: { value: 3.4 }, uPix: { value: 1 }, uBase: { value: base }, uH: { value: H }, uR: { value: R }, uScan: { value: -99 }, uStrength: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ vertexShader: TREE_V, fragmentShader: TREE_F, uniforms: U, transparent: true, depthWrite: false });
  const points = new THREE.Points(g, mat); points.frustumCulled = false; points.renderOrder = 3;

  const SU = { uTime: time, uGold: { value: new THREE.Color() }, uWhite: { value: new THREE.Color(1, 1, 1) }, uStrength: { value: 1 }, uBuild: U.uBuild };
  const starMat = new THREE.ShaderMaterial({ vertexShader: STAR_V, fragmentShader: STAR_F, uniforms: SU, transparent: true, depthWrite: false });
  const star = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), starMat); star.position.set(0, base + H + 0.22, 0); star.renderOrder = 6;

  return {
    points, star, materials: [mat, starMat],
    /** colours from the tokens: body in the projection ink, bulbs in the four LED colours */
    paint(token, day) {
      const body = token('--projection'); const leds = ['--led-r', '--led-g', '--led-i', '--led-w'].map(token);
      for (let i = 0; i < n; i++) { const c = ledOf[i] < 0 ? body : leds[ledOf[i]]; col.set([c.r, c.g, c.b], i * 3); }
      colAttr.needsUpdate = true;
      SU.uGold.value.copy(token('--led-g'));
      U.uStrength.value = day ? 0.95 : 1; SU.uStrength.value = day ? 0.85 : 1;
    },
    pose(t, build, scan, camera, dpr) {
      points.rotation.y = t * 0.22;
      U.uBuild.value = build; U.uScan.value = scan; U.uPix.value = dpr;
      star.quaternion.copy(camera.quaternion);
    },
  };
}
