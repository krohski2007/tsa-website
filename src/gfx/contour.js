import { raw } from '../utils/dom.js';
import { topoSvg } from './topo.js';

/** Contour map for an atmosphere layer (menu, panels). `n` sets how many levels; stroke comes from CSS (.gfx-contour). */
export const contours = (n = 16, key = 'tsa') => raw(topoSvg(key, { w: 1440, h: 900, cell: 18, levels: n, every: 5, scale: 2.6 }, { cls: 'gfx-contour' }));
