/**
 * Home page network board: who is on the TSA site right now. Accounts show by name, face and the page
 * they are on (staff first, in gold); everyone else is a count. Open by default on wide screens,
 * folded to a bar on phones; the visitor's own choice is remembered. Signed-in people can hide
 * themselves (they are then counted as guests).
 */
import { html, raw, render } from '../utils/dom.js';
import { t } from '../i18n/index.js';
import { nav } from '../data/content.js';
import { initials } from '../utils/format.js';
import { getUser } from '../state/session.js';
import { effectsOn } from '../state/prefs.js';
import { brackets } from '../gfx/index.js';
import { onPresence, presenceHistory, isHidden, setHidden } from '../services/presence.js';

const OPEN_KEY = 'tsa.netboard';
const SIGNAL = 24;
const pad = (n) => String(n).padStart(2, '0');
const calm = () => !effectsOn() || document.documentElement.classList.contains('perf-lite');
const chevron = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m7 10 5 5 5-5"/></svg>';

function startsOpen() {
  try {
    const saved = localStorage.getItem(OPEN_KEY);
    if (saved) return saved === 'open';
  } catch { /* Storage is optional. */ }
  return matchMedia('(min-width: 901px)').matches;
}

/** Menu pages by their menu name; the rest (profile, status, admin) by the hub's page names. */
const OTHER_PAGES = ['status', 'profile', 'admin'];
function place(id) {
  const item = nav.find((entry) => entry.id === id);
  if (item) return t(item.key);
  return OTHER_PAGES.includes(id) ? t(`hub.where.${id}`) : '';
}

const keyOf = (p) => `${p.name}|${p.avatar}`;
function row(person, fresh) {
  const where = place(person.section);
  return html`<li class="netrow is-${person.role} ${person.me ? 'is-me' : ''} ${fresh ? 'is-fresh' : ''}">
    <span class="netrow__face" aria-hidden="true">${person.avatar ? html`<img src="${person.avatar}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : initials(person.name)}<i class="netrow__dot"></i></span>
    <span class="netrow__who"><strong>${person.name}</strong>${where ? html`<small>${t('net.at', { place: where })}</small>` : ''}</span>
    ${person.role !== 'member' ? html`<em class="netrow__role">${t(`hub.roles.${person.role}`)}</em>` : ''}
    ${person.me ? html`<em class="netrow__me">${t('net.you')}</em>` : ''}
  </li>`;
}

export function netBoardSlot() {
  const open = startsOpen();
  return html`<aside class="netboard ${open ? 'is-open' : ''}" data-netboard aria-labelledby="netboard-title">
    ${brackets({ size: 9 })}
    <button class="netboard__bar" type="button" data-net-toggle aria-expanded="${String(open)}" aria-controls="netboard-body">
      <span class="netboard__ping" aria-hidden="true"><i></i><i></i></span>
      <span class="netboard__label"><span class="netboard__code mono">${t('net.code')}</span><strong id="netboard-title">${t('net.title')}</strong></span>
      <span class="netboard__faces" aria-hidden="true" data-net-faces></span>
      <span class="netboard__total mono"><b data-net-total>--</b><span class="sr-only" data-net-sr></span></span>
      <span class="netboard__chev">${raw(chevron)}</span>
    </button>
    <div class="netboard__body" id="netboard-body" ${open ? '' : html`hidden`}>
      <div class="netboard__meter">
        <div><span class="label">${t('net.members')}</span><b class="mono" data-net-members>--</b></div>
        <div><span class="label">${t('net.guests')}</span><b class="mono" data-net-guests>--</b></div>
        <div class="netboard__signal" aria-hidden="true">${Array.from({ length: SIGNAL }, () => html`<i></i>`)}</div>
      </div>
      <ul class="netboard__list" data-net-list aria-label="${t('net.title')}" tabindex="0"></ul>
      <p class="netboard__guests" data-net-guestline></p>
      <div class="netboard__foot">
        <span class="mono" data-net-updated></span>
        <span data-net-hide-slot></span>
      </div>
    </div>
  </aside>`;
}

/** Wires the board rendered by netBoardSlot(). Returns a cleanup. */
export function mountNetBoard(board) {
  if (!board) return () => {};
  const $ = (s) => board.querySelector(s);
  const body = $('#netboard-body');
  const toggle = $('[data-net-toggle]');
  let shown = new Set();
  let last = null;
  let lastTotal = null;

  // only for signed-in people; kept in place across beats so keyboard focus stays on it
  const hideSwitch = () => {
    const slot = $('[data-net-hide-slot]');
    const current = slot.querySelector('[data-net-hide]');
    if (current && getUser()) { current.setAttribute('aria-checked', String(isHidden())); return; }
    render(slot, getUser() ? html`<button class="netboard__switch" type="button" role="switch" aria-checked="${String(isHidden())}" data-net-hide>
      <span class="netboard__track" aria-hidden="true"></span><span>${t('net.hide')}</span></button>` : '');
  };

  // a long list fades out at the edge that still has rows past it
  const fade = () => {
    const list = $('[data-net-list]');
    const more = list.scrollHeight - list.clientHeight - list.scrollTop > 4;
    list.classList.toggle('is-clipped', more);
  };

  const updated = () => {
    if (!last) return;
    const s = Math.round((Date.now() - last.at) / 1000);
    $('[data-net-updated]').textContent = last.demo ? t('net.demo') : s < 10 ? t('net.justNow') : t('net.ago', { n: s });
  };

  const draw = (snap) => {
    last = snap;
    const members = snap.people.length + snap.more;
    const total = $('[data-net-total]');
    total.textContent = pad(snap.total);
    $('[data-net-sr]').textContent = t('net.count', { n: snap.total });
    $('[data-net-members]').textContent = pad(members);
    $('[data-net-guests]').textContent = pad(snap.guests);
    if (lastTotal !== null && lastTotal !== snap.total && !calm()) {
      total.animate([{ opacity: 0.2, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
    lastTotal = snap.total;
    // up to four faces on the folded bar
    render($('[data-net-faces]'), snap.people.slice(0, 4).map((p) => html`<span class="is-${p.role}">${p.avatar ? html`<img src="${p.avatar}" alt="" referrerpolicy="no-referrer" />` : initials(p.name)}</span>`));
    // the list: rows that were not there on the last beat slide in
    const next = new Set(snap.people.map(keyOf));
    const list = $('[data-net-list]');
    const scrolled = list.scrollTop;
    render(list, html`
      ${snap.people.map((p) => row(p, shown.size > 0 && !shown.has(keyOf(p))))}
      ${snap.more ? html`<li class="netboard__more mono">${t('net.more', { n: snap.more })}</li>` : ''}
      ${!snap.people.length ? html`<li class="netboard__empty">${t('net.nobody')}</li>` : ''}`);
    list.scrollTop = scrolled;
    shown = next;
    fade();
    render($('[data-net-guestline]'), snap.guests ? html`<span class="netboard__guestdots" aria-hidden="true">${Array.from({ length: Math.min(snap.guests, 6) }, () => html`<i></i>`)}</span>${t('net.guestsLine', { n: snap.guests })}` : '');
    // signal strip: this visit's counts, scaled to the busiest moment
    const counts = presenceHistory();
    const peak = Math.max(1, ...counts);
    [...board.querySelectorAll('.netboard__signal i')].forEach((bar, i) => {
      const value = counts[counts.length - SIGNAL + i];
      bar.style.transform = `scaleY(${value === undefined ? 0.08 : Math.max(0.12, value / peak).toFixed(3)})`;
      bar.classList.toggle('is-now', i === SIGNAL - 1);
    });
    hideSwitch();
    updated();
  };

  const onToggle = () => {
    const open = !board.classList.contains('is-open');
    board.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    body.hidden = !open;
    if (open) fade();
    try { localStorage.setItem(OPEN_KEY, open ? 'open' : 'closed'); } catch { /* Storage is optional. */ }
  };
  const onClick = (event) => {
    if (event.target.closest('[data-net-toggle]')) onToggle();
    const hide = event.target.closest('[data-net-hide]');
    if (hide) {
      const next = !isHidden();
      hide.setAttribute('aria-checked', String(next));
      setHidden(next);
    }
  };
  board.addEventListener('click', onClick);
  const list = $('[data-net-list]');
  list.addEventListener('scroll', fade, { passive: true });
  const sized = new ResizeObserver(fade);
  sized.observe(list);
  const off = onPresence(draw);
  const clock = setInterval(updated, 5000);
  hideSwitch();
  return () => { off(); clearInterval(clock); sized.disconnect(); board.removeEventListener('click', onClick); };
}
