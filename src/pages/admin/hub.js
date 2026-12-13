/**
 * ADMIN HUB — every admin task in one place. A grouped side rail (operations, content, system)
 * and one panel; the tab lives in the query (#/admin?tab=review) so switching re-renders in place
 * without the route wipe.
 * Live: owner and admins only. Demo: after "Try Admin" in the demo panel.
 */
import { html, render } from '../../utils/dom.js';
import { t } from '../../i18n/index.js';
import { getUser } from '../../state/session.js';
import { canReviewApplications } from '../../state/admin-access.js';
import { live } from '../../services/live.js';
import { initials } from '../../utils/format.js';

const TABS = {
  overview: () => import('./overview.js'),
  review: () => import('./review.js'),
  accounts: () => import('./accounts.js'),
  progress: () => import('./progress.js'),
  notices: () => import('./notices.js'),
  access: () => import('./access.js'),
  activity: () => import('./activity.js'),
};
const GROUPS = [['ops', ['overview', 'review', 'accounts']], ['content', ['progress', 'notices']], ['system', ['access', 'activity']]];
const ORDER = GROUPS.flatMap(([, ids]) => ids);

export default async function adminHub(root, { query, setTitle }) {
  setTitle(t('hub.title'));
  if (!canReviewApplications()) {
    const user = getUser();
    render(root, html`<section class="building"><div class="container building__inner">
      <h1 class="t-page">${t('hub.title')}</h1><p>${t('hub.denied')}</p>
      ${live && !user ? html`<a class="btn" href="/api/tsa/login?next=admin">${t('nav.loginDiscord')}</a>`
        : !live ? html`<a class="btn" href="#/admin" data-demo-admin>${t('demo.tryAdmin')}</a>` : html`<a class="btn" href="#/">${t('notFound.back')}</a>`}
    </div></section>`);
    return undefined;
  }
  const tab = TABS[query.tab] ? query.tab : 'overview';
  const n = (id) => String(ORDER.indexOf(id) + 1).padStart(2, '0');
  const user = getUser();
  const role = live ? user?.role : 'owner';
  setTitle(`${t('hub.title')} · ${t(`hub.tabs.${tab}`)}`);

  render(root, html`<section class="hub"><div class="container">
    <header class="hub__head">
      <div class="hub__titles"><p class="hub__code" aria-hidden="true">${t('hub.code')}</p><h1 class="hub__title" data-rgb-title>${t('hub.title')}</h1></div>
      <div class="hub__me">
        <span class="hub__me-face" aria-hidden="true">${user?.avatar ? html`<img src="${user.avatar}" alt="" />` : initials(user?.displayName || 'Admin')}</span>
        <span class="hub__me-who"><strong>${user?.displayName || t('hub.you')}</strong><span class="hubroster__role ${role === 'owner' ? 'is-owner' : ''}">${t(`hub.roles.${role || 'admin'}`)}</span></span>
        ${live ? '' : html`<a class="link" href="#/status" data-demo-exit-admin>${t('demo.exitAdmin')}</a>`}
      </div>
    </header>
    ${live ? '' : html`<p class="hub__demo">${t('demo.adminNotice')}</p>`}
    <div class="hub__body">
      <nav class="hubnav" aria-label="${t('hub.tabsLabel')}">${GROUPS.map(([group, ids]) => html`<div class="hubnav__group">
        <p class="hubnav__label" aria-hidden="true">${t(`hub.groups.${group}`)}</p>
        ${ids.map((id) => html`<a class="hubnav__tab" href="#/admin?tab=${id}" ${id === tab ? html`aria-current="page"` : ''}>
          <span class="hubnav__n" aria-hidden="true">${n(id)}</span><span class="hubnav__name">${t(`hub.tabs.${id}`)}</span>
          ${id === 'review' ? html`<span class="hubnav__badge" data-waiting hidden><span aria-hidden="true"></span><span class="sr-only"></span></span>` : ''}</a>`)}
      </div>`)}</nav>
      <div class="hub__main">
        <header class="hub__panelhead"><span class="hub__panelnum" aria-hidden="true">${n(tab)}</span>
          <div><h2 class="hub__paneltitle">${t(`hub.tabs.${tab}`)}</h2><p class="hub__lead">${t(`hub.desc.${tab}`)}</p></div></header>
        <div class="hub__panel" data-hub-panel></div>
      </div>
    </div>
  </div></section>`);

  // how many applications wait, shown on the Review item of the rail
  import('./review.js').then(({ reviewApi, waiting }) => reviewApi.list().then((rows) => {
    const count = rows.filter((row) => waiting.has(row.status)).length;
    const badge = root.querySelector('[data-waiting]');
    if (!badge || !count) return;
    badge.firstElementChild.textContent = count;
    badge.lastElementChild.textContent = t('hub.waitingBadge', { n: count });
    badge.hidden = false;
  })).catch(() => {});

  const mod = await TABS[tab]();
  return mod.default(root.querySelector('[data-hub-panel]'), query);
}
