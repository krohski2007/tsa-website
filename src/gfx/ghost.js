import { html } from '../utils/dom.js';

/** Giant ghost word: outlined, optionally hatched, cropped by its container. */
export const ghost = (word, { cls = '', hatch = true } = {}) => html`<span class="gfx-ghost ${hatch ? 'gfx-ghost--hatch' : ''} ${cls}" aria-hidden="true">${word}</span>`;
