/**
 * Self-hosted fonts (OFL), declared from JS so their URLs resolve through asset() in
 * every setup (Vite dev, Vite build, Live Server). File names carry .v3 to bust caches
 * that still hold the v2 files without Vietnamese glyphs.
 */
import { asset } from './asset.js';

const FACES = [
  ['Crimson Text', 'crimson-text-regular', 400, 'normal'],
  ['Crimson Text', 'crimson-text-italic', 400, 'italic'],
  ['Crimson Text', 'crimson-text-semibold', 600, 'normal'],
  ['Inter', 'inter-regular', 400, 'normal'],
  ['Inter', 'inter-medium', 500, 'normal'],
  ['Inter', 'inter-semibold', 600, 'normal'],
  ['TSA Mono', 'liberation-mono-regular', 400, 'normal'], // Anonymous Pro lacks Vietnamese
  ['TSA Mono', 'liberation-mono-bold', 700, 'normal'],
];

const css = FACES.map(([family, file, weight, style]) =>
  `@font-face{font-family:'${family}';src:url('${asset(`fonts/${file}.v3.woff`)}') format('woff');font-weight:${weight};font-style:${style};font-display:swap;}`).join('');
const el = document.createElement('style');
el.id = 'tsa-fonts';
el.textContent = css;
document.head.appendChild(el);
