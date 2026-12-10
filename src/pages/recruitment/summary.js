import { html } from '../../utils/dom.js';
import { t } from '../../i18n/index.js';
import { dash } from '../../utils/format.js';

const row = (k, v) => html`<div class="kv__item"><dt class="kv__k">${t(`apply.fields.${k}`)}</dt><dd class="kv__v ${v ? '' : 'is-empty'}">${dash(v)}</dd></div>`;

/** Read-only summary of a character application (status page). */
export function applicationSummary(app) {
  const c = app.character || {};
  return html`<dl class="kv kv--one summary">
    ${row('name', c.name)}${row('callsign', c.callsign)}${row('description', c.description)}
    ${row('weapon', c.weapon)}${row('power', c.power)}
    <div class="kv__item"><dt class="kv__k">${t('apply.fields.accent')}</dt><dd class="kv__v"><span class="swatch" style="background:${c.accent}"></span> <span class="mono">${c.accent}</span></dd></div>
    ${row('avatar', c.avatar ? t('apply.upload.avatarSet') : t('apply.upload.avatarDefault'))}
    ${row('skin', c.skin ? c.skinName || t('apply.upload.skinSet') : t('apply.upload.skinDefault'))}
  </dl>`;
}
