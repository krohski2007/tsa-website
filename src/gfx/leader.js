import { html } from '../utils/dom.js';

/** Leader line: a node on the object, a 1px line, and a label with a number. */
export const leader = ({ label = '', value = '', cls = '' } = {}) => html`<span class="gfx-lead ${cls}" aria-hidden="true"><i class="gfx-lead__line"></i><span class="gfx-lead__label">${label}${value ? html`<em data-scramble>${value}</em>` : ''}</span></span>`;
