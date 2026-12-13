/** Overview: four counters, then who is on duty beside what just happened. */
import { html, render } from '../../utils/dom.js';
import { t, L, fmtNumber } from '../../i18n/index.js';
import { live } from '../../services/live.js';
import { reviewApi, waiting } from './review.js';
import { allNotices, getMilestones, onlineAdmins, accountsList, auditLog } from '../../services/hub.js';
import { adminRows, activityRows } from './shared.js';

export default function overview(panel) {
  render(panel, html`<div class="hubover">
    <div class="hubstats" data-stats aria-busy="true"></div>
    <div class="hubover__grid">
      <section class="hubblock" aria-labelledby="hub-online">
        <header class="hubblock__head"><h3 id="hub-online">${t('hub.overview.online')}</h3><p class="mono" data-count></p></header>
        <div data-roster aria-live="polite"></div>
        <p class="hubblock__note">${t('hub.overview.refreshNote')}</p>
      </section>
      <section class="hubblock" aria-labelledby="hub-recent">
        <header class="hubblock__head"><h3 id="hub-recent">${t('hub.overview.recent')}</h3><a class="link" href="#/admin?tab=activity">${t('hub.overview.all')}</a></header>
        <ul class="hubact hubact--compact" data-recent></ul>
      </section>
    </div>
  </div>`);
  const stats = panel.querySelector('[data-stats]');
  let alive = true;

  const tile = (n, label, tab, value, sub = '') => html`<a class="hubstat" href="#/admin?tab=${tab}">
    <span class="hubstat__n" aria-hidden="true">${n}</span>
    <strong class="hubstat__value">${value}</strong><span class="hubstat__label">${label}</span>
    ${sub ? html`<span class="hubstat__sub">${sub}</span>` : ''}
    <span class="hubstat__go" aria-hidden="true">${t('hub.overview.go')} →</span></a>`;

  const loadStats = async () => {
    const [apps, notices, accounts] = await Promise.all([reviewApi.list().catch(() => []), allNotices().catch(() => []), accountsList().catch(() => [])]);
    if (!alive) return;
    const part = getMilestones().find((m) => m.state === 'live');
    const week = Date.now() - 7 * 864e5;
    const fresh = accounts.filter((a) => a.firstSeen && new Date(a.firstSeen).getTime() > week).length;
    render(stats, [
      tile('A', t('hub.overview.pending'), 'review', fmtNumber(apps.filter((a) => waiting.has(a.status)).length)),
      tile('B', t('hub.overview.accounts'), 'accounts', fmtNumber(accounts.length), fresh ? t('hub.overview.newWeek', { n: fresh }) : ''),
      tile('C', t('hub.overview.notices'), 'notices', fmtNumber(notices.filter((n) => n.active).length)),
      tile('D', t('hub.overview.live'), 'progress', part ? L(part.name) : t('hub.overview.none')),
    ]);
    stats.removeAttribute('aria-busy');
  };
  const loadRoster = async () => {
    const people = await onlineAdmins().catch(() => null);
    if (!alive || !people) return;
    const on = people.filter((p) => p.online).length;
    panel.querySelector('[data-count]').textContent = t('hub.overview.count', { n: on, total: people.length });
    // online first, then most recently seen
    const sorted = [...people].sort((a, b) => (b.online - a.online) || String(b.lastSeen || '').localeCompare(String(a.lastSeen || '')));
    render(panel.querySelector('[data-roster]'), adminRows(sorted));
  };
  const loadRecent = async () => {
    const box = panel.querySelector('[data-recent]');
    const { entries, people } = await auditLog().catch(() => ({ entries: [], people: {} }));
    if (!alive) return;
    const top = entries.slice(0, 7);
    render(box, top.length ? activityRows(top, people, { compact: true }) : html`<li class="hubblock__note">${live ? t('hub.overview.noActivity') : t('hub.activity.demo')}</li>`);
  };
  loadStats();
  loadRoster();
  loadRecent();
  const timer = setInterval(() => { if (!document.hidden) { loadRoster(); loadRecent(); } }, 30_000);
  return () => { alive = false; clearInterval(timer); };
}
