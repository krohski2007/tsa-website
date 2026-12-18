/**
 * APPLICATION STATUS — record-style page.
 * Only "draft" and "submitted" are produced by this frontend (saved locally). The other
 * states come from the demo switcher and are labelled as demo — no real review exists.
 */
import { html, render, delegate, disposer } from '../../utils/dom.js';
import { winterPost } from '../../gfx/winter-post.js';
import { t, L, fmtDate, fmtDateTime } from '../../i18n/index.js';
import { icons, insignia } from '../../components/icons.js';
import { statusStamp } from '../../components/status-badge.js';
import { openLogin } from '../../components/login-modal.js';
import { openModal, toast } from '../../components/modal.js';
import { pulse } from '../../components/rgb-effect.js';
import { site, LOCAL_STATUSES } from '../../data/content.js';
import { getDivision, getTeamByNumber } from '../../data/organization.js';
import { getUser } from '../../state/session.js';
import { getApplication, hasUnread, markSeen } from '../../state/application.js';
import { withdraw, reply, canEdit, canWithdraw } from '../../services/applications.js';
import { live, syncLiveApplication } from '../../services/live.js';
import { applicationSummary } from './summary.js';
import { pad } from '../../utils/format.js';

/** Demo messages are stored as i18n keys ("demo.*"); real ones as plain text. */
const msg = (v) => (typeof v === 'string' && v.startsWith('demo.') ? t(v) : v);

function timeline(app) {
  const at = (s) => app.statusHistory.find((h) => h.status === s)?.at;
  const decision = app.statusHistory.find((h) => ['approved', 'not_selected'].includes(h.status));
  const info = app.statusHistory.filter((h) => h.status === 'info_requested');
  const nodes = [
    { label: t(app.managed ? 'adminFlow.submitted' : 'status.submitted.label'), at: at('submitted') },
    { label: t('status.pending_review.label'), at: at('pending_review'), sub: info },
    { label: decision ? t(`status.${decision.status}.label`) : t('status.decision'), at: decision?.at },
  ];
  const cur = decision ? 2 : at('pending_review') ? 1 : 0;
  return html`<ol class="timeline">${nodes.map((n, i) => html`
    <li class="timeline__node ${i < cur ? 'is-done' : i === cur ? 'is-current' : 'is-pending'}" ${i === cur ? html`aria-current="step"` : ''}>
      <span class="timeline__dot" aria-hidden="true"></span>
      <div class="timeline__body"><span class="timeline__label">${n.label}</span><span class="mono">${n.at ? fmtDateTime(n.at) : t('status.pending')}</span>
      ${n.sub?.length ? html`<ul class="timeline__sub">${n.sub.map((s) => html`<li><span>${t('status.info_requested.label')}</span><span class="mono">${fmtDate(s.at)}</span></li>`)}</ul>` : ''}</div>
    </li>`)}</ol>`;
}

function letter(app) {
  const d = getDivision(app.assignment?.divisionId);
  const tm = getTeamByNumber(app.assignment?.teamNumber);
  return html`<article class="letter" data-letter aria-labelledby="letter-t">
    <header class="letter__head">
      ${insignia({ cls: 'letter__insignia', title: t('a11y.insignia') })}
      <p class="label">${t(app.managed ? 'adminFlow.official' : 'status.letter.eyebrow')}</p>
      <h2 class="t-page" id="letter-t">${t('status.approved.title')}</h2>
      ${statusStamp('approved', { demo: !app.managed })}
    </header>
    <div class="letter__message"><p>${(app.reviewNotice ? app.reviewerMessage : msg(app.welcomeMessage)) || t(app.managed ? 'status.officialWelcome' : 'demo.welcome')}</p><p class="label">— ${t('status.letter.staff')}</p></div>
    <dl class="kv kv--one">
      <div class="kv__item"><dt class="kv__k">${t('org.division')}</dt><dd class="kv__v">${d ? html`<a class="text-link" href="#/divisions/${d.id}">${L(d.name)}</a>` : '—'}</dd></div>
      <div class="kv__item"><dt class="kv__k">Team</dt><dd class="kv__v">${tm ? html`<a class="text-link" href="#/divisions/${d?.id ?? ''}">Team ${pad(tm.number)}</a>` : '—'}</dd></div>
      <div class="kv__item"><dt class="kv__k">${t('profile.personnelId')}</dt><dd class="kv__v mono-v">${app.personnelId ?? '—'}</dd></div>
    </dl>
    ${app.loreNote ? html`<p class="note"><span>${app.loreNote}</span></p>` : ''}
    ${app.managed ? '' : html`<p class="note"><span>${t('status.letter.assignedNote')}</span></p>`}
    <a class="btn" href="#/profile">${t('cta.record')} ${icons.arrow}</a>
  </article>`;
}

function panel(app) {
  const s = app.status;
  if (s === 'approved') return letter(app);
  return html`<div class="spanel">
    <h2 class="t-section">${t(app.managed && s === 'submitted' ? 'adminFlow.submitted' : `status.${s}.title`)}</h2>
    <p class="t-body">${t(app.managed && s === 'submitted' ? 'adminFlow.waiting' : `status.${s}.body`)}</p>
    ${app.reviewerMessage ? html`<blockquote class="reviewer"><p>${app.managed ? app.reviewerMessage : msg(app.reviewerMessage)}</p><footer class="label">${t('status.reviewerNote')}${app.managed ? '' : ` · ${t('common.demo')}`}</footer></blockquote>` : ''}
    ${s === 'info_requested' ? html`
      ${(app.replies || []).map((r) => html`<div class="reply"><p class="label">${t('status.yourReply')} · ${fmtDateTime(r.at)}</p><p>${r.text}</p></div>`)}
      <form class="field" data-reply novalidate>
        <label class="field__label" for="reply">${t('status.yourReply')}</label>
        <textarea class="textarea" id="reply" rows="4" maxlength="1000" placeholder="${t('status.replyPlaceholder')}"></textarea>
        <div><button class="btn btn--sm" type="submit">${t('status.sendReply')} ${icons.arrow}</button></div>
        ${app.managed ? '' : html`<p class="field__hint">${t('status.replyLocal')}</p>`}
      </form>` : ''}
    ${s === 'not_selected' ? html`<div class="spanel__links"><a class="link" href="#/world">${t('status.exploreArchive')} ${icons.arrow}</a></div>` : ''}
  </div>`;
}

export default async function statusPage(root, { setTitle }) {
  setTitle(t('status.pageTitle'));
  const add = disposer();
  const user = getUser();
  if (live && user && getApplication()?.status !== 'draft') await syncLiveApplication().catch((error) => toast(error.message));
  const app = getApplication();

  if (!user) {
    render(root, html`<section class="page-head"><div class="container page-head__inner">
      ${winterPost('post')}
      <span class="label">${t('status.pageTitle')}</span>
      <h1 class="t-page" data-rgb-title>${t('status.loginTitle')}</h1>
      <p class="page-head__intro">${t('status.loginBody')}</p>
      <div><button class="btn" type="button" data-l>${live ? '' : icons.discord}<span>${t(live ? 'login.accountTitle' : 'nav.loginDiscord')}</span></button></div>
    </div></section><div class="section--tight"></div>`);
    add(delegate(root, 'click', '[data-l]', () => openLogin({ reason: 'login' })));
    return () => add.run();
  }
  if (!app || app.status === 'draft') {
    render(root, html`<section class="page-head"><div class="container page-head__inner">
      ${winterPost('post')}
      <span class="label">${t('status.pageTitle')}</span>
      <h1 class="t-page" data-rgb-title>${t(app ? 'status.draft.title' : 'status.none.title')}</h1>
      <p class="page-head__intro">${t(app ? 'status.draft.body' : 'status.none.body')}</p>
      ${app ? html`<div>${statusStamp('draft')}</div>` : ''}
      <div><a class="btn" href="#/apply">${t(app ? 'cta.continue' : 'cta.create')} ${icons.arrow}</a></div>
    </div></section><div class="section--tight"></div>`);
    return () => add.run();
  }

  const isDemo = !app.managed && (!!app.demo || !LOCAL_STATUSES.includes(app.status));
  const unread = hasUnread();
  const last = app.statusHistory[app.statusHistory.length - 1];
  render(root, html`
    <section class="page-head page-head--compact"><div class="container page-head__inner">
      ${winterPost('post')}
      <div class="page-head__eyebrow"><span class="label">${t('status.record')}</span><span class="mono">${app.id}</span>${isDemo ? html`<span class="tag-placeholder">${t('common.demo')}</span>` : ''}</div>
      <h1 class="t-page" data-rgb-title>${t('status.pageTitle')}</h1>
      ${app.reviewNotice ? html`<p class="notice" role="status">${unread ? html`<span class="avatar__dot avatar__dot--inline" aria-hidden="true"></span>` : ''}${t('status.reviewNotice', { status: t(`status.${app.reviewNotice.status}.label`) })} · ${fmtDateTime(app.reviewNotice.at)}</p>`
        : unread ? html`<p class="notice" role="status"><span class="avatar__dot avatar__dot--inline" aria-hidden="true"></span>${t('status.updated', { status: t(`status.${app.status}.label`), date: fmtDate(last?.at) })}</p>` : ''}
      ${app.managed ? '' : html`<p class="note note--warn"><span><strong>${t('status.honestTitle')}</strong> ${t(isDemo ? 'status.honestDemo' : 'status.honestLocal')}</span></p>`}
    </div></section>
    <div class="container srecord">
      <aside class="srecord__side">
        <dl class="srecord__meta">
          <div><dt class="label">${t('status.appId')}</dt><dd class="mono-v">${app.id}</dd></div>
          <div><dt class="label">${t('status.savedOn')}</dt><dd>${fmtDate(app.submittedAt)}</dd></div>
          <div><dt class="label">${t('status.current')}</dt><dd>${app.managed && app.status === 'submitted' ? t('adminFlow.submitted') : statusStamp(app.status, { demo: isDemo && app.status !== 'submitted' })}</dd></div>
        </dl>
        <div class="marker"><span class="marker__num">—</span><span class="marker__title">${t('status.timeline')}</span></div>
        ${timeline(app)}
        <div class="srecord__actions">
          ${canEdit(app) ? html`<a class="btn btn--ghost btn--sm btn--block" href="#/apply">${icons.edit}<span>${t('status.edit')}</span></a>` : ''}
          ${site.staffContactUrl ? html`<a class="btn btn--ghost btn--sm btn--block" href="${site.staffContactUrl}">${icons.discord}<span>${t('status.contact')}</span></a>` : ''}
          ${canWithdraw(app) ? html`<button class="link srecord__withdraw" type="button" data-withdraw>${t('status.withdraw')}</button>` : ''}
        </div>
      </aside>
      <div class="srecord__main">
        ${panel(app)}
        <details class="srecord__answers"><summary><span class="marker__title">${t('status.answers')}</span><span class="label">${t('common.show')}</span></summary>${applicationSummary(app)}</details>
      </div>
    </div>`);

  markSeen();
  const l = root.querySelector('[data-letter]');
  if (l) setTimeout(() => pulse(l.querySelector('h2'), { duration: 1200, strength: 8 }), 400);

  add(delegate(root, 'submit', '[data-reply]', async (e, f) => {
    e.preventDefault();
    const ta = f.querySelector('textarea');
    if (!ta.value.trim()) { ta.focus(); return; }
    try {
      await reply(ta.value.trim());
      if (!live) toast(t('status.replySaved'));
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } catch (error) { toast(error.message); }
  }));
  add(delegate(root, 'click', '[data-withdraw]', () => {
    const m = openModal({
      label: t('status.withdraw'),
      body: html`<h2 class="modal__title">${t('status.withdrawTitle')}</h2>
        <p class="modal__body">${t('status.withdrawBody', { id: app.id })}</p>
        <div class="modal__actions"><button class="btn" type="button" data-confirm>${t('status.withdraw')}</button><button class="btn btn--ghost" type="button" data-close>${t('status.keep')}</button></div>`,
    });
    m.content.querySelector('[data-confirm]').addEventListener('click', async () => {
      try { await withdraw(); m.close(); toast(t('status.withdrawn')); location.hash = '#/'; }
      catch (error) { toast(error.message); }
    });
  }));
  return () => add.run();
}
