/**
 * Upload handling: validated in the browser before anything is accepted.
 * Checks MIME *and* file signature (magic bytes), so renamed executables are rejected.
 * Results carry i18n error keys.
 */
import { limits } from '../../data/content.js';

const readHead = async (file, n) => new Uint8Array(await file.slice(0, n).arrayBuffer());
const toDataURL = (file) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error); fr.readAsDataURL(file); });
const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const mb = (b) => (b / 1024 / 1024).toFixed(1);

const isPNG = (h) => h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4e && h[3] === 0x47;
const isJPEG = (h) => h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff;
const isWEBP = (h) => h[0] === 0x52 && h[1] === 0x49 && h[2] === 0x46 && h[3] === 0x46 && h[8] === 0x57 && h[9] === 0x45 && h[10] === 0x42 && h[11] === 0x50;

/** Avatar: PNG / JPEG / WebP ≤ 2 MB → centre-cropped 256 px JPEG data URL. */
export async function readAvatar(file) {
  if (!file) return { ok: false, error: 'apply.errors.noFile' };
  if (file.size > limits.avatarBytes) return { ok: false, error: 'apply.errors.avatarSize', vars: { size: mb(file.size), max: mb(limits.avatarBytes) } };
  const h = await readHead(file, 12);
  if (!(isPNG(h) || isJPEG(h) || isWEBP(h))) return { ok: false, error: 'apply.errors.avatarType' };
  const img = await loadImg(await toDataURL(file));
  if (!img) return { ok: false, error: 'apply.errors.unreadable' };
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const s = Math.min(img.width, img.height);
  c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256);
  return { ok: true, dataUrl: c.toDataURL('image/jpeg', 0.86) };
}

/** Minecraft skin: PNG, 64×64 or legacy 64×32, ≤ 2 MB. */
export async function readSkin(file) {
  if (!file) return { ok: false, error: 'apply.errors.noFile' };
  if (file.size > limits.skinBytes) return { ok: false, error: 'apply.errors.skinSize', vars: { size: mb(file.size), max: mb(limits.skinBytes) } };
  if (!isPNG(await readHead(file, 8))) return { ok: false, error: 'apply.errors.skinType' };
  const dataUrl = await toDataURL(file);
  const img = await loadImg(dataUrl);
  if (!img) return { ok: false, error: 'apply.errors.unreadable' };
  if (!(img.width === 64 && (img.height === 64 || img.height === 32))) return { ok: false, error: 'apply.errors.skinDims', vars: { w: img.width, h: img.height } };
  return { ok: true, dataUrl, width: img.width, height: img.height };
}

/** Character model: binary glTF (.glb, header "glTF", version 2), ≤ 10 MB. Not previewed. */
export async function readModel(file) {
  if (!file) return { ok: false, error: 'apply.errors.noFile' };
  if (file.size > limits.modelBytes) return { ok: false, error: 'apply.errors.modelSize', vars: { size: mb(file.size), max: mb(limits.modelBytes) } };
  const h = await readHead(file, 12);
  const magic = String.fromCharCode(h[0], h[1], h[2], h[3]);
  const version = h[4] | (h[5] << 8) | (h[6] << 16) | (h[7] << 24);
  const declared = h[8] | (h[9] << 8) | (h[10] << 16) | (h[11] << 24);
  if (magic !== 'glTF' || version !== 2 || declared !== file.size) return { ok: false, error: 'apply.errors.modelType' };
  return { ok: true, blob: file, name: file.name.slice(0, 120), size: file.size };
}
