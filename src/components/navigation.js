/**
 * Global navigation: the logo IS the menu trigger (no parallel navbar). The right side
 * holds the VI / EN switch and either the login control or the user's identity.
 */
import { html, raw, delegate, on } from '../utils/dom.js';
import { icons, insignia } from './icons.js';
import { nav, site } from '../data/content.js';
import { sessionStore, getUser } from '../state/session.js';
import { applicationStore, hasUnread } from '../state/application.js';
import { recruitmentCTA, profileAccess } from '../state/cta.js';
import { prefsStore, effectsOn, setEffects } from '../state/prefs.js';
import { t, getLang, setLang, LANGS, onLangChange } from '../i18n/index.js';
import { asset } from '../utils/asset.js';
import { isDay, setDay } from '../utils/theme.js';
import { trapFocus } from './modal.js';
import { burstAt } from '../effects/burst.js';
import { openLogin } from './login-modal.js';
import { logout } from '../services/auth.js';
import { initials } from '../utils/format.js';

let current = 'home';
let menuEl, topbarEl, untrap, opener;

export function ctaButton(cls = 'btn', { arrow = true } = {}) {
  const c = recruitmentCTA();
  return html`<a class="${cls}" href="${c.href}" data-cta="${c.action}" data-cta-key="${c.key}">${t(c.key)}${arrow ? icons.arrow : ''}</a>`;
}

/** Guests get the login modal first, from any [data-cta="login"]. */
export function bindCTA() {
  return delegate(document, 'click', '[data-cta="login"]', (e) => {
    e.preventDefault();
    closeMenu(false);
    openLogin({ reason: 'apply' });
  });
}

/** Accessible VI / EN switch (a two-button group with aria-pressed). */
export function langSwitch(cls = '') {
  const cur = getLang();
  return html`<div class="lang ${cls}" role="group" aria-label="${t('lang.label')}">
    ${LANGS.map((l) => html`<button type="button" class="lang__btn" data-lang="${l}" aria-pressed="${String(cur === l)}" lang="${l}" title="${t(`lang.${l}Name`)}"><span aria-hidden="true">${l.toUpperCase()}</span><span class="sr-only">${t(`lang.${l}Name`)}</span></button>`)}
  </div>`;
}

function avatar(user, dot) {
  return html`<span class="avatar" aria-hidden="true">${user.avatar ? html`<img src="${user.avatar}" alt="">` : initials(user.displayName)}${dot ? html`<span class="avatar__dot"></span>` : ''}</span>`;
}

function renderTopbar() {
  const user = getUser();
  const dot = hasUnread();
  const expanded = menuEl?.classList.contains('is-open') ? 'true' : 'false';
  topbarEl.innerHTML = String(html`
    <div class="container topbar__inner">
      <button class="brand-trigger" type="button" aria-haspopup="dialog" aria-expanded="${expanded}" aria-controls="site-menu" data-open-menu>
        <span class="brand-trigger__sigil" aria-hidden="true">${insignia({ cls: 'brand-trigger__insignia', title: '' })}</span>
        <span class="brand-trigger__word">${site.name}</span>
        <span class="brand-trigger__hint" aria-hidden="true">${t('nav.menu')}</span>
        <span class="sr-only">${t('nav.openMenu')}</span>
      </button>
      <div class="topbar__right">
        <button class="theme-btn" type="button" data-theme-toggle aria-label="${t('nav.theme')}" title="${t('nav.theme')}"><i></i></button>
        ${langSwitch('topbar__lang')}
        ${user
          ? html`<button class="identity" type="button" aria-haspopup="menu" aria-expanded="false" data-user-menu>
              ${avatar(user, dot)}
              <span class="identity__name"><strong>${user.displayName}</strong><span>@${user.username}</span></span>
              ${dot ? html`<span class="sr-only">${t('nav.newUpdate')}</span>` : ''}
            </button>`
          : html`<button class="login-btn" type="button" data-login>${icons.discord}<span>${t('nav.login')}</span></button>`}
      </div>
    </div>`);
}

const isActive = (n) => current === n.id;
const still = () => !effectsOn() || matchMedia('(prefers-reduced-motion: reduce)').matches;
const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';

/**
 * Menu (v8): a time dial and an index. Each section owns one hour mark on the dial; pointing
 * at a section (hover or keyboard) swings the hand there. The links are the plain list on
 * the right, so the dial is decoration and the menu works the same without it (and on phones).
 */
function dial(active) {
  const n = nav.length;
  const marks = nav.map((it, i) => {
    const a = (i / n) * 360;
    return `<g transform="rotate(${a} 300 300)"><path d="M300 34v26" class="mdial__tick ${it.id === current ? 'is-on' : ''}"/><text x="300" y="92" transform="rotate(${-a} 300 92)" text-anchor="middle" dominant-baseline="middle" class="mdial__num">${it.num}</text></g>`;
  }).join('');
  const fine = Array.from({ length: 64 }, (_, i) => `<path d="M300 22v6" transform="rotate(${i * 5.625} 300 300)"/>`).join('');
  return raw(`<div class="mdial" aria-hidden="true" style="--turn:${(active / n) * 360}deg">
    <svg viewBox="0 0 600 600"><circle cx="300" cy="300" r="290" class="mdial__ring"/><circle cx="300" cy="300" r="236" class="mdial__ring mdial__ring--faint"/><circle cx="300" cy="300" r="150" class="mdial__ring mdial__ring--faint"/>
      <g class="mdial__fine">${fine}</g>${marks}
      <g class="mdial__spin"><circle cx="300" cy="300" r="200" class="mdial__dash"/></g></svg>
    <span class="mdial__hand"><i></i></span>
    <span class="mdial__core">${insignia({ title: '', strokeWidth: 1.2 })}</span>
  </div>`);
}

function renderMenu() {
  const user = getUser();
  const access = profileAccess();
  const at = Math.max(0, nav.findIndex(isActive));
  menuEl.innerHTML = String(html`
    <div class="mpanel" role="dialog" aria-modal="true" aria-label="${t('nav.siteMenu')}" id="site-menu">
      <div class="mpanel__bg" data-close-menu aria-hidden="true"></div>
      <div class="mpanel__bar container">
        <a class="menu__brand" href="#/" aria-label="${t('nav.homeAria')}">${insignia({ cls: 'menu__insignia', title: '' })}<span>${site.name}</span></a>
        <button class="menu__close" type="button" data-close-menu><span class="menu__close-x" aria-hidden="true"></span><span>${t('nav.close')}</span><kbd aria-hidden="true">Esc</kbd><span class="sr-only">${t('nav.closeMenu')}</span></button>
      </div>
      <div class="mpanel__body container">
        ${dial(at)}
        <nav class="mpanel__nav" aria-label="${t('nav.primary')}"><p class="label mpanel__title">${t('p8.menu.title')}</p>
          <ol class="mlist">${nav.map((n, i) => {
            const locked = n.gated && access.locked;
            return html`<li class="mitem ${isActive(n) ? 'is-active' : ''}" style="--i:${i}"><a href="${n.href}" data-i="${i}" ${isActive(n) ? html`aria-current="page"` : ''}>
              <span class="mitem__num">${n.num}</span><span class="mitem__name">${t(n.key)}${locked ? html`<span class="mitem__lock">${icons.lock}</span><span class="sr-only">${t('nav.locked')}</span>` : ''}</span>
              <span class="mitem__desc">${locked ? t('nav.lockedDesc') : t(n.descKey)}</span></a></li>`;
          })}</ol>
        </nav>
      </div>
      <div class="mpanel__foot container">
        <div class="mpanel__who">${user
          ? html`<span class="identity identity--static">${avatar(user, false)}<span class="identity__name"><strong>${user.displayName}</strong><span>@${user.username}</span></span></span><button class="link" type="button" data-logout>${t('nav.logout')}</button>`
          : html`<button class="login-btn" type="button" data-login>${icons.discord}<span>${t('nav.loginDiscord')}</span></button>`}</div>
        <div class="mpanel__tools"><button class="theme-btn" type="button" data-theme-toggle aria-label="${t('nav.theme')}" title="${t('nav.theme')}"><i></i></button>${langSwitch()}<button class="switch" type="button" role="switch" aria-checked="${String(effectsOn())}" data-fx><span class="switch__track" aria-hidden="true"></span><span>${t('nav.effects')}</span></button></div>
      </div>
    </div>`);
}

/** Swing the dial hand to item i (shortest way round, so it never spins backwards a full turn). */
let turn = 0;
function point(i) {
  const d = menuEl.querySelector('.mdial');
  if (!d) return;
  const target = (i / nav.length) * 360;
  let delta = ((target - (turn % 360)) + 540) % 360 - 180;
  turn += delta;
  d.style.setProperty('--turn', `${turn}deg`);
  menuEl.querySelectorAll('.mdial__tick').forEach((tk, k) => tk.classList.toggle('is-on', k === i));
}

let closing = null;
export function openMenu() {
  if (menuEl.classList.contains('is-open') && !closing) return;
  if (closing) { closing.cancel(); closing = null; }
  opener = document.activeElement;
  renderMenu();
  turn = (Math.max(0, nav.findIndex(isActive)) / nav.length) * 360;
  void menuEl.offsetWidth;
  menuEl.classList.add('is-open');
  menuEl.removeAttribute('inert');
  document.body.classList.add('is-locked', 'menu-open');
  topbarEl.querySelector('[data-open-menu]')?.setAttribute('aria-expanded', 'true');
  untrap = trapFocus(menuEl);
  setTimeout(() => menuEl.querySelector('.mitem.is-active a, .mitem a')?.focus({ preventScroll: true }), 60);
  if (still()) return;
  burstAt(topbarEl.querySelector('.brand-trigger__insignia'), { size: 'sm' });
  const panel = menuEl.querySelector('.mpanel');
  panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
  menuEl.querySelector('.mdial').animate([{ opacity: 0, transform: 'rotate(-40deg) scale(0.9)' }, { opacity: 1, transform: 'none' }], { duration: 1100, easing: OUT });
  menuEl.querySelectorAll('.mitem').forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 80 + i * 40, easing: OUT, fill: 'backwards' }));
}

export function closeMenu(restore = true) {
  if (!menuEl?.classList.contains('is-open') || closing) return;
  menuEl.setAttribute('inert', '');
  untrap?.();
  topbarEl.querySelector('[data-open-menu]')?.setAttribute('aria-expanded', 'false');
  const done = () => {
    closing = null;
    menuEl.classList.remove('is-open');
    document.body.classList.remove('menu-open');
    if (!document.querySelector('.modal')) document.body.classList.remove('is-locked');
  };
  if (still()) done();
  else {
    closing = menuEl.querySelector('.mpanel').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-in', fill: 'forwards' });
    closing.finished.then(() => { closing?.cancel?.(); done(); }).catch(() => {});
  }
  if (restore) opener?.focus?.({ preventScroll: true });
}

function toggleUserMenu(btn) {
  const existing = document.querySelector('.user-menu');
  if (existing) { existing.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
  const cta = recruitmentCTA();
  const access = profileAccess();
  const m = document.createElement('div');
  m.className = 'user-menu';
  m.setAttribute('role', 'menu');
  m.innerHTML = String(html`
    <span class="label">${t('nav.signedInSimulated')}</span>
    <a role="menuitem" href="${cta.href}">${t(cta.key)}${hasUnread() ? html`<span class="avatar__dot avatar__dot--inline" aria-label="${t('nav.newUpdate')}"></span>` : ''}</a>
    ${!access.locked ? html`<a role="menuitem" href="#/profile">${t('nav.agentProfile')}</a>` : ''}
    <button role="menuitem" type="button" data-demo-open>${t('demo.open')}</button>
    <button role="menuitem" type="button" data-logout>${t('nav.logout')}</button>`);
  topbarEl.appendChild(m);
  btn.setAttribute('aria-expanded', 'true');
  m.querySelector('a, button').focus();
  const off = (e) => {
    if (e.type === 'keydown' && e.key !== 'Escape') return;
    if (e.type === 'click' && ((m.contains(e.target) && !e.target.closest('a,button')) || btn.contains(e.target))) return;
    m.remove();
    btn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', off, true);
    document.removeEventListener('keydown', off);
    if (e.type === 'keydown') btn.focus();
  };
  setTimeout(() => { document.addEventListener('click', off, true); document.addEventListener('keydown', off); });
}

export function setActive(id) {
  current = id;
  if (menuEl?.classList.contains('is-open')) renderMenu();
}

export function initNavigation() {
  topbarEl = document.getElementById('topbar');
  menuEl = document.getElementById('menu-root');
  menuEl.className = 'menu';
  menuEl.setAttribute('inert', '');
  renderTopbar();

  const rerender = () => {
    renderTopbar();
    if (menuEl.classList.contains('is-open')) {
      const focusedLang = document.activeElement?.dataset?.lang;
      renderMenu();
      if (focusedLang) menuEl.querySelector(`[data-lang="${focusedLang}"]`)?.focus();
    }
  };
  sessionStore.subscribe(rerender);
  applicationStore.subscribe(rerender);
  prefsStore.subscribe(rerender);
  onLangChange(() => {
    const topFocus = document.activeElement?.closest?.('.topbar') ? document.activeElement.dataset.lang : null;
    rerender();
    if (topFocus) topbarEl.querySelector(`[data-lang="${topFocus}"]`)?.focus();
  });

  delegate(document, 'click', '[data-theme-toggle]', () => setDay(!isDay()));
  delegate(document, 'click', '[data-open-menu]', () => openMenu());
  delegate(document, 'click', '[data-close-menu]', () => closeMenu());
  delegate(menuEl, 'click', 'a[href^="#"]', (e, a) => { if (a.dataset.cta !== 'login') closeMenu(false); });
  delegate(document, 'click', '[data-login]', () => { closeMenu(false); openLogin({ reason: 'login' }); });
  delegate(document, 'click', '[data-user-menu]', (e, b) => toggleUserMenu(b));
  delegate(document, 'click', '[data-lang]', (e, b) => setLang(b.dataset.lang));
  delegate(document, 'click', '[data-logout]', async () => {
    closeMenu(false);
    document.querySelector('.user-menu')?.remove();
    await logout();
    location.hash = '#/';
  });
  delegate(document, 'click', '[data-fx]', (e, b) => {
    const next = !effectsOn();
    setEffects(next);
    b.setAttribute('aria-checked', String(next));
  });
  on(document, 'keydown', (e) => {
    if (!menuEl.classList.contains('is-open')) return;
    if (e.key === 'Escape') { closeMenu(); return; }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const all = [...menuEl.querySelectorAll('.mitem a')];
    const i = all.indexOf(document.activeElement);
    all[i < 0 ? 0 : (i + step + all.length) % all.length].focus({ preventScroll: true });
  });
  // pointing at an entry swings the dial hand to it
  const aim = (e) => { const a = e.target.closest?.('.mitem a'); if (a && menuEl.contains(a)) point(Number(a.dataset.i)); };
  menuEl.addEventListener('pointerover', aim);
  menuEl.addEventListener('focusin', aim);

  let solid = null;
  const onScroll = () => { const s = scrollY > 24; if (s !== solid) topbarEl.classList.toggle('is-solid', solid = s); };
  on(window, 'scroll', onScroll, { passive: true });
  return { refreshBar: onScroll };
}
