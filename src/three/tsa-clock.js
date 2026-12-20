/** The broken TSA clock, projected above the seasonal hero's terrain: four shards of light (clock-model.js). */
import * as T from 'three';
import { createLoop, pixelRatio, hasWebGL } from './scene-manager.js';
import { FLAT_V, PLATE_F, EMIT_F, CONE_F } from './projector-shaders.js';
import { createDial } from './clock-model.js';
import { dialSource } from '../gfx/clock-print.js';
import { onTheme, isDay } from '../utils/theme.js';
import { prefsStore } from '../state/prefs.js';

// The map layers fade toward the canvas edge here, instead of a CSS mask on the live canvas.
const VIGNETTE = 'uniform vec2 uView;\n' + PLATE_F.replace(/\}\s*$/, `  vec2 q = abs(gl_FragCoord.xy / uView - 0.5) * 2.0;
  gl_FragColor.a *= (1.0 - smoothstep(0.62, 1.0, q.x)) * (1.0 - smoothstep(0.55, 1.0, q.y));
}`);

function terrain(scene, uniforms) {
  const map = new T.Group();
  map.position.y = -2.98;
  map.rotation.x = .19;
  scene.add(map);
  const layer = (geometry, shader, strength, i) => {
    const material = new T.ShaderMaterial({
      uniforms: {
        uGold: uniforms.dial, uLine: uniforms.map, uTint: uniforms.light, uTime: uniforms.elapsed,
        uStrength: { value: strength }, uKind: { value: i }, uSpin: { value: 0 }, uView: uniforms.view,
      },
      vertexShader: FLAT_V, fragmentShader: shader === PLATE_F ? VIGNETTE : shader, transparent: true, depthWrite: false, side: T.DoubleSide,
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.renderOrder = -5 + i;
    if (shader === CONE_F) {
      mesh.position.y = -2.43;
      scene.add(mesh);
    } else {
      mesh.rotation.x = -Math.PI / 2;
      map.add(mesh);
    }
    return mesh;
  };
  const plate = new T.PlaneGeometry(12.4, 12.4);
  // two map layers are enough under a hologram; each one is a full-screen shader pass
  const plates = [0, 3].map((kind, i) => {
    const plane = layer(plate, PLATE_F, .36 - i * .08, kind);
    plane.position.y = -i * .7;
    return plane;
  });
  layer(new T.PlaneGeometry(2.3, 2.3), EMIT_F, 1, 4);
  // the beam reaches the shards: from the lens on the map up past the dial's lower edge
  const beam = new T.CylinderGeometry(2.9, .17, 2.95, 40, 1, true); beam.translate(0, 0.925, 0);
  const cone = layer(beam, CONE_F, .5, 5);
  const spin = t => plates.forEach((plane, i) => {
    plane.rotation.z = t * (i % 2 ? -1 : 1) * .022;
    plane.material.uniforms.uSpin.value = t * .009;
  });
  // by day the beam is light on a light page (invisible, so not drawn) and the map lines stay quieter
  spin.day = (day) => {
    cone.visible = !day;
    plates.forEach((plane, i) => { plane.material.uniforms.uStrength.value = (.36 - i * .08) * (day ? .62 : 1); });
  };
  return spin;
}

export async function createClock(el, still) {
  if (!hasWebGL()) return null;
  const texture = await new T.TextureLoader().loadAsync(dialSource());
  if (!el.isConnected) { texture.dispose(); return null; }
  const root = document.documentElement;
  const lite = () => root.classList.contains('perf-lite');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  // no MSAA: the shards are drawn with soft shader edges, and MSAA at a high pixel ratio is the costliest part
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'high-performance' });
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  let ratio = pixelRatio(lite() ? 1 : 1.5);
  renderer.setPixelRatio(ratio);
  // Both the model and projection shaders work in the site's display colour space.
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = 'core__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(28, 1, .1, 60);
  const uniforms = {
    elapsed: { value: 0 }, pixels: { value: 1 }, view: { value: new T.Vector2(1, 1) },
    light: { value: new T.Color() },
    dial: { value: new T.Color() }, map: { value: new T.Color() },
  };
  const project = terrain(scene, uniforms);
  const { body, advance, paint: tint } = createDial(texture, uniforms.pixels);
  const scale = 2.9 / 500; // the shards spread past the old dial edge
  body.scale.setScalar(scale);
  scene.add(body);
  el.prepend(canvas);

  let distance, loop, t = 0;
  const pointer = new T.Vector2(), view = new T.Vector2();
  const centre = () => view.set(0, 0);
  const move = e => {
    if (e.pointerType === 'touch' || !loop) return;
    const rect = el.getBoundingClientRect();
    view.set((e.clientX - rect.left) / rect.width - .5, (e.clientY - rect.top) / rect.height - .5);
  };
  function draw() {
    if (!distance) return;
    uniforms.elapsed.value = t;
    body.position.set(-.09, .69 + .048*Math.sin(t*.95), 0);
    body.rotation.set(-.13 + .035*Math.cos(t*.49),
      -.2 + Math.sin(t*.43)*.1 + pointer.x*.5, .05, 'YXZ');
    advance(t);
    project(t);
    camera.position.set(0, distance * (.125 + pointer.y * .21), distance);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  function paint() {
    const css = getComputedStyle(root);
    const color = (u, key) => u.value.setStyle(css.getPropertyValue(key).trim(), T.LinearSRGBColorSpace);
    color(uniforms.light, '--clock-ice');
    color(uniforms.map, isDay() ? '--ink-2' : '--tint');
    color(uniforms.dial, '--projection');
    const token = (key) => new T.Color().setStyle(css.getPropertyValue(key).trim(), T.LinearSRGBColorSpace);
    tint(token, isDay());
    project.day(isDay());
    draw();
  }
  function resize() {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    const extent = Math.max(4.32, 5.42 * h / w);
    distance = extent / Math.tan(T.MathUtils.degToRad(camera.fov / 2));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(uniforms.view.value);
    uniforms.pixels.value = scale * h * renderer.getPixelRatio() / (extent * 2);
    draw();
  }
  // If the GPU keeps missing the loop's beat, draw fewer pixels instead of stuttering: a step down
  // after two windows of 90 frames in a row with over a fifth late, never below 0.7. The first
  // 120 frames are skipped: start-up (shader compiles, the page settling) is slow on every machine.
  let frames = 0, lates = 0, warm = 0, strikes = 0;
  function adapt(late) {
    if (warm < 120) { warm++; return; }
    frames++; if (late) lates++;
    if (frames < 90) return;
    strikes = lates > 18 ? strikes + 1 : 0;
    if (strikes >= 2 && renderer.getPixelRatio() > 0.7) {
      strikes = 0;
      ratio = Math.max(0.7, renderer.getPixelRatio() * 0.8);
      renderer.setPixelRatio(ratio);
      resize();
    }
    frames = lates = 0;
  }
  // perf-lite never freezes the hero (a still clock read as a crash): it runs a light mode instead,
  // 30 fps and at most 1x pixels. Only the effects switch and reduced motion stop it.
  let mode = '';
  function syncMotion() {
    const pause = still() || media.matches || root.classList.contains('fx-off');
    const next = pause ? '' : lite() ? 'low' : 'full';
    const changed = next !== mode;
    if (loop && changed) { loop.dispose(); loop = null; }
    if (next && changed) {
      const want = next === 'low' ? Math.min(ratio, 1) : ratio;
      if (renderer.getPixelRatio() !== want) { renderer.setPixelRatio(want); resize(); }
    }
    mode = next;
    if (pause && changed) {
      t = 0;
      centre();
      pointer.set(0, 0);
      draw();
    } else if (!pause && !loop) {
      frames = lates = warm = strikes = 0;
      loop = createLoop(el, (_, dt, late) => {
        t += dt;
        adapt(late);
        pointer.lerp(view, 1 - Math.exp(-dt * 5));
        draw();
      }, { fps: next === 'low' ? 30 : 90 }); // 90 keeps an even cadence: every frame at 60 Hz, every second frame at 120/144/165 Hz
    }
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(el);
  const classes = new MutationObserver(syncMotion);
  classes.observe(root, { attributes: true, attributeFilter: ['class'] });
  const untheme = onTheme(paint), unprefs = prefsStore.subscribe(syncMotion);
  media.addEventListener('change', syncMotion);
  el.addEventListener('pointermove', move, { passive: true });
  el.addEventListener('pointerleave', centre);
  paint();
  resize();
  syncMotion();

  return {
    dispose() {
      loop?.dispose();
      classes.disconnect();
      resizeObserver.disconnect();
      untheme();
      unprefs();
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', centre);
      media.removeEventListener('change', syncMotion);
      const resources = new Set([texture]);
      scene.traverse(o => {
        if (o.geometry) resources.add(o.geometry);
        if (o.material) resources.add(o.material);
        if (o.isInstancedMesh) resources.add(o);
      });
      resources.forEach(r => r.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
