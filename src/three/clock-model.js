/**
 * The broken TSA clock, cast as a hologram. The engraved dial (gfx/clock-print.js) is cut into
 * four shards along the cracks in gfx/clock-shards.js; each shard hangs on its own, drifted apart
 * and turned a little, and drifts on its own slow breath. Everything is light: the engraving glows,
 * the enamel stays see-through, the crack edges burn, scanlines and a rolling band run across.
 * The hands are drawn in the same shader, so they break where the dial breaks; the second hand is
 * stuck, twitching at the same second. Dial units: 500 to the outer edge.
 */
import * as T from 'three';
import { pose } from '../gfx/clock-print.js';
import { SHARDS, CRACK } from '../gfx/clock-shards.js';
import { seed } from '../gfx/seed.js';

const rad = T.MathUtils.degToRad;

const SHARD_V = /* glsl */`varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SHARD_F = /* glsl */`
uniform sampler2D uMap; uniform vec3 uInk, uGlow; uniform vec2 uCrack;
uniform float uTime, uDay, uIdx, uB0, uB1, uHour, uMinute, uSecond, uFlash;
varying vec2 vP;
float jag(float i, float r) { return (18.0 * sin(r * 0.045 + i * 1.7) + 7.0 * sin(r * 0.13 + i * 4.1)) / max(r, 40.0) * clamp(r / 70.0, 0.0, 1.0); }
float lance(vec2 p, float ang, float len, float w, float tail) {
  vec2 dir = vec2(sin(ang), -cos(ang));
  float h = clamp(dot(p, dir), -tail, len);
  float width = mix(w, 1.4, clamp(h / len, 0.0, 1.0)) * (h < 0.0 ? 0.55 : 1.0);
  return length(p - dir * h) - width;
}
void main() {
  vec2 s = vec2(vP.x, -vP.y);                       // SVG space, y down
  float rd = length(s);
  if (rd > 503.0) discard;
  vec2 d = s - uCrack; float r = length(d); float a = atan(d.y, d.x);
  float b0 = uB0 + jag(uIdx, r), b1 = uB1 + jag(mod(uIdx + 1.0, 4.0), r);
  float span = mod(b1 - b0, 6.2831853), rel = mod(a - b0, 6.2831853);
  if (rel > span) discard;
  float edge = min(rel, span - rel) * max(r, 1.0);  // distance to the nearest crack

  vec2 uv = (vP + 500.0) / 1000.0;
  vec3 tx = texture2D(uMap, uv).rgb;
  float lum = dot(tx, vec3(0.299, 0.587, 0.114));
  float line = smoothstep(0.2, 0.72, lum);
  float soft = dot(texture2D(uMap, uv, 2.5).rgb, vec3(0.299, 0.587, 0.114));
  float rim = exp(-abs(rd - 497.0) * 0.12);
  float crack = exp(-edge * 0.22) + exp(-edge * 0.045) * 0.3;

  float hd = min(min(lance(s, uHour, 230.0, 16.0, 70.0), lance(s, uMinute, 357.0, 11.0, 70.0)), lance(s, uSecond, 470.0, 1.8, 110.0));
  hd = min(hd, abs(length(s) - 17.0) - 4.0);
  float aa = fwidth(hd);
  float hand = smoothstep(aa, -aa, hd) + exp(-max(hd, 0.0) * 0.16) * 0.3;

  // By day the light is printed on glass, not glowing in the dark: crisp engraving, a clear plate,
  // faint scanlines (strong ones turn into banding on a pale page) and a weaker rolling band.
  float wave = sin(gl_FragCoord.y * 1.9 - uTime * 4.0);
  float scan = mix(0.74 + 0.26 * wave, 0.93 + 0.07 * wave, uDay);
  float roll = exp(-pow(fract(uv.y * 0.8 - uTime * 0.11) - 0.5, 2.0) * 70.0);
  float plate = (0.06 + 0.06 * smoothstep(330.0, 500.0, rd)) * mix(1.0, 0.4, uDay);
  float alpha = (plate + line * mix(0.85, 1.15, uDay) + soft * mix(0.22, 0.05, uDay) + crack + rim * 0.6 + hand) * scan * (1.0 + roll * mix(0.4, 0.15, uDay)) * uFlash;
  vec3 col = mix(uInk, uGlow, clamp(line * 0.5 + crack + hand * 0.8 + rim * 0.5, 0.0, 1.0));
  col = mix(col, tx * 1.25, 0.16 * (1.0 - uDay) * line);   // a trace of the gilt survives
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
}`;

const DUST_V = /* glsl */`
uniform float uTime, pixels; attribute float aSeed; varying float vA;
void main() {
  vec3 p = position; float k = fract(aSeed * 7.3 + uTime * (0.02 + aSeed * 0.03));
  p.y += k * 120.0; p.x += sin(uTime * 0.4 + aSeed * 20.0) * 10.0;
  vA = sin(k * 3.14159);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.5, (4.0 + aSeed * 7.0) * pixels);
}`;
const DUST_F = /* glsl */`uniform vec3 uGlow; varying float vA;
void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uGlow, smoothstep(0.5, 0.05, d) * vA * 0.8); }`;

/** Ice dust shed along the cracks. */
function dust(uniforms) {
  const rand = seed('tsa-shatter');
  const pos = [], s = [];
  SHARDS.forEach((sh) => {
    for (let j = 0; j < 11; j++) {
      const r = 40 + rand() * 470; const a = sh.b0 + (rand() - 0.5) * 0.08;
      pos.push(CRACK.x + Math.cos(a) * r, -(CRACK.y + Math.sin(a) * r), 30 + rand() * 60); s.push(rand());
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new T.Float32BufferAttribute(s, 1));
  const points = new T.Points(g, new T.ShaderMaterial({ uniforms, vertexShader: DUST_V, fragmentShader: DUST_F, transparent: true, depthWrite: false }));
  points.frustumCulled = false;
  return points;
}

// Only rasterize the sector that can contain this shard. jag() moves each edge sideways
// by at most 18 + 7 units. Back the apex up along the bisector to leave 28 on both sides.
// The shader still cuts the exact cracks and rim, in the original dial coordinates.
function shardGeometry({ b0, b1, dir }) {
  const span = b1 - b0;
  const back = 28 / Math.sin(span / 2);
  const x = CRACK.x - dir[0] * back;
  const y = -CRACK.y + dir[1] * back;
  const radius = Math.hypot(x, y) + 505;
  const geometry = new T.CircleGeometry(radius, 24, -b1, span);
  geometry.translate(x, y, 0);
  // Keep the original dial centre for transparent sorting, even when the shards overlap.
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), radius + Math.hypot(x, y));
  return geometry;
}

export function createDial(texture, pixels) {
  texture.generateMipmaps = true; texture.minFilter = T.LinearMipmapLinearFilter;
  const shared = {
    uMap: { value: texture }, uInk: { value: new T.Color() }, uGlow: { value: new T.Color() },
    uCrack: { value: new T.Vector2(CRACK.x, CRACK.y) }, uTime: { value: 0 }, uDay: { value: 0 },
    uHour: { value: rad(pose.hour) }, uMinute: { value: rad(pose.minute) }, uSecond: { value: rad(pose.second) },
  };
  const body = new T.Group();
  const shards = SHARDS.map((sh) => {
    const geometry = shardGeometry(sh);
    const flash = { value: 1 };
    const material = new T.ShaderMaterial({
      uniforms: { ...shared, uIdx: { value: sh.i }, uB0: { value: sh.b0 }, uB1: { value: sh.b1 }, uFlash: flash },
      vertexShader: SHARD_V, fragmentShader: SHARD_F, transparent: true, depthWrite: false, side: T.DoubleSide,
    });
    // the group pivots on the shard's own middle; the mesh keeps dial coordinates for the shader
    const hang = new T.Group(); const mesh = new T.Mesh(geometry, material);
    mesh.position.set(-sh.centre[0], sh.centre[1], 0); hang.add(mesh); body.add(hang);
    return { sh, hang, flash };
  });
  const dustU = { uTime: shared.uTime, uGlow: shared.uGlow, pixels };
  body.add(dust(dustU));

  /** t: seconds since the scene started. */
  function advance(t) {
    shared.uTime.value = t;
    // the second hand keeps trying to leave its second and falls back
    const k = (t % 1.4) / 1.4;
    shared.uSecond.value = rad(pose.second + (k < 0.16 ? Math.sin(k / 0.16 * Math.PI) * 5 : 0));
    const glitch = Math.floor(t * 9);
    shards.forEach(({ sh, hang, flash }) => {
      const breath = Math.sin(t * 0.55 + sh.i * 1.7);
      const slip = (Math.sin(glitch * 12.9898 + sh.i * 78.233) * 43758.5453 % 1 + 1) % 1 > 0.996 ? 1 : 0; // now and then, not all the time
      hang.position.set(sh.centre[0] + sh.drift[0] * (1 + 0.2 * breath) + slip * 5, -(sh.centre[1] + sh.drift[1] * (1 + 0.2 * breath)), sh.lift + breath * 8);
      hang.rotation.set(rad(sh.tilt[0] + Math.sin(t * 0.37 + sh.i) * 1.5), rad(sh.tilt[1] + Math.cos(t * 0.31 + sh.i * 2) * 1.5), -rad(sh.spin + breath * 0.6));
      flash.value = slip ? 0.72 : 1;
    });
  }
  function paint(token, day) {
    shared.uInk.value.copy(token(day ? '--projection' : '--led-i'));
    shared.uGlow.value.copy(token(day ? '--accent-ink' : '--clock-ice'));
    shared.uDay.value = day ? 1 : 0;
  }
  advance(0);
  return { body, advance, paint };
}
