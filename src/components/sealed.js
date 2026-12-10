/**
 * Rendering for sealed / redacted content. Only length hints reach these functions —
 * the DOM never contains withheld text, not even in hidden attributes.
 */
import { html } from '../utils/dom.js';
import { t } from '../i18n/index.js';
import { readField } from '../data/sealed.js';

/** Redaction bars. `len` = approximate characters; wraps into lines of ~`perLine`. */
export function redact(len = 12, { perLine = 64, label = true, cls = '' } = {}) {
  const lines = [];
  let left = Math.max(3, len);
  while (left > 0) { const n = Math.min(perLine, left); lines.push(n); left -= n; }
  const widest = lines[0];
  // The block gets min(widest ch, 100%) (resolves against its container), bars use %.
  return html`<span class="redact ${cls}" style="--rw:${widest}ch">${label ? html`<span class="sr-only">${t('sealed.redactedSr')}</span>` : ''}${lines.map((n, i) => html`<span class="redact__bar" aria-hidden="true" style="--p:${Math.round((Math.max(3, n * (i > 0 && i % 2 === 1 ? 0.86 : 1)) / widest) * 100)}%"></span>`)}</span>`;
}

export function sealedTag(level = 'sealed') {
  return html`<span class="seal seal--${level}">${t(`sealed.${level}`)}</span>`;
}

/** Neutral silhouette — no likeness, no character. */
export function silhouette(cls = '') {
  return html`<svg class="silhouette ${cls}" viewBox="0 0 300 400" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMax meet">
    <defs><linearGradient id="sil-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86a6ee" stop-opacity=".75"/><stop offset="1" stop-color="#24397a" stop-opacity=".9"/></linearGradient></defs>
    <ellipse cx="150" cy="128" rx="46" ry="56" fill="url(#sil-g)"/>
    <path d="M40 400c4-92 46-170 110-170s106 78 110 170z" fill="url(#sil-g)"/>
  </svg>`;
}

/** A field value or its redaction. */
export function fieldOr(record, key, render = (v) => v, len) {
  const f = readField(record, key, len);
  return f.sealed ? redact(f.len) : render(f.value);
}
