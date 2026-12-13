/** Pieces the hub tabs share: the admin roster rows, relative times, a status line. */
import { html } from '../../utils/dom.js';
import { t, getLang } from '../../i18n/index.js';
import { initials } from '../../utils/format.js';

const UNITS = [['day', 86400], ['hour', 3600], ['minute', 60]];
/** "5 minutes ago" in the page language; "just now" under a minute. */
export function ago(iso) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  const fmt = new Intl.RelativeTimeFormat(getLang(), { numeric: 'auto' });
  for (const [unit, size] of UNITS) if (s >= size) return fmt.format(-Math.floor(s / size), unit);
  return fmt.format(0, 'second');
}

const PLACES = new Set(['home', 'world', 'organization', 'divisions', 'timeline', 'apply', 'status', 'profile', 'admin']);
/** The page an admin has open, by name; an unknown route id shows as "unknown". */
export const where = (id) => t(`hub.where.${PLACES.has(id) ? id : 'none'}`);

/** One row per admin: online diamond, face, name, role tag, where they are or when they were last seen. */
export function adminRows(people, { revoke = false } = {}) {
  return html`<ul class="hubroster">${people.map((p) => html`<li class="hubroster__row ${p.online ? 'is-online' : ''}">
    <span class="hubroster__dot" aria-hidden="true"></span>
    <span class="hubroster__face" aria-hidden="true">${p.avatar ? html`<img src="${p.avatar}" alt="" />` : initials(p.displayName || p.username || '?')}</span>
    <span class="hubroster__who"><strong>${p.displayName || p.username || p.id}</strong><span class="mono">${p.username ? `@${p.username}` : p.id}</span></span>
    <span class="hubroster__role ${p.role === 'owner' ? 'is-owner' : ''}">${t(`hub.roles.${p.role}`)}</span>
    <span class="hubroster__seen">${p.online ? html`<b>${t('hub.overview.onlineNow')}</b>${p.section ? ` · ${t('hub.overview.at', { where: where(p.section) })}` : ''}`
      : p.lastSeen ? t('hub.overview.lastSeen', { time: ago(p.lastSeen) }) : t('hub.overview.never')}</span>
    ${revoke && p.role !== 'owner' ? html`<button class="link hubroster__revoke" type="button" data-revoke="${p.id}">${t('hub.access.revoke')}</button>` : ''}
  </li>`)}</ul>`;
}

/** A status line for a tab: success or error, read out politely. */
export function say(node, text, bad = false) {
  node.textContent = text;
  node.classList.toggle('is-bad', bad);
}
