/**
 * Live personnel preview. Reflects the actual inputs: name, callsign, avatar, skin,
 * skill colour, weapon, ability. Updates nodes in place — no re-render while typing.
 */
import { html } from '../../utils/dom.js';
import { t } from '../../i18n/index.js';
import { insignia } from '../../components/icons.js';
import { initials } from '../../utils/format.js';
import { DEFAULT_SKIN } from '../../three/model-viewer.js';

export function previewTemplate(c, app) {
  return html`<aside class="cpreview" aria-label="${t('apply.preview.title')}" style="--accent:${c.accent}" data-preview>
    <div class="cpreview__head"><span class="label">${t('apply.preview.title')}</span><span class="mono">${app?.id ?? t('apply.preview.unsaved')}</span></div>
    <div class="cpreview__card" data-light>
      <div class="cpreview__top">
        <span class="cpreview__avatar" data-p-avatar>${c.avatar ? html`<img src="${c.avatar}" alt="">` : initials(c.name || '?')}</span>
        <span class="cpreview__ident">
          <span class="cpreview__name" data-p-name>${c.name || t('apply.preview.namePlaceholder')}</span>
          <span class="mono cpreview__call" data-p-callsign>${c.callsign || '—'}</span>
        </span>
        ${insignia({ cls: 'cpreview__insignia', title: '' })}
      </div>
      <div class="cpreview__stage" data-stage></div>
      <dl class="cpreview__facts">
        <div><dt class="label">${t('apply.fields.weapon')}</dt><dd data-p-weapon>${c.weapon || '—'}</dd></div>
        <div><dt class="label">${t('apply.fields.power')}</dt><dd class="clamp-3" data-p-power>${c.power || '—'}</dd></div>
        <div><dt class="label">${t('apply.preview.assignment')}</dt><dd class="t-muted">${t('apply.preview.assignedByTsa')}</dd></div>
      </dl>
      <div class="cpreview__strip"><span class="swatch" data-p-swatch style="background:${c.accent}"></span><span class="mono" data-p-accent>${c.accent}</span><span class="label">${t('apply.preview.preferenceOnly')}</span></div>
    </div>
  </aside>`;
}

/**
 * v3.7: the text preview is live immediately; the skin viewer (Three.js, possibly from a
 * CDN) loads in the background so a slow network never blocks the form's handlers.
 */
export async function mountPreview(root, c) {
  const stage = root.querySelector('[data-stage]');
  let viewer = null, disposed = false, pendingSkin = null;
  import('../../three/model-viewer.js')
    .then(({ createSkinViewer }) => createSkinViewer(stage, { skin: pendingSkin ?? (c.skin || DEFAULT_SKIN), label: t('apply.preview.skinLabel') }))
    .then((v) => { if (disposed) v.dispose(); else viewer = v; })
    .catch(() => {});
  const q = (s) => root.querySelector(s);
  return {
    update(k, c2) {
      if (k === 'name') { q('[data-p-name]').textContent = c2.name || t('apply.preview.namePlaceholder'); if (!c2.avatar) q('[data-p-avatar]').textContent = initials(c2.name || '?'); }
      if (k === 'callsign') q('[data-p-callsign]').textContent = c2.callsign || '—';
      if (k === 'weapon') q('[data-p-weapon]').textContent = c2.weapon || '—';
      if (k === 'power') q('[data-p-power]').textContent = c2.power || '—';
      if (k === 'accent') { q('[data-preview]').style.setProperty('--accent', c2.accent); q('[data-p-swatch]').style.background = c2.accent; q('[data-p-accent]').textContent = c2.accent; }
      if (k === 'avatar') q('[data-p-avatar]').innerHTML = c2.avatar ? `<img src="${c2.avatar}" alt="">` : '';
      if (k === 'avatar' && !c2.avatar) q('[data-p-avatar]').textContent = initials(c2.name || '?');
      if (k === 'skin') { pendingSkin = c2.skin || DEFAULT_SKIN; viewer?.setSkin(pendingSkin); }
    },
    dispose: () => { disposed = true; viewer?.dispose(); },
  };
}
