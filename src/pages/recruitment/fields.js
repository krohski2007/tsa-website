/**
 * Form sections for the character application. Pure templates; apply.js binds events.
 */
import { html } from '../../utils/dom.js';
import { t } from '../../i18n/index.js';
import { icons } from '../../components/icons.js';
import { limits, accentPresets } from '../../data/content.js';
import { ACCENT_LIMITS } from '../../utils/color.js';

const counter = (k, v, max) => html`<span class="counter mono" id="cnt-${k}" data-counter="${k}" aria-live="off">${String(v || '').length}/${max}</span>`;

export function textField(c, k, { required = false, area = false, rows = 4, max } = {}) {
  const id = `f-${k}`;
  const describedBy = [`${id}-hint`, max ? `cnt-${k}` : ''].filter(Boolean).join(' ');
  return html`<div class="field" data-field="${k}">
    <div class="field__top">
      <label class="field__label" for="${id}">${t(`apply.fields.${k}`)}${required ? html`<span class="req" aria-hidden="true">*</span><span class="sr-only">(${t('common.required')})</span>` : html`<span class="opt">(${t('common.optional')})</span>`}</label>
      ${max ? counter(k, c[k], max) : ''}
    </div>
    ${area
      ? html`<textarea class="textarea" id="${id}" rows="${rows}" maxlength="${max}" data-k="${k}" ${required ? html`required aria-required="true"` : ''} aria-describedby="${describedBy}" placeholder="${t(`apply.placeholders.${k}`)}">${c[k] ?? ''}</textarea>`
      : html`<input class="input" id="${id}" type="text" maxlength="${max}" value="${c[k] ?? ''}" data-k="${k}" ${required ? html`required aria-required="true"` : ''} aria-describedby="${describedBy}" placeholder="${t(`apply.placeholders.${k}`)}" autocomplete="off" spellcheck="${k === 'name' || k === 'callsign' ? 'false' : 'true'}">`}
    <p class="field__hint" id="${id}-hint">${t(`apply.hints.${k}`)}</p>
  </div>`;
}

export function colorField(c) {
  return html`<fieldset class="field" data-field="accent">
    <legend class="field__label">${t('apply.fields.accent')} <span class="opt">(${t('common.optional')})</span></legend>
    <div class="swatches" role="radiogroup" aria-label="${t('apply.accentPresets')}">
      ${accentPresets.map((p) => html`<button type="button" role="radio" aria-checked="${String(c.accentPreset === p.id)}" class="swatch-btn" data-accent="${p.hex}" data-preset="${p.id}"><span class="swatch" style="background:${p.hex}"></span><span>${t(`apply.presets.${p.id}`)}</span></button>`)}
    </div>
    <label class="custom-color"><input type="color" value="${c.accent}" data-custom-color aria-describedby="clamp-hint"><span>${t('apply.customColor')}</span><span class="mono" data-accent-hex>${c.accent}</span></label>
    <p class="field__hint" id="clamp-hint">${t('apply.hints.accent', { sMin: Math.round(ACCENT_LIMITS.sMin * 100), sMax: Math.round(ACCENT_LIMITS.sMax * 100), lMin: Math.round(ACCENT_LIMITS.lMin * 100), lMax: Math.round(ACCENT_LIMITS.lMax * 100) })}</p>
  </fieldset>`;
}

const mb = (b) => Math.round(b / 1024 / 1024);
const size = (b) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

export function uploadField(c, kind) {
  const has = kind === 'avatar' ? !!c.avatar : kind === 'skin' ? !!c.skin : !!c.model;
  const accept = { avatar: 'image/png,image/jpeg,image/webp', skin: 'image/png,.png', model: '.glb,model/gltf-binary' }[kind];
  const max = { avatar: limits.avatarBytes, skin: limits.skinBytes, model: limits.modelBytes }[kind];
  const current = kind === 'avatar' ? (has ? t('apply.upload.avatarSet') : t('apply.upload.avatarDefault'))
    : kind === 'skin' ? (has ? c.skinName || t('apply.upload.skinSet') : t('apply.upload.skinDefault'))
    : (has ? `${c.model.name} · ${size(c.model.size)}` : t('apply.upload.none'));
  return html`<div class="field upload" data-field="${kind}">
    <span class="field__label" id="lbl-${kind}">${t(`apply.fields.${kind}`)} <span class="opt">(${t('common.optional')})</span></span>
    <p class="field__hint" id="hint-${kind}">${t(`apply.hints.${kind}`, { max: mb(max) })}</p>
    <div class="upload__row">
      <label class="btn btn--ghost btn--sm">${icons.upload}<span>${has ? t('apply.upload.replace') : t('apply.upload.choose')}</span><input type="file" class="sr-only" accept="${accept}" data-upload="${kind}" aria-labelledby="lbl-${kind}" aria-describedby="hint-${kind}"></label>
      ${has ? html`<button type="button" class="btn btn--ghost btn--sm" data-remove="${kind}">${icons.trash}<span>${t('apply.upload.remove')}</span></button>` : ''}
      <span class="mono upload__current">${current}</span>
    </div>
    ${kind === 'model' && has ? html`<p class="note"><span>${t('apply.upload.modelNoPreview')}</span></p>` : ''}
    <p class="field__error" data-upload-error="${kind}" role="alert" hidden></p>
  </div>`;
}

export function legacyBlock(legacy) {
  if (!legacy) return '';
  const rows = [
    ['fullName', legacy.fullName], ['role', legacy.role], ['experience', legacy.experience],
    ['motivation', legacy.motivation], ['minecraft', legacy.minecraft],
    ['divisionPreferences', (legacy.divisionPreferences || []).map((p) => `${p.id}${p.reason ? ` — ${p.reason}` : ''}`).join('\n')],
  ].filter(([, v]) => v);
  if (!rows.length) return '';
  return html`<details class="legacy">
    <summary><span class="label">${t('apply.legacy.title')}</span><span class="t-muted">${t('apply.legacy.summary')}</span></summary>
    <p class="field__hint">${t('apply.legacy.body')}</p>
    <dl class="kv kv--one">${rows.map(([k, v]) => html`<div class="kv__item"><dt class="kv__k">${t(`apply.legacy.fields.${k}`)}</dt><dd class="kv__v legacy__v">${v}</dd></div>`)}</dl>
  </details>`;
}
