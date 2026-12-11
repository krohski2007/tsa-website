import { html } from '../utils/dom.js';

/** Terminal log lines as texture. type() reveals them line by line (opacity only). */
export const termlog = (lines, { cls = '' } = {}) => html`<pre class="gfx-log ${cls}" aria-hidden="true">${lines.map((l) => html`<span>${l}</span>`)}</pre>`;

export function typeLog(el, { delay = 0, step = 140 } = {}) {
  const anims = [...el.children].map((n, i) => n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'steps(2)', fill: 'backwards', delay: delay + i * step }));
  return () => anims.forEach((a) => a.cancel());
}
