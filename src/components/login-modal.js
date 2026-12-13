import { openModal } from './modal.js';
import { icons } from './icons.js';
import { html } from '../utils/dom.js';
import { t } from '../i18n/index.js';
import { login, loginEtmi } from '../services/auth.js';
import { getApplication } from '../state/application.js';
import { live } from '../services/live.js';

const authErrors = new Set(['username', 'password', 'rateLimit', 'register', 'credentials']);

export function openLogin({ reason = 'apply', redirect = true, next = reason === 'apply' ? 'apply' : 'status' } = {}) {
  const title = t(live ? 'login.accountTitle' : 'login.title');
  const m = openModal({
    label: title,
    body: html`
      <div class="motif"><span class="diamond"></span><span class="label">${t('login.eyebrow')}</span></div>
      <h2 class="modal__title">${title}</h2>
      <p class="modal__body">${t(reason === 'apply' ? 'login.leadApply' : 'login.leadLogin')}</p>
      <div class="modal__actions">
        ${live ? '' : html`<p class="note note--warn"><span><strong>${t('login.simTitle')}</strong> ${t('login.simBody')}</span></p>`}
        <button class="btn discord-btn btn--block" type="button" data-discord-continue>${icons.discord}<span>${t(live ? 'nav.loginDiscord' : 'login.button')}</span></button>
        ${live ? html`<p class="etmi-or" aria-hidden="true"><span>${t('login.etmi.or')}</span></p>
        <div class="etmi-pick" role="group" aria-label="${t('login.etmi.title')}">
          <button class="btn btn--dark" type="button" data-etmi-mode="login" aria-pressed="false" aria-expanded="false" aria-controls="etmi-form">${t('login.etmi.pickLogin')}</button>
          <button class="btn btn--ghost" type="button" data-etmi-mode="register" aria-pressed="false" aria-expanded="false" aria-controls="etmi-form">${t('login.etmi.pickRegister')}</button>
        </div>
        <div class="etmi-login" id="etmi-form" hidden>
          <form class="etmi-login__form" data-etmi-form>
            <label class="field"><span>${t('login.etmi.username')}</span><input class="input" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24" required /></label>
            <label class="field"><span>${t('login.etmi.password')}</span><input class="input" type="password" name="password" autocomplete="current-password" maxlength="256" required /></label>
            <p class="field__hint" data-etmi-hint hidden>${t('login.etmi.rules')}</p>
            <p role="alert" class="etmi-login__error" data-etmi-error></p>
            <button class="btn btn--block" type="submit">${t('login.etmi.login')}</button>
          </form>
        </div>` : ''}
      </div>`,
  });
  if (live) {
    const form = m.content.querySelector('[data-etmi-form]');
    const password = form.elements.password;
    const submit = form.querySelector('[type="submit"]');
    const error = form.querySelector('[data-etmi-error]');
    const modes = [...m.content.querySelectorAll('[data-etmi-mode]')];
    const panel = m.content.querySelector('#etmi-form');
    let mode = null;
    modes.forEach((button) => button.addEventListener('click', () => {
      // the same button again folds the form away
      const open = mode !== button.dataset.etmiMode;
      mode = open ? button.dataset.etmiMode : null;
      panel.hidden = !open;
      modes.forEach((item) => {
        const on = open ? item === button : item.dataset.etmiMode === 'login';
        item.setAttribute('aria-pressed', String(open && item === button));
        item.setAttribute('aria-expanded', String(open && item === button));
        item.classList.toggle('btn--dark', on); item.classList.toggle('btn--ghost', !on);
      });
      if (!open) return;
      const creating = mode === 'register';
      password.autocomplete = creating ? 'new-password' : 'current-password';
      password.minLength = creating ? 15 : 1;
      form.querySelector('[data-etmi-hint]').hidden = !creating;
      submit.textContent = t(`login.etmi.${mode}`);
      error.textContent = '';
      form.elements.username.focus();
    }));
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      submit.disabled = true;
      modes.forEach((button) => { button.disabled = true; });
      error.textContent = '';
      try {
        await loginEtmi(mode, form.elements.username.value, password.value);
        if (!form.isConnected) return;
        m.close();
        if (redirect && location.hash !== `#/${next}`) location.hash = `#/${next}`;
        else window.dispatchEvent(new HashChangeEvent('hashchange'));
      } catch (reason) {
        error.textContent = t(`login.etmi.errors.${authErrors.has(reason.code) ? reason.code : 'generic'}`);
        password.value = '';
        password.focus();
      } finally {
        submit.disabled = false;
        modes.forEach((button) => { button.disabled = false; });
      }
    });
  }
  const btn = m.content.querySelector('[data-discord-continue]');
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    btn.querySelector('span').textContent = live ? t('nav.loginDiscord') : t('login.busy');
    if (live) {
      location.assign(`/api/tsa/login?next=${encodeURIComponent(next)}`);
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
