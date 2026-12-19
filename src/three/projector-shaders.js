/** Shared contour, projector and beam shaders for both hero scenes. */
export const COMMON = /* glsl */`
float aa(float dpx, float w) { return 1.0 - smoothstep(w - 0.5, w + 0.5, dpx); }
float ringLine(float r, float at, float w) { return aa(abs(r - at) / max(fwidth(r), 1e-4), w); }
float gridLine(float v, float w) { float f = abs(fract(v + 0.5) - 0.5); return aa(f / max(fwidth(v), 1e-4), w); }
float angle01(vec2 p) { return fract(atan(p.y, p.x) / 6.2831853 + 1.0); }
`;

export const FLAT_V = /* glsl */`varying vec2 vP; varying vec2 vUv; void main() { vP = position.xy; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** A map layer: what it shows depends on uKind. */
export const PLATE_F = /* glsl */`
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

/** The projection: a cone of light from the projector up to the castle, pulses climbing it. */
export const CONE_F = /* glsl */`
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
export const EMIT_F = /* glsl */`
uniform vec3 uGold; uniform float uTime, uStrength; varying vec2 vP;
${COMMON}
void main() {
  float r = length(vP); float a = angle01(vP); float fr = max(fwidth(r), 1e-4);
  float rings = ringLine(r, 0.3, 1.6) + ringLine(r, 0.5, 1.0) * step(0.5, fract(a * 24.0 + uTime * 0.2)) + ringLine(r, 0.95, 0.8) * 0.6;
  float u = fract(a - uTime * 0.05) * 36.0; float tick = aa(abs(fract(u + 0.5) - 0.5) / (fr / (6.2831853 * r) * 36.0), 0.9) * step(0.68, r) * step(r, 0.82);
  float core = exp(-r * r * 50.0) * 1.4 + exp(-r * 3.0) * 0.25;
  gl_FragColor = vec4(uGold, clamp((rings + tick * 0.8 + core) * uStrength, 0.0, 1.0));
}`;
