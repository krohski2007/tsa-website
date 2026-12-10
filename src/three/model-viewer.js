/**
 * MINECRAFT SKIN VIEWER — a real Three.js player model built from a 64×64 (or legacy
 * 64×32) skin. Drag to rotate, scroll/pinch to zoom, reset camera, gentle idle motion,
 * soft light, pale neutral background, contained in its panel.
 * If WebGL or Three.js is unavailable it falls back to a flat front view (2D canvas).
 */
import { asset } from '../utils/asset.js';
import { createLoop, pixelRatio, hasWebGL } from './scene-manager.js';
import { icons } from '../components/icons.js';
import { t } from '../i18n/index.js';

export const DEFAULT_SKIN = asset('assets/skins/default-agent.png');

// Minecraft skin layout: [u, v, w, h, d] in texture pixels.
const PARTS = {
  head: { base: [0, 0, 8, 8, 8], over: [32, 0, 8, 8, 8], pos: [0, 28, 0] },
  body: { base: [16, 16, 8, 12, 4], over: [16, 32, 8, 12, 4], pos: [0, 18, 0] },
  rArm: { base: [40, 16, 4, 12, 4], over: [40, 32, 4, 12, 4], pos: [-6, 18, 0], pivot: [-6, 22, 0] },
  lArm: { base: [32, 48, 4, 12, 4], over: [48, 48, 4, 12, 4], legacy: [40, 16, 4, 12, 4], pos: [6, 18, 0], pivot: [6, 22, 0] },
  rLeg: { base: [0, 16, 4, 12, 4], over: [0, 32, 4, 12, 4], pos: [-2, 6, 0], pivot: [-2, 12, 0] },
  lLeg: { base: [16, 48, 4, 12, 4], over: [0, 48, 4, 12, 4], legacy: [0, 16, 4, 12, 4], pos: [2, 6, 0], pivot: [2, 12, 0] },
};

function loadImage(src) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('skin load failed'));
    i.src = src;
  });
}

/** Maps BoxGeometry face UVs onto the skin layout. Face order: +x, -x, +y, -y, +z, -z. */
function mapUV(geo, [u, v, w, h, d], texW, texH) {
  const R = {
    px: [u + d + w, v + d, d, h], // model's left side
    nx: [u, v + d, d, h],         // model's right side
    py: [u + d, v, w, d],         // top
    ny: [u + d + w, v, w, d],     // bottom
    pz: [u + d, v + d, w, h],     // front
    nz: [u + d + w + d, v + d, w, h], // back
  };
  const order = [R.px, R.nx, R.py, R.ny, R.pz, R.nz];
  const uv = geo.attributes.uv;
  for (let f = 0; f < 6; f++) {
    const [x, y, ww, hh] = order[f];
    const u0 = x / texW, u1 = (x + ww) / texW;
    const vTop = 1 - y / texH, vBot = 1 - (y + hh) / texH;
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), vBot + uv.getY(i) * (vTop - vBot));
    }
  }
  uv.needsUpdate = true;
}

function drawFlat(canvas, img) {
  // Full front view, base + every overlay layer (hat, jacket, both sleeves, both trouser
  // legs). Legacy 64×32 skins mirror the right limbs, like Minecraft does.
  const legacy = img.height === 32;
  const S = 8; // device pixels per skin texel — crisp, never smoothed
  canvas.width = 16 * S; canvas.height = 32 * S;
  const c = canvas.getContext('2d');
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, canvas.width, canvas.height);
  const blit = (sx, sy, w, h, dx, dy, mirror = false) => {
    if (!mirror) { c.drawImage(img, sx, sy, w, h, dx * S, dy * S, w * S, h * S); return; }
    c.save(); c.translate((dx + w) * S, dy * S); c.scale(-1, 1);
    c.drawImage(img, sx, sy, w, h, 0, 0, w * S, h * S); c.restore();
  };
  // base layer
  blit(8, 8, 8, 8, 4, 0);                                // head
  blit(20, 20, 8, 12, 4, 8);                             // body
  blit(44, 20, 4, 12, 0, 8);                             // right arm (viewer's left)
  legacy ? blit(44, 20, 4, 12, 12, 8, true) : blit(36, 52, 4, 12, 12, 8); // left arm
  blit(4, 20, 4, 12, 4, 20);                             // right leg
  legacy ? blit(4, 20, 4, 12, 8, 20, true) : blit(20, 52, 4, 12, 8, 20);  // left leg
  // overlay layer
  blit(40, 8, 8, 8, 4, 0);                               // hat
  if (!legacy) {
    blit(20, 36, 8, 12, 4, 8);                           // jacket
    blit(44, 36, 4, 12, 0, 8);                           // right sleeve
    blit(52, 52, 4, 12, 12, 8);                          // left sleeve
    blit(4, 36, 4, 12, 4, 20);                           // right trouser
    blit(4, 52, 4, 12, 8, 20);                           // left trouser
  }
}

export async function createSkinViewer(container, { skin = DEFAULT_SKIN, label = 'Agent 3D model' } = {}) {
  container.classList.add('stage');
  container.innerHTML = '';
  let THREE = null;
  if (hasWebGL()) {
    try { THREE = await import('three'); } catch (e) { console.info('[TSA] Three.js unavailable — flat skin preview.', e?.message); }
  }
  if (!THREE) return createFlat(container, skin, label);
  const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(pixelRatio(2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', `${label}. ${t('viewer.dragHint')}`);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 1, 400);
  const HOME = new THREE.Vector3(26, 22, 58);
  camera.position.copy(HOME);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c4ce, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(20, 40, 30); scene.add(key);
  const rim = new THREE.DirectionalLight(0xcfe0ff, 0.8); rim.position.set(-30, 20, -30); scene.add(rim);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 16, 0);
  controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 34; controls.maxDistance = 90;
  controls.update();

  const player = new THREE.Group();
  scene.add(player);
  const joints = {};
  const owned = [];
  let texture = null;

  async function build(src) {
    const img = await loadImage(src);
    const legacy = img.height === 32;
    player.clear();
    owned.forEach((o) => o.dispose()); owned.length = 0;
    texture?.dispose();
    texture = new THREE.Texture(img);
    texture.magFilter = THREE.NearestFilter; texture.minFilter = THREE.NearestFilter;
    texture.colorSpace = THREE.SRGBColorSpace; texture.generateMipmaps = false; texture.needsUpdate = true;
    const H = img.height;
    const baseMat = new THREE.MeshLambertMaterial({ map: texture, alphaTest: 0.5 });
    const overMat = new THREE.MeshLambertMaterial({ map: texture, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide });
    owned.push(baseMat, overMat);
    for (const [name, p] of Object.entries(PARTS)) {
      const joint = new THREE.Group();
      const pivot = p.pivot || p.pos;
      joint.position.set(...pivot);
      const layout = legacy && p.legacy ? p.legacy : p.base;
      const [, , w, h, d] = layout;
      const g = new THREE.BoxGeometry(w, h, d);
      mapUV(g, layout, 64, H);
      const m = new THREE.Mesh(g, baseMat);
      m.position.set(p.pos[0] - pivot[0], p.pos[1] - pivot[1], p.pos[2] - pivot[2]);
      joint.add(m); owned.push(g);
      if (!legacy || name === 'head') {
        const og = new THREE.BoxGeometry(w + 0.5, h + 0.5, d + 0.5);
        mapUV(og, p.over, 64, H);
        const om = new THREE.Mesh(og, overMat);
        om.position.copy(m.position);
        joint.add(om); owned.push(og);
      }
      player.add(joint);
      joints[name] = joint;
    }
  }
  await build(skin);

  const resize = () => {
    const { width, height } = container.getBoundingClientRect();
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(container); resize();

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const loop = createLoop(container, (t) => {
    if (!reduce) {
      const s = Math.sin(t * 1.6);
      joints.rArm && (joints.rArm.rotation.x = s * 0.06, joints.rArm.rotation.z = 0.04);
      joints.lArm && (joints.lArm.rotation.x = -s * 0.06, joints.lArm.rotation.z = -0.04);
      joints.head && (joints.head.rotation.y = Math.sin(t * 0.5) * 0.12);
      player.position.y = Math.sin(t * 1.6) * 0.15;
    }
    controls.update();
    renderer.render(scene, camera);
  });

  container.insertAdjacentHTML('beforeend', `
    <div class="stage__controls">
      <button type="button" data-zoom="in" aria-label="${t('viewer.zoomIn')}">${icons.plus}</button>
      <button type="button" data-zoom="out" aria-label="${t('viewer.zoomOut')}">${icons.minus}</button>
      <button type="button" data-reset aria-label="${t('viewer.reset')}">${icons.reset}</button>
    </div>
    <p class="stage__hint">${t('viewer.drag')}</p>`);
  const onClick = (e) => {
    const z = e.target.closest('[data-zoom]');
    if (z) {
      const dir = camera.position.clone().sub(controls.target);
      const len = Math.min(controls.maxDistance, Math.max(controls.minDistance, dir.length() * (z.dataset.zoom === 'in' ? 0.85 : 1.18)));
      camera.position.copy(controls.target).add(dir.setLength(len));
    }
    if (e.target.closest('[data-reset]')) { camera.position.copy(HOME); controls.target.set(0, 16, 0); }
  };
  container.addEventListener('click', onClick);

  return {
    setSkin: (src) => build(src || DEFAULT_SKIN),
    reset: () => { camera.position.copy(HOME); controls.target.set(0, 16, 0); },
    dispose() {
      loop.dispose(); ro.disconnect(); controls.dispose();
      container.removeEventListener('click', onClick);
      owned.forEach((o) => o.dispose()); texture?.dispose();
      renderer.dispose(); renderer.forceContextLoss?.();
      container.innerHTML = '';
    },
  };
}

async function createFlat(container, skin, label) {
  container.innerHTML = `<div class="stage__fallback"><canvas role="img" aria-label="${label} (${t('viewer.flat')})"></canvas><p class="label">${t('viewer.flatNote')}</p></div>`;
  const canvas = container.querySelector('canvas');
  const set = async (src) => { try { drawFlat(canvas, await loadImage(src || DEFAULT_SKIN)); } catch { /* ignore */ } };
  await set(skin);
  return { setSkin: set, reset() {}, dispose() { container.innerHTML = ''; } };
}
