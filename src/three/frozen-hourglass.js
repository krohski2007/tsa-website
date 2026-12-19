/** The Christmas hero replaces the whole citadel stage, including its render loop. */
import * as T from 'three';
import { createLoop, pixelRatio, hasWebGL } from './scene-manager.js';
import { FLAT_V, PLATE_F, EMIT_F, CONE_F } from './projector-shaders.js';
import { makeClock } from './hourglass-model.js';
import { blownGlass, snowStream, halo } from './hourglass-ice.js';
import { onTheme, isDay } from '../utils/theme.js';
import { prefsStore } from '../state/prefs.js';

function terrain(scene, uniforms) {
  const map = new T.Group();
  map.position.y = -2.98;
  map.rotation.x = .19;
  scene.add(map);
  const layer = (geometry, shader, strength, i) => {
    const material = new T.ShaderMaterial({
      uniforms: {
        uGold: uniforms.dial, uLine: uniforms.map, uTint: uniforms.light, uTime: uniforms.elapsed,
        uStrength: { value: strength }, uKind: { value: i }, uSpin: { value: 0 },
      },
      vertexShader: FLAT_V, fragmentShader: shader, transparent: true, depthWrite: false, side: T.DoubleSide,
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
  const plates = Array.from({ length: 4 }, (_, i) => {
    const plane = layer(plate, PLATE_F, .38 - i * .05, i);
    plane.position.y = -i * .54;
    return plane;
  });
  layer(new T.PlaneGeometry(2.3, 2.3), EMIT_F, 1, 4);
  layer(new T.CylinderGeometry(1.72, .17, 1.1, 48, 1, true), CONE_F, .93, 5);
  return t => plates.forEach((plane, i) => {
    plane.rotation.z = t * (i % 2 ? -1 : 1) * .022;
    plane.material.uniforms.uSpin.value = t * .009;
  });
}

export function createHourglass(el, still) {
  if (!hasWebGL()) return null;
  const root = document.documentElement;
  const lite = () => root.classList.contains('perf-lite');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(pixelRatio(lite() ? 1.25 : 1.75));
  // Both the model and projection shaders work in the site's display colour space.
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = 'core__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(28, 1, .1, 60);
  const uniforms = {
    elapsed: { value: 0 }, burst: { value: 0 }, pixels: { value: 1 },
    ink: { value: new T.Color() }, light: { value: new T.Color() }, frost: { value: new T.Color() },
    dial: { value: new T.Color() }, map: { value: new T.Color() },
  };
  const project = terrain(scene, uniforms);
  const rig = new T.Group(), drum = new T.Group();
  const { frame, wings, village, star } = makeClock(uniforms);
  const { arc, trail } = halo(uniforms);
  blownGlass(drum, uniforms);
  drum.add(frame, village, star, snowStream(uniforms, lite()));
  rig.add(wings, drum, arc, trail);
  scene.add(rig);
  el.prepend(canvas);

  let distance, loop, t = 0, seconds = 0;
  const pointer = new T.Vector2(), view = new T.Vector2();
  const centre = () => view.set(0, 0);
  const move = e => {
    if (e.pointerType === 'touch' || !loop) return;
    const rect = el.getBoundingClientRect();
    view.set((e.clientX - rect.left) / rect.width - .5, (e.clientY - rect.top) / rect.height - .5);
  };
  function draw() {
    if (!distance) return;
    // Only the drum turns between the two pivots. One revolution brings the village back down.
    const turn = T.MathUtils.smootherstep(seconds, 0, 2.8);
    uniforms.elapsed.value = t;
    uniforms.burst.value = Math.sin(turn * Math.PI) ** 2;
    rig.position.y = .71 + Math.sin(t * 1.03) * .062;
    rig.rotation.y = Math.sin(t * .47) * .19 + pointer.x * .69;
    rig.rotation.z = Math.sin(t * .63) * .033;
    drum.rotation.x = turn * Math.PI * 2;
    star.rotation.y = Math.sin(t * .8) * .35;
    star.rotation.z = t * .13;
    arc.rotation.z = t * .044;
    trail.rotation.y = t * .15;
    project(t);
    camera.position.set(0, distance * (.125 + pointer.y * .21), distance);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  function paint() {
    const css = getComputedStyle(root);
    const color = (u, key) => u.value.setStyle(css.getPropertyValue(key).trim(), T.LinearSRGBColorSpace);
    color(uniforms.ink, '--clock-enamel');
    color(uniforms.light, '--clock-ice');
    color(uniforms.frost, '--snow');
    color(uniforms.map, isDay() ? '--ink-2' : '--tint');
    color(uniforms.dial, '--projection');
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
    uniforms.pixels.value = h * renderer.getPixelRatio() / (extent * 2);
    draw();
  }
  function syncMotion() {
    const pause = still() || media.matches || lite() || root.classList.contains('fx-off');
    if (pause && loop) {
      loop.dispose();
      loop = null;
      t = 0;
      seconds = 0;
      centre();
      pointer.set(0, 0);
      draw();
    } else if (!pause && !loop) {
      loop = createLoop(el, (_, dt) => {
        t += dt;
        seconds = (Date.now() % 60000) / 1000;
        pointer.lerp(view, 1 - Math.exp(-dt * 5));
        draw();
      }, { fps: 36 });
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
      const resources = new Set();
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
