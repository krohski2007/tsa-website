/**
 * Global navigation: the logo IS the menu trigger (no parallel navbar). The right side
 * holds the VI / EN switch and either the login control or the user's identity.
 */
import { html, raw, delegate, on } from '../utils/dom.js';
import { icons, insignia } from './icons.js';
import { nav, site } from '../data/content.js';
import { ornaments } from '../gfx/winter.js';
import { sessionStore, getUser } from '../state/session.js';
import { applicationStore, hasUnread } from '../state/application.js';
import { recruitmentCTA, profileAccess } from '../state/cta.js';
import { prefsStore, effectsOn, setEffects } from '../state/prefs.js';
import { t, getLang, setLang, LANGS, LANG_LOCKED, onLangChange } from '../i18n/index.js';
import { asset } from '../utils/asset.js';
import { isDay, setDay } from '../utils/theme.js';
import { trapFocus } from './modal.js';
import { burstAt } from '../effects/burst.js';
import { openLogin } from './login-modal.js';
import { logout } from '../services/auth.js';
import { live } from '../services/live.js';
import { canReviewApplications } from '../state/admin-access.js';
import { initials } from '../utils/format.js';
import { musicButton } from './background-music.js';
import { atmo, barcode, bits, pixels, brackets, scribble } from '../gfx/index.js';
import { fieldMarkup } from './topo-field.js';

let current = 'home';
let menuEl, topbarEl, untrap, opener;

// The seasonal accessory belongs to the navigation, not the agency or Division artwork.
const winterBadge = (cls) => html`<span class="brand-trigger__sigil" aria-hidden="true">
  ${insignia({ cls, title: '' })}
  <svg class="santa-hat" viewBox="0 0 40 26" aria-hidden="true" focusable="false">
    <path d="M5 12C8 3 16 0 22 1S33 8 36 19L12 21Q13 13 17 8L7 15Z" fill="var(--santa-red)"/>
    <path d="M6 13Q12 6 21 5Q15 11 18 17L12 19Q13 12 17 8L7 15ZM25 4Q30 11 25 15L35 18Z" fill="var(--santa-fold)"/>
    <path d="M10 8Q17 1 23 3Q16 4 10 8Z" fill="var(--led-r)"/>
    <g fill="var(--snow)" stroke="var(--crystal-dark)" stroke-width=".8" stroke-linejoin="round">
      <path d="M10 17Q11 14 15 15Q19 12 23 14Q27 13 30 15Q36 14 38 19Q40 23 36 25Q21 20 12 23Q8 23 10 17Z"/>
      <circle cx="6" cy="14" r="5.3"/>
    </g>
    <path d="M11 20Q26 16 38 22L36 24Q22 19 12 22ZM2 15Q6 18 10 14Q8 21 2 15Z" fill="var(--ridge)"/>
  </svg>
</span>`;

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
    ${LANGS.map((l) => {
      const locked = !!LANG_LOCKED && l !== LANG_LOCKED;
      const name = locked ? t('lang.locked', { name: t(`lang.${l}Name`) }) : t(`lang.${l}Name`);
      return html`<button type="button" class="lang__btn" data-lang="${l}" aria-pressed="${String(cur === l)}" ${locked ? html`aria-disabled="true"` : ''} lang="${l}" title="${name}"><span aria-hidden="true">${l.toUpperCase()}</span><span class="sr-only">${name}</span></button>`;
    })}
  </div>`;
}

function avatar(user, dot) {
  return html`<span class="avatar" aria-hidden="true">${user.avatar ? html`<img src="${user.avatar}" alt="">` : initials(user.displayName)}${dot ? html`<span class="avatar__dot"></span>` : ''}</span>`;
}

/** Owner or admin: their chip in the topbar carries a gold role tag. */
const staffRole = (user) => (live ? (['owner', 'admin'].includes(user?.role) ? user.role : null) : canReviewApplications() ? 'owner' : null);

function renderTopbar() {
  const user = getUser();
  const staff = user ? staffRole(user) : null;
  const dot = hasUnread();
  const expanded = menuEl?.classList.contains('is-open') ? 'true' : 'false';
  topbarEl.innerHTML = String(html`
    <div class="container topbar__inner">
      <button class="brand-trigger" type="button" aria-haspopup="dialog" aria-expanded="${expanded}" aria-controls="site-menu" data-open-menu>
        ${winterBadge('brand-trigger__insignia')}
        <span class="brand-trigger__word">${site.name}</span>
        <span class="brand-trigger__hint" aria-hidden="true">${t('nav.menu')}</span>
        <span class="sr-only">${t('nav.openMenu')}</span>
      </button>
      <div class="topbar__right">
        ${musicButton()}
        <button class="theme-btn" type="button" data-theme-toggle aria-label="${t('nav.theme')}" title="${t('nav.theme')}"><i></i></button>
        ${langSwitch('topbar__lang')}
        ${user
          ? html`<button class="identity ${staff ? 'identity--staff' : ''}" type="button" aria-haspopup="menu" aria-expanded="false" data-user-menu>
              ${avatar(user, dot)}
              <span class="identity__name"><strong>${user.displayName}</strong><span>${staff ? html`<em class="identity__role">${t(`hub.roles.${staff}`)}</em>` : ''}@${user.username}</span></span>
              ${dot ? html`<span class="sr-only">${t('nav.newUpdate')}</span>` : ''}
            </button>`
          : html`<button class="login-btn" type="button" data-login>${icons.discord}<span>${t('nav.login')}</span></button>`}
      </div>
    </div>`);
}

const isActive = (n) => current === n.id;
const menuDescription = (item, locked) => {
  return t(item.sealed ? 'nav.sealedDesc' : locked ? 'nav.lockedDesc' : item.descKey);
};
const still = () => !effectsOn() || matchMedia('(prefers-reduced-motion: reduce)').matches;
const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';

/**
 * Menu (v11): a stepped index (STYLE-RULE: game menu + stepped infographic bars). Each section
 * is a navy bar running in from the left edge, shorter than the one above, ending in a numbered
 * diamond with a dotted leader. Pointing at a bar (hover or keyboard) lifts it and updates the
 * side card: big number, name, description and the section's Latin code as a ghost word, all
 * beside a sector dial whose arm turns to the pointed section. The links are the bars; the side is decoration,
 * so the menu works the same without it (and on phones, where it is hidden).
 */
const GLYPH = [
  '<path d="M20 11v18M11 20h18"/>',
  '<path d="M20 11l9 9-9 9-9-9z"/>',
  '<path d="M13 27L27 13M18 30L30 18"/>',
  '<path d="M20 12l8 15H12z"/>',
  '<path d="M20 12v8l6 4"/>',
  '<path d="M13 13h14M13 18h14M13 23h9M13 28h5"/>',
  '<circle cx="20" cy="20" r="4"/><path d="M20 10v4M20 26v4M10 20h4M26 20h4"/>',
  '<rect x="14" y="14" width="12" height="12"/><path d="M14 20h12"/>',
];
const ring = (i) => raw(`<svg class="mitem__ring" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="20" cy="20" r="18"/><circle cx="20" cy="20" r="14" stroke-dasharray="2 3" opacity=".6"/>${GLYPH[i % GLYPH.length]}</svg>`);
/** Sector dial: one arc per section, a gold arm that turns to the pointed one, a dot on the current page. */
const P = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return [(r * Math.cos(a)).toFixed(1), (r * Math.sin(a)).toFixed(1)]; };
const arc = (r, a0, a1) => { const [x0, y0] = P(r, a0); const [x1, y1] = P(r, a1); return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`; };
function dial(at, n) {
  const step = 180 / n; // a half dial on the right of the card, so no sector hides behind it
  const segs = Array.from({ length: n }, (_, i) => `<path class="mdial__seg" d="${arc(150, i * step + 3, (i + 1) * step - 3)}"/>`).join('');
  const nums = Array.from({ length: n }, (_, i) => { const [x, y] = P(184, (i + 0.5) * step); return `<text x="${x}" y="${y}">${String(i + 1).padStart(2, '0')}</text>`; }).join('');
  const ticks = Array.from({ length: 37 }, (_, i) => { const [x0, y0] = P(124, i * 5); const [x1, y1] = P(i % 9 ? 130 : 138, i * 5); return `M${x0} ${y0}L${x1} ${y1}`; }).join('');
  const [hx, hy] = P(168, (at + 0.5) * step);
  return raw(`<svg class="mdial" viewBox="-40 -215 255 430" fill="none" aria-hidden="true">
    <path class="mdial__faint" d="${arc(200, -8, 188)}"/><path class="mdial__faint" d="${arc(96, 0, 180)}" stroke-dasharray="2 5"/>
    <path class="mdial__tick" d="${ticks}"/>${segs}<g class="mdial__num">${nums}</g>
    <path class="mdial__cross" d="M0 0H60M0 -210V210"/><rect class="mdial__core" x="-5" y="-5" width="10" height="10" transform="rotate(45)"/>
    <rect class="mdial__here" x="${hx - 4}" y="${hy - 4}" width="8" height="8"/>
    <g class="mdial__arm"><path class="mdial__hit" d="${arc(150, 3, step - 3)}"/><path class="mdial__needle" d="${(() => { const [x, y] = P(140, step / 2); return `M0 0L${x} ${y}`; })()}"/></g>
  </svg>`);
}
const glyph = (i) => `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="20" cy="20" r="18" stroke-dasharray="1 2.4"/>${GLYPH[i % GLYPH.length]}</svg>`;
const chev = raw('<svg class="mitem__chev" viewBox="0 0 54 20" fill="currentColor" aria-hidden="true"><path d="M10 0h8L8 10l10 10h-8L0 10z"/><path d="M28 0h8L26 10l10 10h-8L18 10z"/><path d="M46 0h8L44 10l10 10h-8L36 10z"/></svg>');

function side(active) {
  const it = nav[active] || nav[0];
  return html`<div class="mside" aria-hidden="true" style="--a:${active}">
    ${dial(active, nav.length)}
    <span class="mside__ghost" data-mghost>${it.code}</span>
    <div class="mcard">
      ${brackets()}
      <span class="mcard__strip"><span>// SECTOR</span><b data-mcode>${it.code}</b><span class="mcard__px">${pixels('menu', 4)}</span></span>
      <span class="mcard__hero"><span class="mcard__big" data-mbig>${it.num}</span><span class="mcard__glyph" data-mglyph>${raw(glyph(active))}</span></span>
      <span class="mcard__name" data-mname>${t(it.key)}</span>
      <span class="mcard__desc" data-mdesc>${t(it.descKey)}</span>
      <span class="mcard__bar">${barcode('TSA-MENU', { h: 18, bars: 40 })}<span>${bits('menu', 12)}</span></span>
    </div>
    <span class="mside__px">${pixels('menu-b', 6)}</span>
    ${scribble(0, { cls: 'mside__sign' })}
  </div>`;
}

function renderMenu() {
  const user = getUser();
  const access = profileAccess();
  const at = Math.max(0, nav.findIndex(isActive));
  menuEl.innerHTML = String(html`
    <div class="mpanel" role="dialog" aria-modal="true" aria-label="${t('nav.siteMenu')}" id="site-menu">
      <div class="mpanel__bg" data-close-menu aria-hidden="true">${atmo('tsa-menu', { lines: 0 })}${raw(fieldMarkup())}${ornaments()}</div>
      <div class="mpanel__bar container">
        <a class="menu__brand" href="#/" aria-label="${t('nav.homeAria')}">${winterBadge('menu__insignia')}<span>${site.name}</span><span class="menu__brand-code" aria-hidden="true">// INDEX</span></a>
        <button class="menu__close" type="button" data-close-menu><span class="menu__close-x" aria-hidden="true"></span><span>${t('nav.close')}</span><kbd aria-hidden="true">Esc</kbd><span class="sr-only">${t('nav.closeMenu')}</span></button>
      </div>
      <div class="mpanel__body">
        <nav class="mpanel__nav" aria-label="${t('nav.primary')}"><p class="label mpanel__title">${t('p8.menu.title')}<span aria-hidden="true"> // ${String(at + 1).padStart(2, '0')} / ${String(nav.length).padStart(2, '0')}</span></p>
          <ol class="mlist">${nav.map((n, i) => {
            const locked = n.sealed || (n.gated && access.locked);
            return html`<li class="mitem ${isActive(n) ? 'is-active' : ''} ${locked ? 'is-locked' : ''}" style="--i:${i}"><a href="${n.href}" data-i="${i}" ${isActive(n) ? html`aria-current="page"` : ''}>
              ${ring(i)}
              <span class="mitem__text"><span class="mitem__code" aria-hidden="true">${n.code}</span><span class="mitem__name">${t(n.key)}${locked ? html`<span class="mitem__lock">${icons.lock}</span><span class="sr-only">${t('nav.locked')}</span>` : ''}</span>
              <span class="mitem__desc">${menuDescription(n, locked)}</span></span>
              ${chev}
              <span class="mitem__num"><span>${n.num}</span></span></a></li>`;
          })}</ol>
        </nav>
        ${side(at)}
      </div>
      <div class="mpanel__foot container">
        <div class="mpanel__who">${user
          ? html`<span class="identity identity--static">${avatar(user, false)}<span class="identity__name"><strong>${user.displayName}</strong><span>@${user.username}</span></span></span><button class="link" type="button" data-logout>${t('nav.logout')}</button>`
          : html`<button class="login-btn" type="button" data-login>${icons.discord}<span>${t('nav.loginDiscord')}</span></button>`}</div>
        <span class="mpanel__keys" aria-hidden="true"><kbd>↑↓</kbd><kbd>↵</kbd><kbd>Esc</kbd></span>
        <div class="mpanel__tools"><button class="theme-btn" type="button" data-theme-toggle aria-label="${t('nav.theme')}" title="${t('nav.theme')}"><i></i></button>${langSwitch()}<button class="switch" type="button" role="switch" aria-checked="${String(effectsOn())}" data-fx><span class="switch__track" aria-hidden="true"></span><span>${t('nav.effects')}</span></button></div>
      </div>
    </div>`);
}

/** Point the side card at item i. */
function point(i) {
  const d = menuEl.querySelector('.mside');
  const it = nav[i];
  if (!d || !it || d.dataset.at === String(i)) return;
  d.dataset.at = String(i);
  const set = (k, v) => { const n = d.querySelector(`[data-${k}]`); if (n) n.textContent = v; };
  set('mbig', it.num); set('mcode', it.code); set('mname', t(it.key)); set('mghost', it.code);
  const locked = it.gated && profileAccess().locked;
  set('mdesc', menuDescription(it, locked));
  d.style.setProperty('--a', String(i));
  const g = d.querySelector('[data-mglyph]'); if (g) g.innerHTML = glyph(i);
  if (still()) return;
  d.querySelector('[data-mbig]').animate([{ transform: 'translateY(30%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: OUT });
  d.querySelector('[data-mname]').animate([{ transform: 'translateX(-12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: OUT });
  g?.animate([{ transform: 'rotate(-45deg) scale(0.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: OUT });
  d.querySelector('[data-mghost]').animate([{ transform: 'translateX(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: OUT });
}

let closing = null;
export function openMenu() {
  if (menuEl.classList.contains('is-open') && !closing) return;
  if (closing) { closing.cancel(); closing = null; }
  opener = document.activeElement;
  renderMenu();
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
  panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
  menuEl.querySelectorAll('.mitem').forEach((el, i) => el.animate([{ transform: 'translateX(-105%)' }, { transform: 'none' }], { duration: 460, delay: 30 + i * 40, easing: 'cubic-bezier(0.7, 0, 0.2, 1)', fill: 'backwards' }));
  menuEl.querySelectorAll('.mdial, .mcard, .mside__ghost, .mside__sign').forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 220 + i * 70, easing: OUT, fill: 'backwards' }));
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
    if (!document.querySelector('.modal:not(.is-closing)')) document.body.classList.remove('is-locked');
  };
  if (still()) done();
  else {
    // the bars slide back out the way they came (bottom first), the side card drifts off, then the panel fades
    const items = [...menuEl.querySelectorAll('.mitem')];
    items.forEach((el, i) => el.animate([{ transform: 'none' }, { transform: 'translateX(-105%)' }], { duration: 300, delay: (items.length - 1 - i) * 22, easing: 'cubic-bezier(0.7, 0, 0.8, 0.4)', fill: 'forwards' }));
    menuEl.querySelectorAll('.mdial, .mcard, .mside__ghost, .mside__sign').forEach((el) => el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(24px)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' }));
    closing = menuEl.querySelector('.mpanel').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, delay: 150, easing: 'ease-in', fill: 'forwards' });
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
    <span class="label">${live ? getUser()?.username : t('nav.signedInSimulated')}</span>
    <a role="menuitem" href="${cta.href}">${t(cta.key)}${hasUnread() ? html`<span class="avatar__dot avatar__dot--inline" aria-label="${t('nav.newUpdate')}"></span>` : ''}</a>
    ${!access.locked ? html`<a role="menuitem" href="#/profile">${t('nav.agentProfile')}</a>` : ''}
    ${canReviewApplications() ? html`<a role="menuitem" class="user-menu__hub" href="#/admin">${t('nav.hub')}</a>` : ''}
    ${live ? '' : html`<button role="menuitem" type="button" data-demo-open>${t('demo.open')}</button>`}
    <button role="menuitem" type="button" data-logout>${t('nav.logout')}</button>`);
  topbarEl.appendChild(m);
  btn.setAttribute('aria-expanded', 'true');
  m.querySelector('a, button').focus();
  const off = (e) => {
    if (e.type === 'keydown' && e.key !== 'Escape') return;
    if (e.type === 'click' && ((m.contains(e.target) && !e.target.closest('a,button')) || btn.contains(e.target))) return;
    m.remove();
    btn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', off);
    document.removeEventListener('keydown', off);
    if (e.type === 'keydown') btn.focus();
  };
  setTimeout(() => { document.addEventListener('click', off); document.addEventListener('keydown', off); });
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
  // pointing at an entry updates the side card
  const aim = (e) => { const a = e.target.closest?.('.mitem a'); if (a && menuEl.contains(a)) point(Number(a.dataset.i)); };
  menuEl.addEventListener('pointerover', aim);
  menuEl.addEventListener('focusin', aim);

  let solid = null;
  const onScroll = () => { const s = scrollY > 24; if (s !== solid) topbarEl.classList.toggle('is-solid', solid = s); };
  on(window, 'scroll', onScroll, { passive: true });
  return { refreshBar: onScroll };
}
