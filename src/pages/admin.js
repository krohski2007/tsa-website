import { html, render, delegate, disposer } from '../utils/dom.js';
import { t, L, getLang, fmtDateTime } from '../i18n/index.js';
import { getUser } from '../state/session.js';
import { request, live } from '../services/live.js';
import { demoReview } from '../services/demo-review.js';
import { teams, getDivision, teamLabel } from '../data/organization.js';

const fields = ['name', 'callsign', 'description', 'weapon', 'power'];
const labels = { name: 'Tên|Name', callsign: 'Mật danh|Callsign', description: 'Tiểu sử và nguồn gốc|Biography and origin', weapon: 'Vũ khí|Weapon', power: 'Essence và năng lực|Essence and abilities' };
const copy = (pair) => pair.split('|')[getLang() === 'vi' ? 0 : 1];
const statuses = ['pending_review', 'info_requested', 'approved', 'not_selected'];
const waitingStatuses = new Set(['submitted', 'pending_review', 'info_requested']);
const statusName = (status) => t(`status.${status}.label`);
const reviewApi = live ? {
  list: () => request('/admin/applications'),
  get: (id) => request(`/admin/applications/${id}`),
  save: (id, data) => request(`/admin/applications/${id}`, 'PATCH', data),
} : demoReview;

function review(app, ownerId) {
  const original = app.originalCharacter || app.character;
  const official = app.officialCharacter || app.character;
  return html`<h2 class="t-section">${app.character.name}</h2><p class="mono">${app.id} · @${app.username} · ${statusName(app.status)}</p>
    <details class="srecord__answers"><summary>${copy('Bản nộp ban đầu|Original submission')}</summary>
      <dl>${fields.map((key) => html`<dt class="label">${copy(labels[key])}</dt><dd>${original[key] || '—'}</dd>`)}</dl>
    </details>
    ${official.avatar || official.skin ? html`<div class="admin__images">${[official.avatar, official.skin].filter(Boolean).map((src) => html`<img src="${src}" alt="" />`)}</div>` : ''}
    ${official.model ? html`<a class="link" href="/api/tsa/admin/applications/${ownerId}/model" download>${official.model.name}</a>` : ''}
    <form class="admin__form" data-review>
      <h3 class="t-h3">${copy('Bản lore chính thức|Official lore')}</h3>
      ${fields.map((key) => html`<label class="field">${copy(labels[key])}<textarea rows="${key === 'description' || key === 'power' ? 4 : 2}" class="textarea" name="${key}">${official[key] || ''}</textarea></label>`)}
      <label class="field">${copy('Ghi chú chỉnh lore|Lore changes note')}<textarea class="textarea" name="loreNote" rows="2" maxlength="4000">${app.loreNote || ''}</textarea></label>
      <label class="field">${copy('Lời nhắn gửi ứng viên|Message to applicant')}<textarea class="textarea" name="reviewerMessage" rows="2" maxlength="4000">${app.reviewerMessage || ''}</textarea></label>
      <div class="admin__decision">
        <label class="field">${copy('Quyết định|Decision')}<select name="status">${(app.status === 'approved' ? ['approved'] : statuses).map((status) => html`<option value="${status}" ${app.status === status ? 'selected' : null}>${statusName(status)}</option>`)}</select></label>
        <label class="field">Team<select name="teamNumber"><option value="">${copy('Chờ phân công|Unassigned')}</option>${teams.map((team) => html`<option value="${team.number}" ${app.assignment?.teamNumber === team.number ? 'selected' : null}>${L(getDivision(team.divisionId)?.name)} · ${teamLabel(team)}</option>`)}</select></label>
      </div>
      <button class="btn" type="submit">${copy('Lưu quyết định|Save decision')}</button>
    </form>
    ${app.replies.length ? html`<details class="srecord__answers"><summary>${copy('Phản hồi của ứng viên|Applicant replies')}</summary>${app.replies.map((reply) => html`<p>${fmtDateTime(reply.at)} · ${reply.text}</p>`)}</details>` : ''}
    <details class="srecord__answers"><summary>${copy('Lịch sử thao tác|Review history')}</summary>${app.history.map((entry) => html`<p>${fmtDateTime(entry.at)} · ${entry.action} · ${entry.actor}</p>`)}</details>`;
}

export default function adminPage(root, { setTitle }) {
  setTitle('Admin');
  const user = getUser();
  if (live && !['owner', 'admin'].includes(user?.role)) {
    render(root, html`<section class="building"><div class="container building__inner">
      <h1 class="t-page">Admin</h1><p>${copy('Khu vực dành cho quản trị viên TSA.|Access is limited to TSA administrators.')}</p>
      ${live && !user ? html`<a class="btn" href="/api/tsa/login?next=admin">${t('nav.loginDiscord')}</a>` : html`<a class="btn" href="#/">${t('notFound.back')}</a>`}
    </div></section>`);
    return;
  }
  const canManageAccess = live && user.role === 'owner';
  const add = disposer();
  render(root, html`<section class="section admin"><div class="container">
    <h1 class="t-page">${copy('Duyệt hồ sơ|Application review')}</h1>
    ${live ? '' : html`<p class="note note--warn"><span>${t('demo.adminNotice')}</span></p><a class="link" href="#/status" data-demo-exit-admin>${t('demo.exitAdmin')}</a>`}
    <p data-admin-message role="status"></p>
    <div class="admin__layout"><div>
      <label class="field admin__queue-filter">${copy('Hồ sơ|Applications')}<select data-queue-filter>
        <option value="waiting">${copy('Chờ xử lý|Awaiting review')}</option><option value="all">${copy('Tất cả hồ sơ|All applications')}</option>
      </select></label>
      <nav class="admin__queue" aria-label="${copy('Hàng chờ|Queue')}" data-queue></nav>
    </div><div class="admin__record" data-record></div></div>
    ${canManageAccess ? html`<section class="admin__access"><h2 class="t-section">${copy('Quyền Admin|Admin access')}</h2>
      <form class="admin__form" data-grant><label class="field">Discord User ID<input class="input" name="id" inputmode="numeric" pattern="[0-9]{17,20}" required /></label><button class="btn" type="submit">${copy('Thêm Admin|Add admin')}</button></form><ul data-admin-list></ul>
      <details class="srecord__answers"><summary>${copy('Lịch sử cấp quyền|Access history')}</summary><div data-access-history></div></details>
    </section>` : ''}
  </div></section>`);
  const message = root.querySelector('[data-admin-message]');
  const queue = root.querySelector('[data-queue]');
  const filter = root.querySelector('[data-queue-filter]');
  const record = root.querySelector('[data-record]');
  let selected = '';
  let current = null;
  let selection = 0;
  const error = (reason) => { message.textContent = reason.message; };
  const load = async (id) => {
    const generation = ++selection;
    selected = id;
    current = null;
    record.replaceChildren();
    const app = await reviewApi.get(id);
    if (generation !== selection) return;
    current = app;
    queue.querySelectorAll('[data-owner]').forEach((button) => button.setAttribute('aria-current', String(button.dataset.owner === id)));
    render(record, review(app, id));
  };
  const loadQueue = async () => {
    const allRows = await reviewApi.list();
    const rows = filter.value === 'all' ? allRows : allRows.filter((row) => waitingStatuses.has(row.status));
    render(queue, rows.length ? rows.map((row) => html`<button type="button" data-owner="${row.owner}" aria-current="${String(row.owner === selected)}"><strong>${row.name}</strong><span class="label">${row.id} · ${statusName(row.status)}</span></button>`) : html`<p>${filter.value === 'all' ? copy('Chưa có hồ sơ.|No applications yet.') : copy('Không có hồ sơ chờ xử lý.|No applications awaiting review.')}</p>`);
    if (!selected && rows.length) await load(rows[0].owner);
  };
  const loadAdmins = async () => {
    if (!canManageAccess) return;
    const { people, history } = await request('/admin/access');
    render(root.querySelector('[data-admin-list]'), people.map(({ id, username }) => html`<li><span class="mono">${username ? `@${username} · ` : ''}${id}</span> <button type="button" class="link" data-revoke="${id}">${copy('Gỡ quyền|Revoke')}</button></li>`));
    render(root.querySelector('[data-access-history]'), history.map(({ action, target, at }) => html`<p>${fmtDateTime(at)} · ${action === 'grant_admin' ? copy('Cấp quyền|Granted') : copy('Gỡ quyền|Revoked')} · ${target}</p>`));
  };
  add(delegate(root, 'click', '[data-owner]', (_, button) => load(button.dataset.owner).catch(error)));
  add(delegate(root, 'change', '[data-queue-filter]', () => loadQueue().catch(error)));
  add(delegate(root, 'submit', '[data-review]', async (event, form) => {
    event.preventDefault();
    if (!current) return;
    const id = selected;
    const data = Object.fromEntries(new FormData(form));
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await reviewApi.save(id, { version: current.version, status: data.status, teamNumber: data.teamNumber, loreNote: data.loreNote, reviewerMessage: data.reviewerMessage, character: Object.fromEntries(fields.map((key) => [key, data[key]])) });
      message.textContent = copy('Đã lưu quyết định.|Decision saved.');
      if (selected === id) await load(id);
      await loadQueue();
    } catch (reason) { error(reason); } finally { button.disabled = false; }
  }));
  add(delegate(root, 'submit', '[data-grant]', (event, form) => {
    event.preventDefault();
    request('/admin/access', 'POST', { id: new FormData(form).get('id').trim() }).then(() => { form.reset(); return loadAdmins(); }).catch(error);
  }));
  add(delegate(root, 'click', '[data-revoke]', (_, button) => request('/admin/access', 'DELETE', { id: button.dataset.revoke }).then(loadAdmins).catch(error)));
  Promise.all([loadQueue(), loadAdmins()]).catch(error);
  return () => { selection++; add.run(); };
}
