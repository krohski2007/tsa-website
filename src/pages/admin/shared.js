/** Pieces the hub tabs share: faces, roster rows, activity rows, relative times, a status line. */
import { html } from '../../utils/dom.js';
import { t, getLang, fmtDate } from '../../i18n/index.js';
import { initials } from '../../utils/format.js';
import { getTeamByNumber, teamLabel } from '../../data/organization.js';
import { roleName } from '../../services/roster.js';
import { aura } from '../../gfx/aura.js';

const UNITS = [['day', 86400], ['hour', 3600], ['minute', 60]];
/** "5 minutes ago" in the page language; "just now" under a minute. */
export function ago(iso) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  const fmt = new Intl.RelativeTimeFormat(getLang(), { numeric: 'auto' });
  for (const [unit, size] of UNITS) if (s >= size) return fmt.format(-Math.floor(s / size), unit);
  return fmt.format(0, 'second');
}

const PLACES = new Set(['home', 'world', 'organization', 'divisions', 'timeline', 'apply', 'devlog', 'status', 'profile', 'admin']);
/** The page an admin has open, by name; an unknown route id shows as "unknown". */
export const where = (id) => t(`hub.where.${PLACES.has(id) ? id : 'none'}`);

/** A square portrait: the Discord avatar, or initials. */
export const face = (p, cls = 'hubface') => html`<span class="${cls}" aria-hidden="true">${p?.avatar ? html`<img src="${p.avatar}" alt="" loading="lazy" />` : initials(p?.displayName || p?.name || p?.username || '?')}</span>`;
export const roleTag = (role) => html`<span class="hubroster__role is-${role}">${t(`hub.roles.${role}`)}</span>`;

/**
 * One row per admin. Online admins carry a pulsing gold signal and a ring of light round their face
 * (gfx/aura.js; the owner's crackles with lightning);
 * the owner's row has a gold rule. Pulses stop with the effects toggle and reduced motion.
 */
export function adminRows(people, { revoke = false } = {}) {
  return html`<ul class="hubroster">${people.map((p) => html`<li class="hubroster__row ${p.online ? 'is-online' : ''} ${p.role === 'owner' ? 'is-owner' : ''}">
    <span class="hubroster__dot" aria-hidden="true"></span>
    <span class="hubroster__frame">${aura(face(p, 'hubroster__face'), { role: p.role, frame: p.frame, online: p.online })}</span>
    <span class="hubroster__who"><strong>${p.displayName || p.username || p.id}</strong><span class="mono">${p.username ? `@${p.username}` : p.id}</span></span>
    ${roleTag(p.role)}
    <span class="hubroster__seen">${p.online ? html`<b>${t('hub.overview.onlineNow')}</b>${p.section ? ` · ${t('hub.overview.at', { where: where(p.section) })}` : ''}`
      : p.lastSeen ? t('hub.overview.lastSeen', { time: ago(p.lastSeen) }) : t('hub.overview.never')}</span>
    ${revoke && p.role !== 'owner' ? html`<button class="link hubroster__revoke" type="button" data-revoke="${p.id}">${t('hub.access.revoke')}</button>` : ''}
  </li>`)}</ul>`;
}

const REVIEW = new Set(['approved', 'not_selected', 'info_requested', 'pending_review', 'update']);
const TONE = { approved: 'ok', not_selected: 'bad', revoke_admin: 'bad', delete_notice: 'bad', grant_admin: 'gold', publish_roster: 'gold', set_role: 'gold', remove_member: 'bad' };
/** What an activity entry was about, in words: a person, a team, a notice line, a part count. */
function detail(e, people) {
  const person = people[e.target];
  if (e.action === 'publish_roster') {
    const team = getTeamByNumber(Number(e.detail));
    return [person?.name, team ? teamLabel(team) : e.detail && t('hub.activity.team', { n: e.detail })].filter(Boolean).join(' → ');
  }
  if (e.action === 'set_role' && e.detail) {
    const cut = e.detail.lastIndexOf(' · ');
    return cut === -1 ? e.detail : `${e.detail.slice(0, cut)} → ${roleName(e.detail.slice(cut + 3))}`;
  }
  if (e.action === 'update_progress') return e.detail ? t('hub.activity.parts', { n: e.detail }) : '';
  if (REVIEW.has(e.action)) return [e.detail, person && person.name !== e.detail ? `@${person.username}` : ''].filter(Boolean).join(' · ');
  if (['grant_admin', 'revoke_admin', 'note_account', 'submit', 'reply', 'withdraw'].includes(e.action)) return [person ? person.name : e.target, e.action === 'note_account' ? e.detail : ''].filter(Boolean).join(' — ');
  return e.detail || '';
}
const dayKey = (iso) => new Date(iso).toDateString();
function dayName(iso) {
  const d = dayKey(iso);
  if (d === dayKey(new Date().toISOString())) return t('hub.activity.today');
  if (d === dayKey(new Date(Date.now() - 864e5).toISOString())) return t('hub.activity.yesterday');
  return fmtDate(iso);
}
const time = (iso) => new Intl.DateTimeFormat(getLang(), { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

/** Activity rows, grouped under a heading per day. `compact` drops the day headings (overview). */
export function activityRows(entries, people, { compact = false, lastDay = '' } = {}) {
  let day = lastDay;
  return html`${entries.map((e) => {
    const who = people[e.actor];
    const head = !compact && dayKey(e.at) !== day ? html`<li class="hubact__day" aria-hidden="true">${dayName(e.at)}</li>` : '';
    day = dayKey(e.at);
    const what = detail(e, people);
    return html`${head}<li class="hubact__row is-${TONE[e.action] || 'plain'}">
      <time class="hubact__time mono" datetime="${e.at}" title="${new Date(e.at).toLocaleString(getLang())}">${compact ? ago(e.at) : time(e.at)}</time>
      ${face(who, 'hubact__face')}
      <p class="hubact__text"><strong>${who?.name || e.actor}</strong> ${t(`hub.activity.actions.${e.action}`)}${what ? html` <span class="hubact__what">${what}</span>` : ''}</p>
    </li>`;
  })}`;
}
export const lastDayOf = (entries) => (entries.length ? dayKey(entries[entries.length - 1].at) : '');

/** A status line for a tab: success or error, read out politely. */
export function say(node, text, bad = false) {
  node.textContent = text;
  node.classList.toggle('is-bad', bad);
}
