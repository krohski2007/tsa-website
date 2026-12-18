/**
 * The Christmas edition's HQ: the projected castle, dressed for the season.
 * LED bulbs trace its skyline (found in the picture's alpha), swags of lights hang across the
 * balcony, a wreath rings the clock and a star burns on the tallest spire. The snow on its roofs
 * is drawn by the castle shader itself (citadel.js). Bulbs light up as the build front passes them.
 * Colours come from tokens.css (--led-* for the bulbs, --wreath for the evergreen, --wire).
 */
import * as THREE from 'three';

const TAU = Math.PI * 2;

const DOT_V = /* glsl */`
uniform float uTime, uBuild, uSize, uPix;
attribute float aSeed, aKind, aV; attribute vec3 aColor;
varying vec3 vC; varying float vA, vLed;
void main() {
  float led = step(0.5, aKind);
  float built = smoothstep(0.0, 0.05, uBuild - (0.3 + aV * 0.6) - aSeed * 0.03);
  float tw = mix(0.8 + 0.2 * sin(uTime * 0.7 + aSeed * 40.0), 0.5 + 0.5 * pow(0.5 + 0.5 * sin(uTime * (1.1 + aSeed * 2.2) + aSeed * 61.0), 2.0), led);
  vA = built * tw; vC = aColor; vLed = led;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uSize * uPix * mix(1.2 + aSeed * 0.8, 3.0 + aSeed * 0.8, led) * (14.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const DOT_F = /* glsl */`
uniform float uStrength; varying vec3 vC; varying float vA, vLed;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = mix(smoothstep(0.5, 0.2, d) * 0.8, smoothstep(0.5, 0.0, d) * smoothstep(0.5, 0.0, d) * 0.5 + smoothstep(0.2, 0.05, d), vLed);
  a *= vA * uStrength;
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(vC, vec3(1.0), vLed * smoothstep(0.12, 0.0, d) * 0.6), a);
}`;

const STAR_V = /* glsl */`varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const STAR_F = /* glsl */`
uniform vec3 uGold, uWhite; uniform float uTime, uStrength, uBuild; varying vec2 vP;
float ray(vec2 p, float w, float l) { return exp(-abs(p.x) * w) * exp(-abs(p.y) * l); }
void main() {
  vec2 p = vP; float r = length(p);
  vec2 q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * p;
  float pulse = 0.85 + 0.15 * sin(uTime * 1.7);
  float rays = (ray(p, 24.0, 2.2) + ray(p.yx, 24.0, 2.2)) * 1.1 + (ray(q, 30.0, 4.4) + ray(q.yx, 30.0, 4.4)) * 0.5;
  float core = exp(-r * r * 60.0) * 1.6 + exp(-r * 4.0) * 0.4;
  float a = (rays * pulse + core) * uStrength * smoothstep(0.9, 1.0, uBuild);
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(uGold, uWhite, clamp(core, 0.0, 1.0)), clamp(a, 0.0, 1.0));
}`;

/**
 * @param {{ img: {w:number,h:number,x0:number,y0:number,x1:number,y1:number}, width: number, height: number,
 *   base: number, lite: boolean, time: {value:number} }} o  img: the picture's size and opaque box;
 *   width/height/base: where the castle plane stands in the world
 */
export function createDress({ img, width: CW, height: CH, base, lite, time }) {
  const group = new THREE.Group();
  const toWorld = (px, py) => [((px - img.x0) / (img.x1 - img.x0) - 0.5) * CW, base + (1 - (py - img.y0) / (img.y1 - img.y0)) * CH];
  const v01 = (py) => 1 - (py - img.y0) / (img.y1 - img.y0);

  // the star on the centre spire
  const SU = { uTime: time, uGold: { value: new THREE.Color() }, uWhite: { value: new THREE.Color(1, 1, 1) }, uStrength: { value: 1 }, uBuild: { value: 1 } };
  const starMat = new THREE.ShaderMaterial({ vertexShader: STAR_V, fragmentShader: STAR_F, uniforms: SU, transparent: true, depthWrite: false });
  const star = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), starMat);
  const [sx, sy] = toWorld(878, 84); star.position.set(sx, sy + 0.04, 0.12); star.renderOrder = 6; group.add(star);

  const DU = { uTime: time, uBuild: { value: 1 }, uSize: { value: 3.6 }, uPix: { value: 1 }, uStrength: { value: 1 } };
  const dotMat = new THREE.ShaderMaterial({ vertexShader: DOT_V, fragmentShader: DOT_F, uniforms: DU, transparent: true, depthWrite: false });
  const wireMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false });
  let points = null; let paintDots = () => {};
  let painted = null;

  /** Reads the picture's alpha and lays out the bulbs; call once the picture has loaded. */
  function dress(image) {
    const S = 4; const W = Math.ceil(image.width / S), H = Math.ceil(image.height / S);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(image, 0, 0, W, H);
    let data; try { data = cx.getImageData(0, 0, W, H).data; } catch { return; }
    const A = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : data[(y * W + x) * 4 + 3]);
    let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    const pts = []; // [px, py, kind, colour index (-1 = wreath), seed]

    // the skyline: every opaque pixel with open sky just above it, one bulb every ~34 px
    const GAP = (lite ? 46 : 34) / S; const taken = [];
    for (let y = Math.floor(img.y0 / S); y < 840 / S; y++) {
      for (let x = Math.floor(img.x0 / S); x < img.x1 / S; x++) {
        if (A(x, y) < 140 || A(x, y - 2) > 60) continue;
        if (taken.some(([u, v]) => (u - x) ** 2 + (v - y) ** 2 < GAP * GAP)) continue;
        taken.push([x, y]);
      }
    }
    taken.forEach(([x, y], i) => pts.push([x * S + S / 2, y * S - 3, 1, i % 4, rnd()]));

    // swags of lights across the balcony
    const wires = [];
    const SW = [430, 560, 690, 820, 950, 1080, 1200]; const LEDGE = 872, SAG = 38;
    for (let k = 0; k < SW.length - 1; k++) {
      const line = [];
      for (let j = 0; j <= 16; j++) {
        const u = j / 16; const px = SW[k] + (SW[k + 1] - SW[k]) * u; const py = LEDGE + Math.sin(u * Math.PI) * SAG;
        line.push(new THREE.Vector3(...toWorld(px, py), 0.08));
        if (j % 3 === 1) pts.push([px, py + 4, 1, (k + j) % 4, rnd()]);
      }
      wires.push(line);
    }
    wires.forEach((l) => { const w = new THREE.Line(new THREE.BufferGeometry().setFromPoints(l), wireMat); w.renderOrder = 3; group.add(w); });

    // the wreath around the clock: evergreen needles in a ring, bulbs set in it
    const C = [880, 420], R = 134;
    const LEAF = lite ? 220 : 520;
    for (let i = 0; i < LEAF; i++) {
      const a = rnd() * TAU; const r = R + (rnd() - 0.5) * 26 * (0.6 + 0.4 * Math.sin(a * 9));
      pts.push([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r, 0, -1, rnd()]);
    }
    for (let j = 0; j < 22; j++) { const a = (j / 22) * TAU; pts.push([C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R, 1, j % 2 ? 0 : 1, rnd()]); }

    const n = pts.length;
    const pos = new Float32Array(n * 3), seed = new Float32Array(n), kind = new Float32Array(n), vv = new Float32Array(n), col = new Float32Array(n * 3);
    pts.forEach(([px, py, k, , s], i) => { const [x, y] = toWorld(px, py); pos.set([x, y, 0.1], i * 3); seed[i] = s; kind[i] = k; vv[i] = v01(py); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1)); g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1)); g.setAttribute('aV', new THREE.BufferAttribute(vv, 1));
    const colAttr = new THREE.BufferAttribute(col, 3); g.setAttribute('aColor', colAttr);
    points = new THREE.Points(g, dotMat); points.frustumCulled = false; points.renderOrder = 4; group.add(points);
    paintDots = (leds, wreath) => { pts.forEach(([, , , c], i) => { const k = c < 0 ? wreath : leds[c]; col.set([k.r, k.g, k.b], i * 3); }); colAttr.needsUpdate = true; };
    if (painted) paintDots(...painted);
  }

  return {
    group, dress, materials: [dotMat, starMat], wire: wireMat,
    paint(token, day) {
      const leds = ['--led-r', '--led-g', '--led-i', '--led-w'].map(token);
      painted = [leds, token('--wreath')]; paintDots(...painted);
      SU.uGold.value.copy(token('--led-g'));
      wireMat.color.copy(token('--projection')); wireMat.opacity = day ? 0.55 : 0.4;
      DU.uStrength.value = day ? 0.95 : 1; SU.uStrength.value = day ? 0.8 : 1;
    },
    pose(build, camera, dpr) {
      DU.uBuild.value = build; SU.uBuild.value = build; DU.uPix.value = dpr;
      star.quaternion.copy(camera.quaternion);
    },
  };
}
