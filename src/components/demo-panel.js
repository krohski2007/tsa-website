/**
 * DEMO STATE SWITCHER — previews states this frontend cannot produce on its own.
 * Remove: delete this file, src/data/demo-application.js and initDemoPanel() in main.js.
 * Toggle: footer, user menu, or Shift + D.
 */
import { html, delegate } from '../utils/dom.js';
import { icons } from './icons.js';
import { t, onLangChange } from '../i18n/index.js';
import { sessionStore } from '../state/session.js';
import { applicationStore } from '../state/application.js';
import { demoPresets } from '../data/demo-application.js';
import { demoUser } from '../data/demo-personnel.js';
import { setDemoAdmin } from '../state/admin-access.js';

const STATES = ['guest', 'logged_in', 'draft', 'submitted', 'pending_review', 'info_requested', 'approved', 'not_selected'];

function currentState() {
  const u = sessionStore.get(), a = applicationStore.get();
  if (!u) return 'guest';
  if (!a) return 'logged_in';
  return a.status;
}

function apply(state) {
  setDemoAdmin(false);
  if (state === 'guest') { applicationStore.set(null); sessionStore.set(null); return; }
  sessionStore.set({ ...demoUser, simulated: true });
  if (state === 'logged_in') { applicationStore.set(null); return; }
  const app = demoPresets[state]();
  app.seenStatus = state === 'draft' ? 'draft' : null;
  applicationStore.set(app);
}

let panel;
function draw() {
  if (!panel) return;
  const cur = currentState();
  panel.setAttribute('aria-label', t('demo.title'));
  panel.innerHTML = String(html`
    <div class="demo__head"><span class="label">${t('demo.title')}</span>
      <button class="icon-btn" type="button" data-demo-close aria-label="${t('demo.close')}">${icons.close}</button></div>
    <div class="demo__body">
      <p class="demo__warn"><strong>${t('demo.warnTitle')}</strong> ${t('demo.warnBody')}</p>
      <div class="demo__grid" role="group" aria-label="${t('demo.states')}">
        ${STATES.map((id) => html`<button type="button" data-demo-state="${id}" aria-pressed="${String(cur === id)}">${t(`demo.state.${id}`)}</button>`)}
      </div>
      <a class="btn btn--block" href="#/admin" data-demo-admin>${t('demo.tryAdmin')} ${icons.arrow}</a>
      <p class="demo__warn">${t('demo.shortcut')}</p>
    </div>`);
}

export function toggleDemoPanel(force) {
  const open = force ?? !panel;
  if (!open) { panel?.remove(); panel = null; return; }
  if (panel) return;
  panel = document.createElement('aside');
  panel.className = 'demo';
  document.body.appendChild(panel);
  draw();
  panel.querySelector('button[aria-pressed="true"]')?.focus();
}

export function initDemoPanel() {
  sessionStore.subscribe(draw);
  applicationStore.subscribe(draw);
  onLangChange(draw);
  delegate(document, 'click', '[data-demo-open]', () => { document.querySelector('.user-menu')?.remove(); toggleDemoPanel(true); });
  delegate(document, 'click', '[data-demo-close]', () => toggleDemoPanel(false));
  // "Try Admin" opens the Admin Hub; leaving it returns to the applicant status page
  const showStatus = (e, enabled) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setDemoAdmin(enabled);
    toggleDemoPanel(false);
    const target = enabled ? '#/admin' : '#/status';
    if (location.hash === target) window.dispatchEvent(new HashChangeEvent('hashchange'));
    else location.hash = target;
  };
  delegate(document, 'click', '[data-demo-admin]', (e) => showStatus(e, true));
  delegate(document, 'click', '[data-demo-exit-admin]', (e) => showStatus(e, false));
  delegate(document, 'click', '[data-demo-state]', (e, b) => {
    apply(b.dataset.demoState);
    if (location.hash.startsWith('#/admin')) location.hash = '#/status';
    else window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'D' || !e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    toggleDemoPanel();
  });
}
