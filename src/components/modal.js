import { icons } from './icons.js';
import { html } from '../utils/dom.js';
import { t } from '../i18n/index.js';
import { still } from '../effects/motion.js';

const DROP_MS = 170; // matches --t-drop: the exit runs, then the node goes

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/** Traps Tab within `root`. Returns a disposer. */
export function trapFocus(root) {
  const onKey = (e) => {
    if (e.key !== 'Tab') return;
    const items = [...root.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  root.addEventListener('keydown', onKey);
  return () => root.removeEventListener('keydown', onKey);
}

/** Accessible modal dialog with focus trap, Escape and focus restore. */
export function openModal({ label, body, onClose }) {
  const opener = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'modal';
  wrap.innerHTML = String(html`
    <div class="modal__backdrop" data-close></div>
    <div class="modal__card" role="dialog" aria-modal="true" aria-label="${label}">
      <button class="icon-btn modal__close" type="button" data-close aria-label="${t('a11y.closeDialog')}">${icons.close}</button>
      <div class="modal__content"></div>
    </div>`);
  const content = wrap.querySelector('.modal__content');
  content.innerHTML = String(body);
  document.getElementById('overlay-root').appendChild(wrap);
  document.body.classList.add('is-locked');
  const untrap = trapFocus(wrap);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    untrap();
    document.removeEventListener('keydown', onEsc);
    // the card drops back while the backdrop fades; it no longer counts as open from this moment
    wrap.classList.add('is-closing');
    if (still()) wrap.remove(); else setTimeout(() => wrap.remove(), DROP_MS);
    if (!document.querySelector('.modal:not(.is-closing), .menu.is-open')) document.body.classList.remove('is-locked');
    opener?.focus?.();
    onClose?.();
  };
  const onEsc = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onEsc);
  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  const firstAction = wrap.querySelector('.modal__content button, .modal__content a, .modal__content input') || wrap.querySelector('.modal__close');
  setTimeout(() => firstAction.focus(), 30);
  return { root: wrap, content, close };
}

export function toast(message, ms = 3200) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.textContent = message;
  document.body.appendChild(t);
  setTimeout(() => {
    t.classList.add('is-leaving');
    setTimeout(() => t.remove(), still() ? 0 : DROP_MS);
  }, ms);
}
