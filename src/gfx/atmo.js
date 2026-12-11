import { html } from '../utils/dom.js';
import { contours } from './contour.js';

/** Background atmosphere (soft layer): perspective grid floor, contours, dot grid, fog. */
export const atmo = (key = 'tsa', { lines = 16 } = {}) => html`<div class="atmo" aria-hidden="true">
  <div class="atmo__floor"><i class="atmo__floor-in"></i></div>${contours(lines, key)}<i class="atmo__dots"></i><i class="atmo__fog"></i></div>`;
