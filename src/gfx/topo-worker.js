/** Draws the topographic maps off the main thread (components/topo-field.js). Strings in, strings out. */
import { topoSvg, topoUrl } from './topo.js';

self.onmessage = ({ data }) => {
  const { field, panel, colors } = data;
  self.postMessage({
    base: topoSvg('tsa-field', field),
    lit: topoSvg('tsa-field', field, { labels: true }),
    panel: colors.minor ? topoUrl('tsa-panel', panel, colors) : '',
  });
};
