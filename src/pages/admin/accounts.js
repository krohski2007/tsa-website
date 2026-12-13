/**
 * Accounts: everyone who has signed in to TSA (Discord or ET:MI) with role, application, team,
 * last sign-in and a private admin note. Filter chips by where they stand, plus a search.
 */
import { html, render, delegate, disposer } from '../../utils/dom.js';
import { t, L, fmtDateTime, fmtNumber } from '../../i18n/index.js';
import { live } from '../../services/live.js';
import { getTeamByNumber, getDivision, teamLabel } from '../../data/organization.js';
import { accountsList, saveAccountNote } from '../../services/hub.js';
import { statusName, waiting } from './review.js';
import { face, roleTag, ago, say } from './shared.js';

const GROUPS = {
  all: () => true,
  none: (a) => !a.application,
  waiting: (a) => a.application && waiting.has(a.application.status),
  unplaced: (a) => a.application?.status === 'approved' && a.application.teamNumber == null,
  placed: (a) => a.application?.teamNumber != null,
  declined: (a) => a.application?.status === 'not_selected',
  admins: (a) => a.role !== 'applicant',
};
const STATE_TONE = { approved: 'ok', not_selected: 'bad', info_requested: 'warn', pending_review: 'wait', submitted: 'wait' };

function teamText(app) {
  const team = app?.teamNumber != null ? getTeamByNumber(app.teamNumber) : null;
  if (!team) return null;
  return `${L(getDivision(team.divisionId)?.name)} · ${teamLabel(team)}`;
}

function row(a) {
  const app = a.application;
  const team = teamText(app);
  const name = a.displayName || a.username || a.id;
  return html`<li class="hubacc ${a.role !== 'applicant' ? 'is-staff' : ''} ${a.online ? 'is-online' : ''}" data-account="${a.id}">
    <button class="hubacc__line" type="button" aria-expanded="false" aria-controls="acc-${a.id}" data-toggle-account>
      <span class="hubacc__who">${face(a, 'hubacc__face')}<span><strong>${name}</strong>
        <span class="mono">${a.username ? `@${a.username}` : a.id} · ${t(`hub.accounts.providers.${a.provider}`)}</span></span></span>
      <span class="hubacc__role">${roleTag(a.role)}</span>
      <span class="hubacc__app">${app ? html`<span class="hubstate is-${STATE_TONE[app.status] || 'plain'}">${statusName(app.status)}</span><span class="hubacc__char">${app.name}</span>`
        : html`<span class="hubacc__muted">${t('hub.accounts.noApp')}</span>`}</span>
      <span class="hubacc__team">${team ? html`<span>${team}</span>` : app?.status === 'approved' ? html`<span class="hubacc__flag">${t('hub.accounts.unplaced')}</span>` : html`<span class="hubacc__muted">—</span>`}</span>
      <span class="hubacc__seen">${a.online ? html`<b>${t('hub.overview.onlineNow')}</b>` : a.lastLogin ? ago(a.lastLogin) : t('hub.accounts.unknown')}
        ${a.note ? html`<span class="hubacc__notemark" title="${t('hub.accounts.hasNote')}" aria-label="${t('hub.accounts.hasNote')}">✎</span>` : ''}</span>
      <span class="hubacc__chev" aria-hidden="true"></span>
    </button>
    <div class="hubacc__more" id="acc-${a.id}" hidden>
      <dl class="hubacc__facts">
        <div><dt>${t('hub.accounts.id')}</dt><dd class="mono">${a.id}</dd></div>
        <div><dt>${t('hub.accounts.firstSeen')}</dt><dd>${a.firstSeen ? fmtDateTime(a.firstSeen) : t('hub.accounts.unknown')}</dd></div>
        <div><dt>${t('hub.accounts.lastLogin')}</dt><dd>${a.lastLogin ? fmtDateTime(a.lastLogin) : t('hub.accounts.unknown')}</dd></div>
        ${app ? html`<div><dt>${t('hub.accounts.appId')}</dt><dd class="mono">${app.id}</dd></div>` : ''}
        ${app?.personnelId ? html`<div><dt>${t('hub.accounts.personnel')}</dt><dd class="mono">${app.personnelId}</dd></div>` : ''}
        ${team ? html`<div><dt>${t('hub.accounts.cols.team')}</dt><dd>${team}${app.published ? ` · ${t('hub.accounts.published')}` : ''}</dd></div>` : ''}
      </dl>
      <form class="hubacc__note" data-note-form data-id="${a.id}">
        <label class="field">${t('hub.accounts.note')}<textarea class="textarea" name="note" rows="2" maxlength="1000" placeholder="${t('hub.accounts.notePlaceholder')}">${a.note || ''}</textarea></label>
        <div class="hubacc__actions"><button class="btn btn--ghost" type="submit">${t('hub.accounts.saveNote')}</button>
          ${app ? html`<a class="link" href="#/admin?tab=review&app=${encodeURIComponent(a.id)}">${t('hub.accounts.openReview')} →</a>` : ''}
          <p class="hub__msg" role="status" data-note-msg></p></div>
      </form>
    </div>
  </li>`;
}

export default function accountsTab(panel) {
  const add = disposer();
  let alive = true;
  let all = [];
  let group = 'all';
  render(panel, html`<div class="hubaccounts">
    <div class="hubseg" role="group" aria-label="${t('hub.accounts.filters')}" data-groups></div>
    <div class="hubaccounts__bar">
      <label class="hubsearch"><span class="sr-only">${t('hub.accounts.search')}</span>
        <input class="input" type="search" placeholder="${t('hub.accounts.search')}" data-search autocomplete="off" /></label>
      <p class="mono hubaccounts__count" data-count aria-live="polite"></p>
    </div>
    ${live ? '' : html`<p class="hub__flag">${t('hub.accounts.demo')}</p>`}
    <div class="hubacc__head" aria-hidden="true">
      <span>${t('hub.accounts.cols.who')}</span><span>${t('hub.accounts.cols.role')}</span><span>${t('hub.accounts.cols.application')}</span>
      <span>${t('hub.accounts.cols.team')}</span><span>${t('hub.accounts.cols.seen')}</span><span></span>
    </div>
    <ul class="hubacclist" data-list aria-busy="true"></ul>
  </div>`);
  const list = panel.querySelector('[data-list]');
  const search = panel.querySelector('[data-search]');

  const draw = () => {
    const q = search.value.trim().toLowerCase();
    const match = (a) => !q || [a.displayName, a.username, a.id, a.application?.id, a.application?.name].some((v) => String(v || '').toLowerCase().includes(q));
    render(panel.querySelector('[data-groups]'), Object.keys(GROUPS).map((g) => html`<button type="button" class="hubseg__btn" data-group="${g}" aria-pressed="${String(g === group)}">
      ${t(`hub.accounts.groups.${g}`)} <span class="hubseg__n">${fmtNumber(all.filter(GROUPS[g]).length)}</span></button>`));
    const rows = all.filter(GROUPS[group]).filter(match);
    panel.querySelector('[data-count]').textContent = t('hub.accounts.count', { n: fmtNumber(rows.length) });
    render(list, rows.length ? rows.map(row) : html`<li class="hubblock__note">${t('hub.accounts.empty')}</li>`);
    list.removeAttribute('aria-busy');
  };
  const load = async () => {
    try { all = await accountsList(); } catch (reason) { all = []; render(list, html`<li class="hub__msg is-bad">${reason.message}</li>`); return; }
    if (alive) draw();
  };

  add(delegate(panel, 'click', '[data-group]', (_, b) => { group = b.dataset.group; draw(); }));
  add(delegate(panel, 'input', '[data-search]', () => draw()));
  add(delegate(panel, 'click', '[data-toggle-account]', (_, b) => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', String(open));
    document.getElementById(b.getAttribute('aria-controls')).hidden = !open;
  }));
  add(delegate(panel, 'submit', '[data-note-form]', async (event, form) => {
    event.preventDefault();
    const msg = form.querySelector('[data-note-msg]');
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const { note } = await saveAccountNote(form.dataset.id, form.note.value.trim());
      const account = all.find((a) => a.id === form.dataset.id);
      if (account) account.note = note;
      say(msg, t('hub.accounts.noteSaved'));
      const seen = form.closest('.hubacc').querySelector('.hubacc__seen');
      seen.querySelector('.hubacc__notemark')?.remove();
      if (note) seen.insertAdjacentHTML('beforeend', String(html`<span class="hubacc__notemark" title="${t('hub.accounts.hasNote')}" aria-label="${t('hub.accounts.hasNote')}">✎</span>`));
    } catch (reason) { say(msg, reason.message, true); } finally { button.disabled = false; }
  }));
  load();
  return () => { alive = false; add.run(); };
}
