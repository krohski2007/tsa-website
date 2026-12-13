/** Overview: which admins are online right now, and what is waiting for them. */
import { html, render } from '../../utils/dom.js';
import { t, L, fmtNumber } from '../../i18n/index.js';
import { reviewApi, waiting } from './review.js';
import { allNotices, getMilestones, onlineAdmins } from '../../services/hub.js';
import { adminRows } from './shared.js';

export default function overview(panel) {
  render(panel, html`<div class="hubover">
    <div class="hubstats" data-stats aria-busy="true"></div>
    <section class="hubblock" aria-labelledby="hub-online">
      <header class="hubblock__head"><h2 id="hub-online">${t('hub.overview.online')}</h2><p class="mono" data-count></p></header>
      <div data-roster aria-live="polite"></div>
      <p class="hubblock__note">${t('hub.overview.refreshNote')}</p>
    </section>
  </div>`);
  const stats = panel.querySelector('[data-stats]');
  let alive = true;

  const tile = (n, label, tab, value) => html`<a class="hubstat" href="#/admin?tab=${tab}">
    <span class="hubstat__n" aria-hidden="true">${n}</span>
    <strong class="hubstat__value">${value}</strong><span class="hubstat__label">${label}</span>
    <span class="hubstat__go">${t('hub.overview.go')} →</span></a>`;

  const loadStats = async () => {
    const [apps, notices] = await Promise.all([reviewApi.list().catch(() => []), allNotices().catch(() => [])]);
    if (!alive) return;
    const part = getMilestones().find((m) => m.state === 'live');
    render(stats, html`${[
      tile('A', t('hub.overview.pending'), 'review', fmtNumber(apps.filter((a) => waiting.has(a.status)).length)),
      tile('B', t('hub.overview.notices'), 'notices', fmtNumber(notices.filter((n) => n.active).length)),
      tile('C', t('hub.overview.live'), 'progress', part ? L(part.name) : t('hub.overview.none')),
    ]}`);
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
  loadStats();
  loadRoster();
  const timer = setInterval(() => { if (!document.hidden) loadRoster(); }, 30_000);
  return () => { alive = false; clearInterval(timer); };
}
