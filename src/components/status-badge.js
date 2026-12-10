import { html } from '../utils/dom.js';
import { t } from '../i18n/index.js';

const STAMP = { draft: 'muted', submitted: '', pending_review: '', info_requested: 'info', approved: 'approved', not_selected: 'muted' };

/** Thin stamp-style status mark. `demo` adds a visible demo suffix. */
export function statusStamp(status, { demo = false } = {}) {
  const cls = STAMP[status] ?? '';
  return html`<span class="stamp ${cls ? `stamp--${cls}` : ''}">${t(`status.${status}.label`)}${demo ? html`<span class="stamp__demo">· ${t('common.demo')}</span>` : ''}</span>`;
}
