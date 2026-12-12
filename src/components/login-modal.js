import { openModal } from './modal.js';
import { icons } from './icons.js';
import { html } from '../utils/dom.js';
import { t } from '../i18n/index.js';
import { login } from '../services/auth.js';
import { getApplication } from '../state/application.js';
import { live } from '../services/live.js';

/**
 * SIMULATED login. There is no Discord OAuth in this frontend: the button signs in a
 * fixed demo identity locally. The dialog says so before the user clicks.
 */
export function openLogin({ reason = 'apply', redirect = true } = {}) {
  const m = openModal({
    label: t('login.title'),
    body: html`
      <div class="motif"><span class="diamond"></span><span class="label">${t('login.eyebrow')}</span></div>
      <h2 class="modal__title">${t('login.title')}</h2>
      <p class="modal__body">${t(reason === 'apply' ? 'login.leadApply' : 'login.leadLogin')}</p>
      <div class="modal__actions">
        ${live ? '' : html`<p class="note note--warn"><span><strong>${t('login.simTitle')}</strong> ${t('login.simBody')}</span></p>`}
        <button class="btn discord-btn btn--block" type="button" data-discord-continue>${icons.discord}<span>${t(live ? 'nav.loginDiscord' : 'login.button')}</span></button>
      </div>`,
  });
  const btn = m.content.querySelector('[data-discord-continue]');
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    btn.querySelector('span').textContent = live ? t('nav.loginDiscord') : t('login.busy');
    if (live) {
      location.assign(`/api/tsa/login?next=${reason === 'admin' ? 'admin' : 'apply'}`);
      return;
    }
    await login();
    m.close();
    if (!redirect) return;
    const app = getApplication();
    location.hash = app && app.status !== 'draft' ? '#/status' : '#/apply';
  });
  return m;
}
