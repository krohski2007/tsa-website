/** Admin access: everyone sees who the admins are; only the owner adds or removes them. */
import { html, render, delegate, disposer } from '../../utils/dom.js';
import { t, fmtDateTime } from '../../i18n/index.js';
import { live } from '../../services/live.js';
import { getUser } from '../../state/session.js';
import { accessList, grantAdmin, revokeAdmin } from '../../services/hub.js';
import { adminRows, say } from './shared.js';

export default function accessTab(panel) {
  const add = disposer();
  const owner = live && getUser()?.role === 'owner';
  let alive = true;
  render(panel, html`<div class="hubaccess">
    <section class="hubblock" aria-labelledby="hub-admins">
      <header class="hubblock__head"><h3 id="hub-admins">${t('hub.access.list')}</h3></header>
      <div data-people></div>
    </section>
    <section class="hubblock">
      ${owner ? html`<p class="hubblock__note">${t('hub.access.lead')}</p>
        <form class="hubgrant" data-grant><label class="field">${t('hub.access.idLabel')}<input class="input mono" name="id" inputmode="numeric" autocomplete="off" pattern="[0-9]{17,20}" required /></label>
        <button class="btn" type="submit">${t('hub.access.grant')}</button></form>`
      : html`<p class="hub__flag">${live ? t('hub.access.ownerOnly') : t('hub.access.demo')}</p>`}
      <p class="hub__msg" data-msg role="status"></p>
      <details class="srecord__answers"><summary>${t('hub.access.history')}</summary><div data-history></div></details>
    </section>
  </div>`);
  const message = panel.querySelector('[data-msg]');
  const error = (reason) => say(message, reason.message, true);
  const load = async () => {
    const { people, history } = await accessList();
    if (!alive) return;
    render(panel.querySelector('[data-people]'), adminRows(people, { revoke: owner }));
    const name = (id) => { const p = people.find((x) => x.id === id); return p?.username ? `@${p.username}` : id; };
    render(panel.querySelector('[data-history]'), history.length
      ? history.map(({ action, target, actor, at }) => html`<p>${fmtDateTime(at)} · ${action === 'grant_admin' ? t('hub.access.granted') : t('hub.access.revoked')} · ${name(target)} · ${name(actor)}</p>`)
      : html`<p>—</p>`);
  };
  add(delegate(panel, 'submit', '[data-grant]', async (event, form) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await grantAdmin(new FormData(form).get('id').trim());
      form.reset();
      say(message, t('hub.access.done'));
      await load();
    } catch (reason) { error(reason); } finally { button.disabled = false; }
  }));
  add(delegate(panel, 'click', '[data-revoke]', (_, button) => {
    button.disabled = true;
    revokeAdmin(button.dataset.revoke).then(() => { say(message, t('hub.access.done')); return load(); }).catch((reason) => { button.disabled = false; error(reason); });
  }));
  load().catch(error);
  return () => { alive = false; add.run(); };
}
