/** Activity: every admin action, newest first, filtered by admin and kind, 40 at a time. */
import { html, render, delegate, disposer } from '../../utils/dom.js';
import { t } from '../../i18n/index.js';
import { live } from '../../services/live.js';
import { auditLog, onlineAdmins } from '../../services/hub.js';
import { activityRows, lastDayOf, say } from './shared.js';

const KINDS = ['all', 'review', 'content', 'access', 'applicant'];

export default function activityTab(panel, query = {}) {
  const add = disposer();
  let alive = true;
  let oldest = '';
  let shown = [];
  render(panel, html`<div class="hubactivity">
    <form class="hubfilters" data-filters>
      <label class="field">${t('hub.activity.filterActor')}<select name="actor" data-actor><option value="">${t('hub.activity.everyone')}</option></select></label>
      <label class="field">${t('hub.activity.filterKind')}<select name="kind">${KINDS.map((k) => html`<option value="${k === 'all' ? '' : k}" ${query.kind === k ? 'selected' : null}>${t(`hub.activity.kinds.${k}`)}</option>`)}</select></label>
    </form>
    ${live ? '' : html`<p class="hub__flag">${t('hub.activity.demo')}</p>`}
    <p class="hub__msg" data-msg role="status"></p>
    <ul class="hubact" data-list aria-live="polite"></ul>
    <button class="btn btn--ghost hubactivity__more" type="button" data-more hidden>${t('hub.activity.more')}</button>
  </div>`);
  const form = panel.querySelector('[data-filters]');
  const list = panel.querySelector('[data-list]');
  const more = panel.querySelector('[data-more]');
  const message = panel.querySelector('[data-msg]');

  const load = async (append) => {
    const { actor, kind } = Object.fromEntries(new FormData(form));
    more.disabled = true;
    try {
      const { entries, more: hasMore, people } = await auditLog({ before: append ? oldest : '', actor, kind });
      if (!alive) return;
      const rows = activityRows(entries, people, { lastDay: append ? lastDayOf(shown) : '' });
      if (append) list.insertAdjacentHTML('beforeend', String(rows));
      else render(list, entries.length ? rows : html`<li class="hubblock__note">${t('hub.activity.empty')}</li>`);
      shown = append ? [...shown, ...entries] : entries;
      oldest = entries.length ? entries[entries.length - 1].id : oldest;
      more.hidden = !hasMore;
      say(message, '');
    } catch (reason) { say(message, reason.message, true); } finally { more.disabled = false; }
  };
  // the admin filter lists everyone who is or was an admin
  onlineAdmins().then((people) => {
    if (!alive) return;
    panel.querySelector('[data-actor]').insertAdjacentHTML('beforeend', String(html`${people.map((p) => html`<option value="${p.id}">${p.displayName || p.username || p.id}</option>`)}`));
  }).catch(() => {});
  add(delegate(panel, 'change', '[data-filters] select', () => load(false)));
  add(delegate(panel, 'click', '[data-more]', () => load(true)));
  load(false);
  return () => { alive = false; add.run(); };
}
