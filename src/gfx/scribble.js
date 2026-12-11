import { raw } from '../utils/dom.js';

/** A hand-drawn signature stroke: the human trace that breaks the machine feel. */
const PATHS = [
  'M6 44c10-20 18-34 22-30s-10 30-4 32 16-28 22-26-4 22 2 22 10-14 16-14 2 10 8 10 14-18 22-18M98 30c6 2 4 18 10 16s8-26 16-24 0 20 8 20 14-6 18-10M40 52c30-4 70-6 110-4',
  'M8 40c14-6 18-26 28-24s-6 26 4 26 14-30 24-28-2 24 8 24 20-16 30-14M30 50c40 2 80-2 120-8',
];
export const scribble = (v = 0, { cls = '' } = {}) => raw(`<svg class="gfx-sign ${cls}" viewBox="0 0 160 60" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATHS[v % PATHS.length]}"/></svg>`);
