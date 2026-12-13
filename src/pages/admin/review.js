/** Review: the application queue, the official lore editor and the decision form. */
import { html, render, delegate, disposer } from '../../utils/dom.js';
import { t, L, fmtDateTime } from '../../i18n/index.js';
import { request, live } from '../../services/live.js';
import { demoReview } from '../../services/demo-review.js';
import { teams, getDivision, teamLabel } from '../../data/organization.js';
import { limits } from '../../data/content.js';
import { initials } from '../../utils/format.js';
import { readAvatar } from '../recruitment/uploads.js';
import { say } from './shared.js';

const fields = ['name', 'callsign', 'description', 'weapon', 'power'];
const statuses = ['pending_review', 'info_requested', 'approved', 'not_selected'];
export const waiting = new Set(['submitted', 'pending_review', 'info_requested']);
export const statusName = (status) => t(status === 'submitted' ? 'adminFlow.submitted' : `status.${status}.label`);
const label = (key) => t(`hub.review.fields.${key}`);
export const reviewApi = live ? {
  list: () => request('/admin/applications'),
  get: (id) => request(`/admin/applications/${id}`),
  save: (id, data) => request(`/admin/applications/${id}`, 'PATCH', data),
} : demoReview;

const portrait = (avatar, name) => (avatar ? html`<img src="${avatar}" alt="" />` : html`<span>${initials(name)}</span>`);

function record(app, ownerId) {
  const original = app.originalCharacter || app.character;
  const official = app.officialCharacter || app.character;
  return html`<header class="admin__record-head"><div><h2>${app.character.name}</h2><p class="mono">${app.id} · @${app.username}</p></div><span class="admin__state">${statusName(app.status)}</span></header>
    <details class="srecord__answers"><summary>${t('hub.review.original')}</summary>
      ${original.avatar || original.skin ? html`<div class="admin__attachments">${[original.avatar, original.skin].filter(Boolean).map((src) => html`<div class="admin__portrait">${portrait(src, original.name)}</div>`)}</div>` : ''}
      <dl>${fields.map((key) => html`<dt class="label">${label(key)}</dt><dd>${original[key] || '—'}</dd>`)}</dl>
    </details>
    ${live && official.model ? html`<a class="link" href="/api/tsa/admin/applications/${ownerId}/model" download>${official.model.name}</a>` : ''}
    <form class="admin__form" data-review>
      <fieldset class="admin__group"><legend>${t('hub.review.official')}</legend>
        <div class="admin__avatar"><div class="admin__portrait" data-avatar-preview>${portrait(official.avatar, official.name)}</div><div>
          <label class="field">${t('hub.review.avatar')}<input type="file" name="avatarFile" accept="image/png,image/jpeg,image/webp" data-avatar-file /></label>
          <button class="link" type="button" data-avatar-remove ${official.avatar ? '' : 'hidden'}>${t('hub.review.removeAvatar')}</button>
        </div></div>
        <div class="admin__lore">${fields.map((key) => html`<label class="field ${key === 'description' ? 'admin__full' : ''}">${label(key)}${key === 'name' || key === 'callsign' || key === 'weapon'
          ? html`<input class="input" name="${key}" maxlength="${limits[key]}" value="${official[key] || ''}" />`
          : html`<textarea rows="3" class="textarea" name="${key}" maxlength="${limits[key]}">${official[key] || ''}</textarea>`}</label>`)}</div>
      </fieldset>
      <fieldset class="admin__group"><legend>${t('hub.review.decisionGroup')}</legend>
      <div class="admin__decision">
        <label class="field">${t('hub.review.decision')}<select name="status">${(app.status === 'approved' ? ['approved'] : statuses).map((status) => html`<option value="${status}" ${app.status === status ? 'selected' : null}>${statusName(status)}</option>`)}</select></label>
        <label class="field">${t('hub.review.team')}<select name="teamNumber"><option value="">${t('hub.review.unassigned')}</option>${teams.map((team) => html`<option value="${team.number}" ${app.assignment?.teamNumber === team.number ? 'selected' : null}>${L(getDivision(team.divisionId)?.name)} · ${teamLabel(team)}</option>`)}</select></label>
      </div>
      <label class="field">${t('hub.review.loreNote')}<textarea class="textarea" name="loreNote" rows="2" maxlength="4000">${app.loreNote || ''}</textarea></label>
      <label class="field">${t('hub.review.message')}<textarea class="textarea" name="reviewerMessage" rows="2" maxlength="4000">${app.reviewerMessage || ''}</textarea></label>
      <button class="btn" type="submit">${t('hub.review.save')}</button>
      </fieldset>
    </form>
    ${app.replies.length ? html`<details class="srecord__answers"><summary>${t('hub.review.replies')}</summary>${app.replies.map((reply) => html`<p>${fmtDateTime(reply.at)} · ${reply.text}</p>`)}</details>` : ''}
    <details class="srecord__answers"><summary>${t('hub.review.history')}</summary>${app.history.map((entry) => html`<p>${fmtDateTime(entry.at)} · ${entry.action} · ${entry.actor}</p>`)}</details>`;
}

export default function reviewTab(panel, query = {}) {
  const add = disposer();
  render(panel, html`<p class="hub__msg" data-msg role="status"></p>
    <div class="admin__layout"><div>
      <label class="field admin__queue-filter">${t('hub.review.queue')}<select data-queue-filter>
        <option value="waiting">${t('hub.review.waiting')}</option><option value="all">${t('hub.review.all')}</option>
      </select></label>
      <nav class="admin__queue" aria-label="${t('hub.review.queueLabel')}" data-queue></nav>
    </div><div class="admin__record" data-record></div></div>`);
  const message = panel.querySelector('[data-msg]');
  const queue = panel.querySelector('[data-queue]');
  const filter = panel.querySelector('[data-queue-filter]');
  const box = panel.querySelector('[data-record]');
  let selected = '';
  let current = null;
  let avatar;
  let selection = 0;
  const error = (reason) => say(message, reason.message, true);
  const load = async (id) => {
    const generation = ++selection;
    selected = id;
    current = null;
    avatar = undefined;
    box.replaceChildren();
    const app = await reviewApi.get(id);
    if (generation !== selection) return;
    current = app;
    queue.querySelectorAll('[data-owner]').forEach((button) => button.setAttribute('aria-current', String(button.dataset.owner === id)));
    render(box, record(app, id));
  };
  const loadQueue = async () => {
    const allRows = await reviewApi.list();
    const rows = filter.value === 'all' ? allRows : allRows.filter((row) => waiting.has(row.status));
    render(queue, rows.length ? rows.map((row) => html`<button type="button" data-owner="${row.owner}" aria-current="${String(row.owner === selected)}"><strong>${row.name}</strong><span class="label">${row.id} · ${statusName(row.status)}</span></button>`) : html`<p>${t('hub.review.empty')}</p>`);
    if (!selected && rows.length) await load(rows[0].owner);
  };
  add(delegate(panel, 'click', '[data-owner]', (_, button) => load(button.dataset.owner).catch(error)));
  add(delegate(panel, 'change', '[data-queue-filter]', () => loadQueue().catch(error)));
  add(delegate(panel, 'change', '[data-avatar-file]', async (_, input) => {
    const file = input.files[0];
    if (!file) return;
    const form = input.form;
    const button = form.querySelector('button[type="submit"]');
    const remove = form.querySelector('[data-avatar-remove]');
    input.disabled = button.disabled = remove.disabled = true;
    try {
      const result = await readAvatar(file);
      if (!form.isConnected) return;
      if (!result.ok) throw new Error(t(result.error, result.vars));
      avatar = result.dataUrl;
      render(form.querySelector('[data-avatar-preview]'), portrait(avatar, current.character.name));
      remove.hidden = false;
      say(message, '');
    } catch (reason) { error(reason); } finally { input.disabled = button.disabled = remove.disabled = false; input.value = ''; }
  }));
  add(delegate(panel, 'click', '[data-avatar-remove]', (_, button) => {
    avatar = '';
    render(button.form.querySelector('[data-avatar-preview]'), portrait('', current.character.name));
    button.hidden = true;
  }));
  add(delegate(panel, 'submit', '[data-review]', async (event, form) => {
    event.preventDefault();
    if (!current) return;
    const id = selected;
    const data = Object.fromEntries(new FormData(form));
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const character = Object.fromEntries(fields.map((key) => [key, data[key]]));
      if (avatar !== undefined) character.avatar = avatar;
      await reviewApi.save(id, { version: current.version, status: data.status, teamNumber: data.status === 'approved' ? data.teamNumber : '', loreNote: data.loreNote, reviewerMessage: data.reviewerMessage, character });
      say(message, t('hub.review.saved'));
      if (selected === id) await load(id);
      await loadQueue();
    } catch (reason) { error(reason); } finally { button.disabled = false; }
  }));
  // #/admin?tab=review&app=<owner> opens that application (from the accounts list)
  if (query.app) {
    filter.value = 'all';
    selected = query.app;
    loadQueue().then(() => load(query.app)).catch(error);
  } else loadQueue().catch(error);
  return () => { selection++; add.run(); };
}
