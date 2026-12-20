/**
 * The agent network dock: a launcher fixed to the lower right of every page (live dot, how many are
 * online, a few faces) and the panel it opens. The panel has two views:
 *  - the network: your own card, the people you pinned, everyone else online, the guest count;
 *  - a dossier: one person's public profile (status, page, their agent's Division, Team and role).
 * Pins live in this browser. Open by default on desktop (the choice is remembered), folded on phones.
 */
import { html, raw, render } from '../utils/dom.js';
import { t, getLang, fmtDate, onLangChange } from '../i18n/index.js';
import { nav } from '../data/content.js';
import { getTeamByNumber, getDivision, teamLabel } from '../data/organization.js';
import { roleName } from '../services/roster.js';
import { initials } from '../utils/format.js';
import { getUser, sessionStore } from '../state/session.js';
import { effectsOn } from '../state/prefs.js';
import { brackets } from '../gfx/index.js';
import { flake, icicles } from '../gfx/lights.js';
import { aura } from '../gfx/aura.js';
import {
  onPresence, presenceHistory, isHidden, setHidden, getPins, togglePin, loadProfile,
} from '../services/presence.js';

const OPEN_KEY = 'tsa.netdock';
const SIGNAL = 20;
const SWEEP = 4.2; // seconds per turn of the radar; a blip lights as the beam passes it
const BLIPS = 7;
const FACES = 3;
const pad = (n) => String(n).padStart(2, '0');
const calm = () => !effectsOn() || document.documentElement.classList.contains('perf-lite');
const desktop = () => matchMedia('(min-width: 901px)').matches;

const ICON = {
  chevron: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m7 14 5-5 5 5"/></svg>',
  back: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
  pin: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
  arrow: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
};

/* ---------- words ---------- */
const UNITS = [['day', 86400], ['hour', 3600], ['minute', 60]];
function ago(iso) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  const fmt = new Intl.RelativeTimeFormat(getLang(), { numeric: 'auto' });
  for (const [unit, size] of UNITS) if (s >= size) return fmt.format(-Math.floor(s / size), unit);
  return fmt.format(0, 'second');
}
/** Menu pages by their menu name; the rest (profile, status, admin) by the hub's page names. */
const OTHER_PAGES = ['status', 'profile', 'admin'];
function place(id) {
  const item = nav.find((entry) => entry.id === id);
  if (item) return t(item.key);
  return OTHER_PAGES.includes(id) ? t(`hub.where.${id}`) : '';
}
function status(p) {
  if (p.online) { const where = place(p.section); return where ? t('net.at', { place: where }) : t('net.onlineNow'); }
  return p.seen ? t('net.seenAgo', { ago: ago(p.seen) }) : t('net.offline');
}
/** A stable 0..1 number from a string, so a person keeps the same spot on the radar between beats. */
const spot = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967295; };
const roleKey = (role) => (role === 'owner' || role === 'admin' ? role : 'member');

/* ---------- pieces ---------- */
const face = (p, cls) => html`<span class="${cls}" aria-hidden="true">${p.avatar ? html`<img src="${p.avatar}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : initials(p.name)}${p.online === false ? '' : html`<i class="netdot"></i>`}</span>`;
/** A face in its frame (gfx/aura.js): online admins wear a ring of light, the owner lightning too. */
const framed = (p, cls) => aura(face(p, cls), { role: p.role, frame: p.frame, online: p.online });
const tag = (role) => (role === 'owner' || role === 'admin' ? html`<em class="nettag is-${role}">${t(`hub.roles.${role}`)}</em>` : '');

function personRow(p, { pinned, fresh }) {
  return html`<li class="netrow ${p.online === false ? 'is-off' : ''} ${fresh ? 'is-fresh' : ''}">
    <button class="netrow__main" type="button" data-open="${p.ref}" data-key="open-${p.ref}" aria-label="${t('net.viewProfile', { name: p.name })}">
      ${framed(p, 'netrow__face')}
      <span class="netrow__who"><span class="netrow__name"><strong>${p.name}</strong>${tag(p.role)}</span><small>${status(p)}</small></span>
    </button>
    <button class="netrow__pin" type="button" data-pin="${p.ref}" data-key="pin-${p.ref}" aria-pressed="${String(pinned)}" aria-label="${t(pinned ? 'net.unpin' : 'net.pin', { name: p.name })}" title="${t(pinned ? 'net.unpinAction' : 'net.pinAction')}">${raw(ICON.pin)}</button>
  </li>`;
}

export function initNetDock() {
  const dock = document.createElement('aside');
  dock.className = 'netdock';
  document.body.append(dock);

  let snap = null;
  let open = desktop() && (() => { try { return localStorage.getItem(OPEN_KEY) !== 'closed'; } catch { return true; } })();
  let view = 'list'; // or 'profile'
  let profile = { ref: null, state: 'idle', data: null };
  let shown = new Set();
  let lastTotal = null;
  let hiding = 0;

  /* ---------- the frame: launcher + panel, rendered again only on language change ---------- */
  function frame() {
    render(dock, html`
      <section class="netpanel ${open ? 'is-open' : ''}" id="netpanel" aria-labelledby="netpanel-title" ${open ? '' : html`hidden`}>
        <span class="netpanel__band" aria-hidden="true"></span>
        ${icicles('netpanel__ice')}
        <span class="netpanel__glow" aria-hidden="true"></span>
        ${brackets({ size: 9 })}
        <header class="netpanel__head" data-head></header>
        <div class="netpanel__body" data-body></div>
        <footer class="netpanel__foot"><span class="netpanel__live" aria-hidden="true"><i></i><i></i></span><span class="mono" data-updated></span><span class="mono netpanel__sig" aria-hidden="true">NODE_00 // SECURE</span></footer>
      </section>
      <button class="netdock__btn" type="button" data-toggle aria-expanded="${String(open)}" aria-controls="netpanel">
        <span class="netdock__ping" aria-hidden="true"><i></i><i></i></span>
        <span class="netdock__count" aria-hidden="true" data-total>--</span>
        <span class="netdock__label"><span class="netdock__code mono">TSA // NET</span><span class="netdock__title">${t('net.title')}</span></span>
        <span class="netdock__faces" aria-hidden="true" data-faces></span>
        <span class="netdock__chev">${raw(ICON.chevron)}</span>
        <span class="sr-only" data-sr>${t('net.open')}</span>
      </button>`);
    dock.classList.toggle('is-open', open);
    head();
    body();
    launcher();
  }

  const $ = (s) => dock.querySelector(s);

  function head() {
    render($('[data-head]'), view === 'list'
      ? html`<div class="netpanel__titles"><span class="netpanel__code mono">TSA // NET-${new Date().getFullYear()}</span><h2 id="netpanel-title">${t('net.open')}</h2></div>
          <button class="netpanel__icon" type="button" data-close data-key="close" aria-label="${t('net.close')}">${raw(ICON.chevron)}</button>`
      : html`<button class="netpanel__back" type="button" data-back data-key="back">${raw(ICON.back)}<span>${t('net.back')}</span></button>
          <h2 id="netpanel-title" class="netpanel__h-sm">${t('net.profile')}</h2>
          <button class="netpanel__icon" type="button" data-close data-key="close" aria-label="${t('net.close')}">${raw(ICON.chevron)}</button>`);
  }

  /* ---------- the launcher: count, faces ---------- */
  function launcher() {
    if (!snap) return;
    const total = $('[data-total]');
    total.textContent = pad(snap.total);
    $('[data-sr]').textContent = `${t('net.open')} · ${t('net.count', { n: snap.total })}`;
    if (lastTotal !== null && lastTotal !== snap.total && !calm()) {
      total.animate([{ opacity: 0.2, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
    lastTotal = snap.total;
    const people = snap.people;
    const extra = people.length + snap.more - FACES;
    render($('[data-faces]'), html`${people.slice(0, FACES).map((p) => html`<span class="is-${p.role}">${p.avatar ? html`<img src="${p.avatar}" alt="" referrerpolicy="no-referrer" />` : initials(p.name)}</span>`)}${extra > 0 ? html`<span class="is-more">+${extra}</span>` : ''}`);
  }

  /* ---------- the network view ---------- */
  function meCard() {
    const user = getUser();
    if (!user) {
      return html`<div class="netme is-guest"><p>${t('net.guestNote')}</p><button class="netme__signin" type="button" data-cta="login" data-key="signin">${t('net.signIn')} ${raw(ICON.arrow)}</button></div>`;
    }
    const me = { ref: snap?.self, name: user.displayName || user.username, avatar: user.avatar || '', role: roleKey(user.role), online: !isHidden() };
    return html`<div class="netme">
      <button class="netme__main" type="button" ${me.ref ? html`data-open="${me.ref}"` : html`disabled`} data-key="me">
        ${framed(me, 'netme__face')}
        <span class="netme__who"><span class="netme__kicker mono">${t('net.you')}</span><span class="netrow__name"><strong>${me.name}</strong>${tag(me.role)}</span>
          <small class="${isHidden() ? 'is-hidden' : 'is-seen'}"><i aria-hidden="true"></i>${isHidden() ? t('net.hiddenNote') : t('net.visibleNote')}</small></span>
        ${me.ref ? html`<span class="netme__go">${raw(ICON.arrow)}</span>` : ''}
      </button>
      <button class="netswitch" type="button" role="switch" aria-checked="${String(isHidden())}" data-hide data-key="hide">
        <span class="netswitch__track" aria-hidden="true"></span><span>${t('net.hide')}</span>
      </button>
    </div>`;
  }

  /** The network at a glance: a radar with one blip per person online (hollow for guests), the total,
   *  the split and the signal of earlier beats. */
  function scope() {
    const counts = presenceHistory();
    const peak = Math.max(1, ...counts);
    const bars = Array.from({ length: SIGNAL }, (_, i) => {
      const v = counts[counts.length - SIGNAL + i];
      return html`<i class="${i === SIGNAL - 1 ? 'is-now' : ''}" style="transform:scaleY(${v === undefined ? 0.08 : Math.max(0.14, v / peak).toFixed(3)})"></i>`;
    });
    const people = snap.people.slice(0, BLIPS);
    const dots = [
      ...people.map((p) => ({ key: p.ref, cls: `is-${roleKey(p.role)}${p.me ? ' is-me' : ''}` })),
      ...Array.from({ length: Math.min(snap.guests, BLIPS - people.length) }, (_, i) => ({ key: `guest-${i}`, cls: 'is-guest' })),
    ];
    const blips = dots.map(({ key, cls }) => {
      const turn = spot(key);
      const r = 14 + spot(`${key}/r`) * 26; // % from the centre, inside the outer ring
      const a = turn * Math.PI * 2;
      // a negative delay starts each blip's cycle at the moment the beam crosses it
      const at = `left:${(50 + Math.sin(a) * r).toFixed(1)}%;top:${(50 - Math.cos(a) * r).toFixed(1)}%;animation-delay:${(turn * SWEEP - SWEEP).toFixed(2)}s`;
      return html`<b class="netscope__blip ${cls}" style="${at}"></b>`;
    });
    return html`<div class="netscope" style="--sweep:${SWEEP}s">
      <div class="netscope__radar" aria-hidden="true">
        ${raw('<svg viewBox="-50 -50 100 100"><circle r="48"/><circle r="33"/><circle r="18" class="is-soft"/><path class="is-soft" d="M-48 0H48M0-48V48"/><path d="M0-48v6M0 48v-6M-48 0h6M48 0h-6M33.9-33.9l-4 4M-33.9 33.9l4-4M33.9 33.9l-4-4M-33.9-33.9l4 4"/></svg>')}
        <i class="netscope__sweep"></i>
        ${blips}
        <i class="netscope__core"></i>
      </div>
      <div class="netscope__read">
        <span class="netscope__label mono"><i aria-hidden="true"></i>${t('net.title')}</span>
        <b class="netscope__total">${pad(snap.total)}</b>
        <dl class="netscope__split">
          <div><dt>${t('net.members')}</dt><dd class="mono">${pad(snap.people.length + snap.more)}</dd></div>
          <div><dt>${t('net.guests')}</dt><dd class="mono">${pad(snap.guests)}</dd></div>
        </dl>
      </div>
      <div class="netscope__signal" aria-hidden="true">${bars}</div>
    </div>`;
  }

  function listView() {
    if (!snap) return html`<p class="netpanel__wait">${t('net.loading')}</p>`;
    const pins = getPins();
    const pinRefs = new Set(pins.map((p) => p.ref));
    // pinned: the server's answer when it has one, else the name kept in this browser
    const fromServer = new Map((snap.pinned || []).map((p) => [p.ref, p]));
    const pinned = pins.map((p) => fromServer.get(p.ref) || { ...p, role: 'member', online: false, seen: null })
      .sort((a, b) => b.online - a.online);
    const others = snap.people.filter((p) => !p.me && !pinRefs.has(p.ref)).map((p) => ({ ...p, online: true }));
    const fresh = (p) => shown.size > 0 && !shown.has(p.ref);
    shown = new Set(snap.people.map((p) => p.ref));
    return html`
      ${scope()}
      ${meCard()}
      ${pinned.length ? html`<h3 class="netsec"><span>${t('net.pinned')}</span><b class="mono">${pad(pinned.length)}</b></h3>
        <ul class="netlist" aria-label="${t('net.pinned')}">${pinned.map((p) => personRow(p, { pinned: true, fresh: false }))}</ul>` : ''}
      <h3 class="netsec"><span>${t('net.others')}</span><b class="mono">${pad(others.length + snap.more)}</b></h3>
      ${others.length
        ? html`<ul class="netlist" aria-label="${t('net.others')}">${others.map((p) => personRow(p, { pinned: false, fresh: fresh(p) }))}</ul>`
        : html`<div class="netquiet"><span class="netquiet__ico">${flake}</span><p>${t('net.nobody')}<small>${t('net.nobodyHint')}</small></p></div>`}
      ${snap.more ? html`<p class="netmore mono">${t('net.more', { n: snap.more })}</p>` : ''}
      ${snap.guests ? html`<p class="netguests"><span aria-hidden="true">${Array.from({ length: Math.min(snap.guests, 8) }, () => html`<i></i>`)}</span>${t('net.guestsLine', { n: snap.guests })}</p>` : ''}
      ${!pins.length && others.length ? html`<p class="nethint">${raw(ICON.pin)} ${t('net.pinHint')}</p>` : ''}`;
  }

  /* ---------- the dossier view ---------- */
  function profileView() {
    const { state, data } = profile;
    if (state === 'loading') {
      return html`<div class="netprof is-loading" aria-busy="true"><div class="netprof__id"><span class="netprof__face"></span><div class="netprof__lines"><i></i><i></i><i></i></div></div><p class="sr-only">${t('net.loading')}</p></div>`;
    }
    if (state === 'missing' || !data) return html`<p class="netempty netprof__missing">${t('net.missing')}</p>`;
    const p = data;
    const team = p.agent ? getTeamByNumber(p.agent.teamNumber) : null;
    const division = team ? getDivision(team.divisionId) : null;
    const pinned = getPins().some((x) => x.ref === p.ref);
    return html`<article class="netprof">
      <div class="netprof__id">
        ${framed(p, 'netprof__face')}
        <div class="netprof__who">
          ${tag(p.role) || html`<em class="nettag">${t('hub.roles.applicant')}</em>`}
          <h3>${p.name}</h3>
          <p class="netprof__status ${p.online ? 'is-on' : ''}"><i aria-hidden="true"></i>${status(p)}</p>
        </div>
      </div>
      <section class="netprof__file" aria-label="${t('net.agentFile')}" ${division ? html`style="--div:${division.accent}"` : ''}>
        <span class="netprof__code mono">${t('net.agentFile')}</span>
        ${p.agent ? html`
          <div class="netprof__agent">
            <span class="netprof__portrait" aria-hidden="true">${p.agent.portrait ? html`<img src="${p.agent.portrait}" alt="" loading="lazy" />` : initials(p.agent.name)}</span>
            <div><strong>${p.agent.name}</strong>${p.agent.callsign ? html`<span class="mono">“${p.agent.callsign}”</span>` : ''}</div>
          </div>
          <dl class="netprof__facts">
            <div><dt>${t('net.division')}</dt><dd class="is-div">${division ? division.name : '—'}</dd></div>
            <div><dt>${t('net.team')}</dt><dd>${team ? teamLabel(team) : '—'}</dd></div>
            <div><dt>${t('net.teamRole')}</dt><dd>${roleName(p.agent.teamRole)}</dd></div>
          </dl>
          <div class="netprof__links">${p.agent.id ? html`<a class="netprof__link" href="#/profile/${encodeURIComponent(p.agent.id)}" data-key="agentprofile">${t('net.openFile')} ${raw(ICON.arrow)}</a>` : ''}${division ? html`<a class="netprof__link" href="#/divisions/${division.id}" data-key="division">${t('net.viewDivision')} ${raw(ICON.arrow)}</a>` : ''}</div>`
        : html`<p class="netprof__none">${t('net.noTeam')}</p>`}
      </section>
      ${p.firstSeen ? html`<p class="netprof__joined"><span class="mono">${t('net.joined')}</span> ${fmtDate(p.firstSeen)}</p>` : ''}
      <div class="netprof__actions">
        ${p.me
          ? html`<a class="netbtn is-primary" href="#/profile" data-key="myprofile">${t('net.myProfile')} ${raw(ICON.arrow)}</a>`
          : html`<button class="netbtn ${pinned ? 'is-on' : ''}" type="button" data-pin="${p.ref}" data-key="pinbig" aria-pressed="${String(pinned)}">${raw(ICON.pin)} ${t(pinned ? 'net.unpinAction' : 'net.pinAction')}</button>`}
      </div>
    </article>`;
  }

  /** Redraws the panel body; keeps keyboard focus and scroll where they were. While the panel is
   *  closed nothing is drawn: the body is marked stale and drawn once when it opens. */
  let stale = false;
  function body(enter) {
    const el = $('[data-body]');
    if (!el) return;
    if (!open && !enter) { stale = true; return; }
    stale = false;
    const key = document.activeElement?.closest?.('.netdock') ? document.activeElement.dataset.key : null;
    const scroll = enter ? 0 : el.scrollTop;
    render(el, view === 'list' ? listView() : profileView());
    if (enter) {
      el.scrollTop = 0;
      if (!calm()) el.animate([{ opacity: 0, transform: `translateX(${enter === 'forward' ? 14 : -14}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    } else el.scrollTop = scroll;
    if (key) dock.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true });
    updated();
  }

  function updated() {
    const el = $('[data-updated]');
    if (!el || !snap || !open) return;
    const s = Math.round((Date.now() - snap.at) / 1000);
    el.textContent = snap.demo ? t('net.demo') : s < 10 ? t('net.justNow') : t('net.ago', { n: s });
  }

  /* ---------- open, close, switch views ---------- */
  function setOpen(next, { remember = true } = {}) {
    if (next === open) return;
    open = next;
    clearTimeout(hiding);
    const panel = $('#netpanel');
    $('[data-toggle]').setAttribute('aria-expanded', String(open));
    dock.classList.toggle('is-open', open);
    if (open) {
      if (stale) body(); else updated();
      panel.hidden = false;
      panel.getBoundingClientRect(); // start from the closed pose
      panel.classList.add('is-open');
    } else {
      panel.classList.remove('is-open');
      hiding = setTimeout(() => { panel.hidden = true; }, calm() ? 0 : 200);
    }
    if (remember && desktop()) { try { localStorage.setItem(OPEN_KEY, open ? 'open' : 'closed'); } catch { /* Storage is optional. */ } }
  }

  async function showProfile(ref) {
    view = 'profile';
    profile = { ref, state: 'loading', data: null };
    head(); body('forward');
    $('[data-back]')?.focus({ preventScroll: true });
    try {
      const data = await loadProfile(ref);
      if (profile.ref !== ref) return;
      profile = { ref, state: 'ready', data };
    } catch {
      if (profile.ref !== ref) return;
      profile = { ref, state: 'missing', data: null };
    }
    if (view === 'profile') body();
  }
  function showList() {
    view = 'list';
    const from = profile.ref;
    profile = { ref: null, state: 'idle', data: null };
    head(); body('back');
    (dock.querySelector(`[data-open="${from}"]`) || $('[data-close]'))?.focus({ preventScroll: true });
  }

  function pin(ref) {
    const person = [...(snap?.people || []), ...(snap?.pinned || []), ...getPins(), profile.data].find((p) => p && p.ref === ref);
    if (!person) return;
    const now = togglePin(person);
    body();
    if (!calm()) dock.querySelector(`[data-pin="${ref}"]`)?.animate([{ transform: 'scale(0.7)' }, { transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    return now;
  }

  dock.addEventListener('click', (e) => {
    const target = e.target.closest('button, a');
    if (!target || !dock.contains(target)) return;
    if (target.matches('[data-toggle]')) setOpen(!open);
    else if (target.matches('[data-close]')) { setOpen(false); $('[data-toggle]').focus({ preventScroll: true }); }
    else if (target.matches('[data-back]')) showList();
    else if (target.matches('[data-open]')) showProfile(target.dataset.open);
    else if (target.matches('[data-pin]')) pin(target.dataset.pin);
    else if (target.matches('[data-hide]')) { setHidden(!isHidden()); body(); }
    else if (target.matches('a[href^="#/"]') && !desktop()) setOpen(false, { remember: false });
  });
  dock.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !open) return;
    e.stopPropagation();
    if (view === 'profile') showList();
    else { setOpen(false); $('[data-toggle]').focus({ preventScroll: true }); }
  });

  onPresence((next) => {
    snap = next;
    launcher();
    if (view === 'list') body();
    else updated();
  });
  sessionStore.subscribe(() => { if (view === 'list') body(); else showList(); });
  onLangChange(frame);
  setInterval(updated, 5000);
  dock.classList.toggle('is-calm', calm());
  frame();
}
