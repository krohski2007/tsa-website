/** Notices: write one, and hide, show or delete the ones already posted. */
import { html, render, delegate, disposer } from '../../utils/dom.js';
import { t, L, fmtDateTime } from '../../i18n/index.js';
import { allNotices, postNotice, setNoticeActive, deleteNotice } from '../../services/hub.js';
import { refreshNotices } from '../../components/notice-bar.js';
import { say } from './shared.js';

export default function noticesTab(panel) {
  const add = disposer();
  let alive = true;
  render(panel, html`<div class="hubnotes">
    <form class="hubblock hubcompose" data-compose>
      <header class="hubblock__head"><h3>${t('hub.notices.compose')}</h3></header>
      <label class="field">${t('hub.notices.textVi')}<textarea class="textarea" name="vi" rows="3" maxlength="280" required></textarea></label>
      <label class="field">${t('hub.notices.textEn')}<textarea class="textarea" name="en" rows="3" maxlength="280"></textarea></label>
      <fieldset class="hubtone"><legend>${t('hub.notices.tone')}</legend>
        <label><input type="radio" name="tone" value="info" checked /> ${t('hub.notices.info')}</label>
        <label><input type="radio" name="tone" value="alert" /> ${t('hub.notices.alert')}</label>
      </fieldset>
      <p class="hubblock__note">${t('hub.notices.hint')}</p>
      <button class="btn" type="submit">${t('hub.notices.post')}</button>
      <p class="hub__msg" data-msg role="status"></p>
    </form>
    <section class="hubblock" aria-labelledby="hub-posted">
      <header class="hubblock__head"><h3 id="hub-posted">${t('hub.notices.list')}</h3></header>
      <ul class="hubnotelist" data-list></ul>
    </section>
  </div>`);
  const message = panel.querySelector('[data-msg]');
  const list = panel.querySelector('[data-list]');
  const error = (reason) => say(message, reason.message, true);

  const load = async () => {
    const notices = await allNotices();
    if (!alive) return;
    render(list, notices.length ? notices.map((n) => html`<li class="hubnote ${n.tone === 'alert' ? 'is-alert' : ''} ${n.active ? '' : 'is-hidden'}">
      <p class="hubnote__text">${L(n.text)}</p>
      <p class="hubnote__meta mono">${n.active ? t('hub.notices.shown') : t('hub.notices.hidden')} · ${t(`hub.notices.${n.tone === 'alert' ? 'alert' : 'info'}`)} · ${fmtDateTime(n.at)} · ${t('hub.notices.by', { name: n.author || '—' })}</p>
      <span class="hubnote__tools">
        <button class="link" type="button" data-toggle="${n.id}" data-active="${n.active ? '1' : ''}">${n.active ? t('hub.notices.hide') : t('hub.notices.show')}</button>
        <button class="link hubnote__del" type="button" data-delete="${n.id}">${t('hub.notices.remove')}</button>
      </span>
    </li>`) : html`<li class="hubblock__note">${t('hub.notices.empty')}</li>`);
  };
  const after = () => load().then(refreshNotices);

  add(delegate(panel, 'submit', '[data-compose]', async (event, form) => {
    event.preventDefault();
    const data = new FormData(form);
    const vi = String(data.get('vi')).trim();
    if (!vi) { form.querySelector('[name="vi"]').focus(); return; }
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await postNotice({ text: { vi, en: String(data.get('en')).trim() }, tone: data.get('tone') });
      form.reset();
      say(message, t('hub.notices.posted'));
      await after();
    } catch (reason) { error(reason); } finally { button.disabled = false; }
  }));
  add(delegate(panel, 'click', '[data-toggle]', (_, b) => setNoticeActive(b.dataset.toggle, !b.dataset.active).then(after).catch(error)));
  add(delegate(panel, 'click', '[data-delete]', (_, b) => deleteNotice(b.dataset.delete).then(after).catch(error)));
  load().catch(error);
  return () => { alive = false; add.run(); };
}
