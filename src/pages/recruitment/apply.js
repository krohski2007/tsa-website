/**
 * CHARACTER APPLICATION — orchestration only.
 * One concise form (no wizard, no Division choice): TSA assigns Divisions and Teams.
 * Modules: fields.js (templates) · preview.js (live card + skin viewer) ·
 * uploads.js (validated files) · validation.js · mapping.js (→ personnel) ·
 * services/applications.js (local mock storage). Nothing leaves the browser.
 */
import { html, render, delegate, disposer } from '../../utils/dom.js';
import { winterPost } from '../../gfx/winter-post.js';
import { t, fmtDate } from '../../i18n/index.js';
import { icons, insignia } from '../../components/icons.js';
import { openLogin } from '../../components/login-modal.js';
import { statusStamp } from '../../components/status-badge.js';
import { pulse } from '../../components/rgb-effect.js';
import { burstAt } from '../../effects/burst.js';
import { getUser } from '../../state/session.js';
import { getApplication, applicationStore } from '../../state/application.js';
import { saveDraft, submitLocal, blankCharacter, canEdit } from '../../services/applications.js';
import { live } from '../../services/live.js';
import { putFile, deleteFile } from '../../services/local-files.js';
import { clampAccent } from '../../utils/color.js';
import { limits } from '../../data/content.js';
import { textField, colorField, uploadField, legacyBlock } from './fields.js';
import { previewTemplate, mountPreview } from './preview.js';
import { readAvatar, readSkin } from './uploads.js';
import { validate, REQUIRED } from './validation.js';

const clone = (o) => JSON.parse(JSON.stringify(o));

function guest(root, add) {
  render(root, html`
    <section class="page-head"><div class="container page-head__inner">
      ${winterPost('post')}
      <span class="label">${t('apply.eyebrow')}</span>
      <h1 class="t-page" data-rgb-title>${t('apply.title')}</h1>
      <p class="page-head__intro">${t('apply.guestIntro')}</p>
      ${live ? '' : html`<p class="note note--warn"><span><strong>${t('login.simTitle')}</strong> ${t('login.simBody')}</span></p>`}
      <div><button class="btn" type="button" data-start-login>${live ? '' : icons.discord}<span>${t(live ? 'login.accountTitle' : 'apply.guestButton')}</span></button></div>
    </div></section>
    <section class="section section--tight"><div class="container">
      <ol class="apply-overview">${['character', 'abilities', 'visuals'].map((k, i) => html`<li><span class="mono">0${i + 1}</span><strong>${t(`apply.sections.${k}`)}</strong><span>${t(`apply.sections.${k}Desc`)}</span></li>`)}</ol>
    </div></section>`);
  add(delegate(root, 'click', '[data-start-login]', () => openLogin({ reason: 'apply' })));
}

function locked(root, app) {
  render(root, html`
    <section class="page-head"><div class="container page-head__inner">
      ${winterPost('post')}
      <span class="label">${t('apply.eyebrow')}</span>
      <h1 class="t-page" data-rgb-title>${t('apply.lockedTitle')}</h1>
      <p class="page-head__intro">${t('apply.lockedBody')}</p>
      <div>${statusStamp(app.status, { demo: !!app.demo })}</div>
      <div><a class="btn" href="#/status">${t('cta.status')} ${icons.arrow}</a></div>
    </div></section><div class="section--tight"></div>`);
}

function confirmation(root, app, edited) {
  render(root, html`
    <section class="received"><div class="container received__inner">
      ${insignia({ cls: 'received__insignia', title: t('a11y.insignia') })}
      <p class="label">${app.id} · ${fmtDate(app.updatedAt)}</p>
      <h1 class="t-page" data-rgb-title>${t(live ? 'adminFlow.sent' : edited ? 'apply.done.titleEdited' : 'apply.done.title')}</h1>
      ${live ? '' : html`<span class="stamp">${t('apply.done.stamp')}</span><p class="note note--warn"><span><strong>${t('apply.done.noteTitle')}</strong> ${t('apply.done.noteBody')}</span></p>`}
      <div class="received__actions"><a class="btn" href="#/status">${t('cta.status')} ${icons.arrow}</a><a class="btn btn--ghost" href="#/">${t('common.home')}</a></div>
    </div></section>`);
  pulse(root.querySelector('[data-rgb-title]'), { duration: 1000, strength: 8 });
  window.scrollTo({ top: 0 });
  // confirmation moment: a prism burst from the insignia (v4.0)
  requestAnimationFrame(() => burstAt(root.querySelector('.received__insignia'), { size: 'lg' }));
}

export default async function applyPage(root, { setTitle }) {
  setTitle(t('apply.title'));
  const add = disposer();
  if (!getUser()) { guest(root, add); return () => add.run(); }
  const existing = getApplication();
  if (existing && !canEdit(existing)) { locked(root, existing); return () => add.run(); }

  const c = existing ? { ...blankCharacter(), ...clone(existing.character) } : blankCharacter();
  const editingSubmitted = existing?.status === 'submitted';
  let saveTimer = 0;

  render(root, html`
    <section class="page-head page-head--compact"><div class="container page-head__inner">
      ${winterPost('post')}
      <div class="page-head__eyebrow"><span class="label">${t('apply.eyebrow')}</span>${editingSubmitted ? html`<span class="stamp">${t('apply.editingSubmitted')}</span>` : ''}</div>
      <h1 class="t-page" data-rgb-title>${t('apply.title')}</h1>
      <p class="page-head__intro">${t('apply.intro')}</p>
    </div></section>
    <div class="container capply">
      <form class="capply__form" novalidate data-form>
        <nav class="aprog" aria-label="${t('apply.progress.label')}" data-aprog>
          <ol class="aprog__steps">
            ${[['sec-character', '01', 'apply.sections.character'], ['sec-abilities', '02', 'apply.sections.abilities'], ['sec-visuals', '03', 'apply.sections.visuals']].map(([id, n, k]) => html`
              <li><button type="button" class="aprog__step" data-aprog-go="${id}"><span class="aprog__n">${n}</span><span class="aprog__t">${t(k)}</span></button></li>`)}
          </ol>
          <span class="aprog__count" data-aprog-count aria-live="polite"></span>
          <span class="aprog__bar" aria-hidden="true"><span data-aprog-fill></span></span>
        </nav>
        ${legacyBlock(existing?.legacy)}
        <section class="fsec" aria-labelledby="sec-character">
          <header class="fsec__head"><span class="fsec__num">01</span><h2 class="fsec__title" id="sec-character">${t('apply.sections.character')}</h2></header>
          ${textField(c, 'name', { required: true, max: limits.name })}
          ${textField(c, 'callsign', { max: limits.callsign })}
          ${textField(c, 'description', { required: true, area: true, rows: 5, max: limits.description })}
        </section>
        <section class="fsec" aria-labelledby="sec-abilities">
          <header class="fsec__head"><span class="fsec__num">02</span><h2 class="fsec__title" id="sec-abilities">${t('apply.sections.abilities')}</h2></header>
          ${textField(c, 'weapon', { required: true, max: limits.weapon })}
          ${textField(c, 'power', { required: true, area: true, rows: 5, max: limits.power })}
          ${colorField(c)}
        </section>
        <section class="fsec" aria-labelledby="sec-visuals">
          <header class="fsec__head"><span class="fsec__num">03</span><h2 class="fsec__title" id="sec-visuals">${t('apply.sections.visuals')}</h2></header>
          <div class="uploads" data-uploads>${uploadField(c, 'avatar')}${uploadField(c, 'skin')}</div>
        </section>
        <div class="capply__submit">
          <p class="note"><span><strong>${t('apply.assignTitle')}</strong> ${t('apply.assignBody')}</span></p>
          <p class="note note--warn"><span>${live ? t('adminFlow.lorePolicy') : html`<strong>${t('apply.localTitle')}</strong> ${t('apply.localBody')}`}</span></p>
          <div class="capply__actions">
            <p class="apply__saved label" aria-live="polite" data-saved>${existing ? t('apply.savedFrom', { date: fmtDate(existing.updatedAt) }) : t('apply.autosave')}</p>
            <button type="submit" class="btn" data-submit>${t(live ? 'adminFlow.submit' : editingSubmitted ? 'apply.saveChanges' : 'apply.submit')} ${icons.arrow}</button>
          </div>
        </div>
      </form>
      <div class="capply__aside" data-aside>${previewTemplate(c, existing)}</div>
    </div>`);

  const form = root.querySelector('[data-form]');
  const savedEl = root.querySelector('[data-saved]');
  const preview = await mountPreview(root.querySelector('[data-aside]'), c);
  add(() => preview.dispose());

  const persist = () => {
    try {
      saveDraft(clone(c));
      const err = applicationStore.error();
      savedEl.textContent = err ? t('apply.errors.storage') : t('apply.savedAt', { time: new Date().toLocaleTimeString(document.documentElement.lang, { hour: '2-digit', minute: '2-digit' }) });
    } catch { savedEl.textContent = t('apply.lockedTitle'); }
  };
  const autosave = () => { clearTimeout(saveTimer); saveTimer = setTimeout(persist, 500); };
  // Flush on unmount (route change or language switch) so no keystroke is lost.
  add(() => { if (saveTimer) { clearTimeout(saveTimer); persist(); } });

  const clearError = (k) => {
    const f = form.querySelector(`[data-field="${k}"]`);
    f?.classList.remove('has-error');
    f?.querySelector('.field__error[data-gen]')?.remove();
    f?.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
  };
  const showErrors = (e) => {
    Object.keys(c).forEach(clearError);
    Object.entries(e).forEach(([k, key]) => {
      const f = form.querySelector(`[data-field="${k}"]`);
      if (!f) return;
      f.classList.add('has-error');
      const p = document.createElement('p');
      p.className = 'field__error'; p.dataset.gen = '1'; p.id = `err-${k}`;
      p.textContent = t(key, { max: limits[k] });
      f.appendChild(p);
      const input = f.querySelector('input, textarea');
      if (input) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', `${input.getAttribute('aria-describedby') || ''} err-${k}`.trim()); }
    });
    const first = form.querySelector('.has-error input, .has-error textarea');
    first?.focus();
    return Object.keys(e).length === 0;
  };

  add(delegate(form, 'input', '[data-k]', (e, el) => {
    const k = el.dataset.k;
    c[k] = el.value;
    const cnt = form.querySelector(`[data-counter="${k}"]`);
    if (cnt) { cnt.textContent = `${el.value.length}/${limits[k]}`; cnt.classList.toggle('is-near', el.value.length > limits[k] * 0.9); }
    clearError(k);
    preview.update(k, c);
    autosave();
  }));

  const applyAccent = (hex, preset) => {
    c.accent = clampAccent(hex);
    c.accentPreset = preset;
    form.querySelector('[data-accent-hex]').textContent = c.accent;
    form.querySelectorAll('[data-preset]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.preset === preset)));
    preview.update('accent', c);
    autosave();
  };
  add(delegate(form, 'click', '[data-accent]', (e, b) => { applyAccent(b.dataset.accent, b.dataset.preset); form.querySelector('[data-custom-color]').value = c.accent; }));
  add(delegate(form, 'input', '[data-custom-color]', (e, el) => applyAccent(el.value, 'custom')));
  add(delegate(form, 'change', '[data-custom-color]', (e, el) => { el.value = c.accent; }));

  const redrawUploads = (focusKind) => {
    render(form.querySelector('[data-uploads]'), html`${uploadField(c, 'avatar')}${uploadField(c, 'skin')}`);
    if (focusKind) form.querySelector(`[data-upload="${focusKind}"]`)?.closest('label')?.focus?.();
  };
  const uploadError = (kind, res) => {
    const el = form.querySelector(`[data-upload-error="${kind}"]`);
    el.textContent = t(res.error, res.vars);
    el.hidden = false;
  };
  add(delegate(form, 'change', '[data-upload]', async (e, input) => {
    const kind = input.dataset.upload;
    const file = input.files?.[0];
    if (!file) return;
    if (kind === 'avatar') {
      const r = await readAvatar(file);
      if (!r.ok) return uploadError(kind, r);
      c.avatar = r.dataUrl;
    } else if (kind === 'skin') {
      const r = await readSkin(file);
      if (!r.ok) return uploadError(kind, r);
      c.skin = r.dataUrl; c.skinName = `${file.name.slice(0, 80)} · ${r.width}×${r.height}`;
    }
    preview.update(kind, c);
    redrawUploads(kind);
    persist();
  }));
  add(delegate(form, 'click', '[data-remove]', async (e, b) => {
    const kind = b.dataset.remove;
    if (kind === 'avatar') c.avatar = '';
    if (kind === 'skin') { c.skin = null; c.skinName = ''; }
    preview.update(kind, c);
    redrawUploads();
    persist();
  }));

  // Sticky progress: required answers filled, the section in view, jump to a section.
  const prog = form.querySelector('[data-aprog]');
  const updateProgress = () => {
    const done = REQUIRED.filter((k) => String(c[k] || '').trim().length > 0).length;
    prog.querySelector('[data-aprog-count]').textContent = done === REQUIRED.length ? t('apply.progress.ready') : t('apply.progress.count', { n: done, total: REQUIRED.length });
    prog.querySelector('[data-aprog-fill]').style.transform = `scaleX(${done / REQUIRED.length})`;
    prog.classList.toggle('is-ready', done === REQUIRED.length);
  };
  updateProgress();
  add(delegate(form, 'input', '[data-k]', () => updateProgress()));
  add(delegate(prog, 'click', '[data-aprog-go]', (e, b) => {
    const target = root.querySelector(`#${b.dataset.aprogGo}`)?.closest('.fsec');
    if (!target) return;
    const y = target.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h')) || 76) - prog.offsetHeight - 12;
    window.scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    target.querySelector('input, textarea, button')?.focus({ preventScroll: true });
  }));
  const secIO = new IntersectionObserver((ents) => {
    ents.forEach((en) => {
      if (!en.isIntersecting) return;
      const id = en.target.getAttribute('aria-labelledby');
      prog.querySelectorAll('[data-aprog-go]').forEach((b) => {
        const on = b.dataset.aprogGo === id;
        b.classList.toggle('is-current', on);
        if (on) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-35% 0px -55% 0px' });
  form.querySelectorAll('.fsec').forEach((sec) => secIO.observe(sec));
  add(() => secIO.disconnect());

  add(delegate(form, 'submit', 'form, [data-form]', async (e) => {
    e.preventDefault();
    if (!showErrors(validate(c))) return;
    const btn = form.querySelector('[data-submit]');
    btn.disabled = true;
    btn.textContent = t('apply.saving');
    clearTimeout(saveTimer); saveTimer = 0;
    persist();
    try {
      const app = await submitLocal();
      confirmation(root, app, editingSubmitted);
    } catch (error) {
      btn.disabled = false;
      btn.textContent = t(live ? 'adminFlow.submit' : 'apply.submit');
      const notice = document.createElement('p');
      notice.setAttribute('role', 'alert');
      notice.textContent = error.message;
      btn.after(notice);
    }
  }));

  return () => add.run();
}
