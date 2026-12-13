/**
 * ADMIN HUB — every admin task in one place: overview (who is online, what waits), review,
 * series progress, notices and admin access. Tabs live in the query (#/admin?tab=review) so
 * switching them re-renders in place without the route wipe.
 * Live: owner and admins only. Demo: after "Try Admin" in the demo panel.
 */
import { html, render } from '../../utils/dom.js';
import { t } from '../../i18n/index.js';
import { getUser } from '../../state/session.js';
import { canReviewApplications } from '../../state/admin-access.js';
import { live } from '../../services/live.js';

const TABS = {
  overview: () => import('./overview.js'),
  review: () => import('./review.js'),
  progress: () => import('./progress.js'),
  notices: () => import('./notices.js'),
  access: () => import('./access.js'),
};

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
  setTitle(`${t('hub.title')} · ${t(`hub.tabs.${tab}`)}`);
  render(root, html`<section class="hub"><div class="container">
    <header class="hub__head">
      <div><p class="hub__code" aria-hidden="true">${t('hub.code')}</p><h1 class="hub__title" data-rgb-title>${t('hub.title')}</h1><p class="hub__lead">${t('hub.lead')}</p></div>
      ${live ? '' : html`<a class="link" href="#/status" data-demo-exit-admin>${t('demo.exitAdmin')}</a>`}
    </header>
    ${live ? '' : html`<p class="hub__demo">${t('demo.adminNotice')}</p>`}
    <nav class="hubtabs" aria-label="${t('hub.tabsLabel')}">${Object.keys(TABS).map((id, i) => html`<a class="hubtabs__tab" href="#/admin?tab=${id}" ${id === tab ? html`aria-current="page"` : ''}>
      <span class="hubtabs__n" aria-hidden="true">0${i + 1}</span><span>${t(`hub.tabs.${id}`)}</span></a>`)}</nav>
    <div class="hub__panel" data-hub-panel></div>
  </div></section>`);
  const mod = await TABS[tab]();
  return mod.default(root.querySelector('[data-hub-panel]'));
}
