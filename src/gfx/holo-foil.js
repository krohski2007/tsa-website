/**
 * HOLO FOIL — the approved agent's card turns like a foil trading card.
 * A WebGL2 canvas over the card draws shattered ice foil: Voronoi shards, each catching the light
 * at its own angle, thin cracks between them, glints along the rim and a soft glare. The card
 * itself tilts toward the pointer on springs (transform only). Foil colours come from the
 * tokens (--led-i, --crystal, --led-r, --led-g) and the agent's own --accent.
 * Technique after React Bits' HoloCard (David Haz); the shader is written for TSA.
 * Effects off or reduced motion: no tilt, one still frame of the foil. No WebGL2: the card stays plain.
 */
import { still } from '../effects/motion.js';
import { isDay, onTheme } from '../utils/theme.js';

const VERT = `#version 300 es
in vec2 aP; void main() { gl_Position = vec4(aP, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes, uTilt, uLight; uniform float uRadius, uAwake, uDay, uPix;
uniform vec3 uRamp[5];
out vec4 outColor;
vec2 h22(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float h12(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.743); }
vec3 ramp(float t) {
  t = fract(t) * 5.0; int i = int(floor(t)); float f = smoothstep(0.0, 1.0, fract(t));
  vec3 a = uRamp[0], b = uRamp[1];
  for (int k = 0; k < 5; k++) { if (k == i) { a = uRamp[k]; b = uRamp[(k + 1) % 5]; } }
  return mix(a, b, f);
}
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uPix;   // CSS px, y down like the page
  vec2 size = uRes / uPix; vec2 uv = px / size;
  float d = box(px - size * 0.5, size * 0.5, uRadius);
  float inside = clamp(0.5 - d, 0.0, 1.0);
  if (inside <= 0.0) { outColor = vec4(0.0); return; }
  float rim = smoothstep(30.0, 0.0, -d);

  // shards: nearest and second-nearest cell
  vec2 g = px / 38.0; vec2 c = floor(g); float best = 9.0, second = 9.0; vec2 id = c;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 n = c + vec2(x, y); vec2 o = n + h22(n); float dd = length(g - o);
    if (dd < best) { second = best; best = dd; id = n; } else if (dd < second) { second = dd; }
  }
  float crack = smoothstep(0.02, 0.1, second - best);
  float h = h12(id); float ang = h12(id + 7.1) * 6.2831853;
  vec2 dir = vec2(cos(ang), sin(ang));
  float facet = pow(0.5 + 0.5 * cos(ang * 1.7 + dot(uTilt, vec2(3.1, 2.3)) * 2.2), 5.0);

  // the light runs across the card as a diagonal band that follows the pointer
  vec2 rel = uv - uLight;
  float band = exp(-pow(dot(rel, normalize(vec2(1.0, -0.75))) * 2.6, 2.0));
  vec3 foil = ramp(dot(rel, vec2(0.8, 0.55)) * 1.4 + dot(dir, uTilt) * 0.5 + h * 0.3);
  float shine = (0.22 + 0.78 * h * h) * (0.3 + 0.7 * facet);
  float strength = (0.16 + 0.84 * band) * shine * (0.15 + 0.85 * crack) * (0.22 + 0.78 * uAwake);
  vec3 col = foil * strength * mix(0.55, 0.42, uDay);
  col += mix(vec3(0.0), uRamp[1], (1.0 - crack) * band * (0.06 + 0.16 * uAwake));        // the cracks catch a line of ice

  // glints along the rim: a fine lattice, each point flashing at its own angle
  vec2 sg = px / 7.0; vec2 sc = floor(sg); float sh = h12(sc + 3.3);
  float spark = step(0.82, sh) * smoothstep(0.42, 0.0, length(fract(sg) - 0.5));
  spark *= pow(0.5 + 0.5 * cos(sh * 40.0 + dot(uTilt, vec2(4.0, 3.0)) * 3.0), 12.0);
  col += uRamp[2] * spark * rim * (0.5 + 0.9 * band) * 1.4;
  col += uRamp[1] * rim * band * 0.12;

  // glare where the light is
  float glare = exp(-dot(rel * vec2(1.0, 1.4), rel * vec2(1.0, 1.4)) * 7.0);
  col += vec3(1.0) * glare * mix(0.16, 0.1, uDay) * (0.5 + 0.5 * uAwake);

  float a = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0) * inside * mix(1.0, 0.75, uDay);
  col *= mix(1.0, 0.75, uDay);
  outColor = vec4(col * inside, a);
}`;

const TOKENS = ['--led-i', '--crystal', '--accent', '--led-r', '--led-g'];

/** Springs toward a target; settles to exactly the target. */
function spring(k, damp) {
  const s = { x: 0, v: 0, to: 0, step(dt) { const a = -k * (s.x - s.to) - damp * s.v; s.v += a * dt; s.x += s.v * dt; }, calm() { return Math.abs(s.x - s.to) < 1e-3 && Math.abs(s.v) < 1e-3; } };
  return s;
}

/**
 * @param {HTMLElement} card  the badge; gets a canvas as its last child
 * @param {{ tiltMax?: number, lift?: number, radius?: number }} [o]
 * @returns {() => void} dispose
 */
export function holoFoil(card, { tiltMax = 14, lift = 1.04, radius = 12 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'badge__foil'; canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return () => {};
  card.append(canvas); card.classList.add('is-holo');

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); card.classList.remove('is-holo'); return () => {}; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aP'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['uRes', 'uTilt', 'uLight', 'uRadius', 'uAwake', 'uDay', 'uPix', 'uRamp'].map((n) => [n, gl.getUniformLocation(prog, n)]));

  // colours: resolve each token through a probe, so color-mix() and var() come back as rgb()
  const probe = document.createElement('i'); probe.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden';
  const paintTokens = () => {
    card.append(probe);
    const ramp = TOKENS.flatMap((tk) => { probe.style.color = `var(${tk})`; const m = getComputedStyle(probe).color.match(/[\d.]+/g) || [1, 1, 1]; return m.slice(0, 3).map((v) => Math.pow(+v / 255, 1)); });
    probe.remove();
    gl.uniform3fv(U.uRamp, ramp); gl.uniform1f(U.uDay, card.classList.contains('badge') || isDay() ? 1 : 0); // the agent card is always light
  };
  paintTokens();
  gl.uniform1f(U.uRadius, radius);

  let pix = 1;
  const size = () => {
    pix = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(card.clientWidth * pix); canvas.height = Math.round(card.clientHeight * pix);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uPix, pix);
  };

  // motion: tilt, light and lift on springs; a pointer outside rests the card
  const tx = spring(150, 16), ty = spring(150, 16), lx = spring(220, 30), ly = spring(220, 30), up = spring(320, 30), awake = spring(90, 19);
  lx.x = lx.to = 0.3; ly.x = ly.to = 0.22; up.x = up.to = 1;
  const draw = () => {
    gl.uniform2f(U.uTilt, ty.x / tiltMax, -tx.x / tiltMax); gl.uniform2f(U.uLight, lx.x, ly.x); gl.uniform1f(U.uAwake, awake.x);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const pose = () => { card.style.transform = `perspective(1100px) scale(${up.x.toFixed(4)}) rotateX(${tx.x.toFixed(3)}deg) rotateY(${ty.x.toFixed(3)}deg)`; };

  let raf = 0, last = 0;
  const all = [tx, ty, lx, ly, up, awake];
  const tick = (now) => {
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    while (dt > 0) { const h = Math.min(dt, 1 / 120); all.forEach((s) => s.step(h)); dt -= h; }
    pose(); draw();
    if (all.every((s) => s.calm())) { all.forEach((s) => { s.x = s.to; s.v = 0; }); pose(); draw(); raf = 0; return; }
    raf = requestAnimationFrame(tick);
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  let rect = null;
  const onEnter = () => { rect = card.getBoundingClientRect(); };
  const onMove = (e) => {
    if (still()) return;
    rect ||= card.getBoundingClientRect();
    // measured untransformed size, so the scale does not drift the mapping
    const w = card.offsetWidth, h = card.offsetHeight, cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const x = Math.min(1, Math.max(0, (e.clientX - cx) / w + 0.5)), y = Math.min(1, Math.max(0, (e.clientY - cy) / h + 0.5));
    tx.to = (0.5 - y) * 2 * tiltMax; ty.to = (x - 0.5) * 2 * tiltMax; lx.to = x; ly.to = y; up.to = lift; awake.to = 1;
    wake();
  };
  const onLeave = () => { rect = null; tx.to = ty.to = 0; lx.to = 0.3; ly.to = 0.22; up.to = 1; awake.to = 0; wake(); };
  card.addEventListener('pointerenter', onEnter); card.addEventListener('pointermove', onMove);
  card.addEventListener('pointerleave', onLeave); card.addEventListener('pointercancel', onLeave);

  const ro = new ResizeObserver(() => { size(); draw(); }); ro.observe(card);
  const offTheme = onTheme(() => { paintTokens(); draw(); });
  size(); draw();

  return () => {
    cancelAnimationFrame(raf); ro.disconnect(); offTheme();
    card.removeEventListener('pointerenter', onEnter); card.removeEventListener('pointermove', onMove);
    card.removeEventListener('pointerleave', onLeave); card.removeEventListener('pointercancel', onLeave);
    card.style.transform = ''; card.classList.remove('is-holo');
    gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove();
  };
}
