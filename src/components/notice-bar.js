/**
 * Site notice: the newest notice the admins have posted, as a system card in the lower left.
 * Closing one hides it for good on this browser and brings up the next. It never covers the
 * topbar or moves the page; it comes in with transform/opacity, or simply appears when
 * motion is off.
 */
import { html, render, delegate, prefersReducedMotion } from '../utils/dom.js';
import { t, L, fmtDate, onLangChange } from '../i18n/index.js';
import { icons } from './icons.js';
import { activeNotices } from '../services/hub.js';
import { still, POP } from '../effects/motion.js';

const SEEN = 'tsa.notices.closed';
const closed = () => { try { return new Set(JSON.parse(localStorage.getItem(SEEN)) || []); } catch { return new Set(); } };
const remember = (id) => { const s = closed(); s.add(id); try { localStorage.setItem(SEEN, JSON.stringify([...s].slice(-60))); } catch { /* ignore */ } };

let box = null, queue = [];

function draw(animate) {
  const notice = queue[0];
  if (!notice) { box?.remove(); box = null; return; }
  if (!box) {
    box = document.createElement('aside');
    box.className = 'notice-card';
    box.setAttribute('aria-label', t('notices.region'));
    document.body.append(box);
  }
  box.classList.toggle('is-alert', notice.tone === 'alert');
  render(box, html`
    <header class="notice-card__head"><span class="notice-card__code">${t('notices.eyebrow')}</span>
      ${queue.length > 1 ? html`<span class="notice-card__meta">1/${queue.length}</span>` : ''}
      <button class="icon-btn notice-card__close" type="button" data-notice-close aria-label="${t('notices.close')}">${icons.close}</button></header>
    <p class="notice-card__text" role="status">${L(notice.text)}</p>
    <p class="notice-card__by">${notice.author ? `— ${notice.author} · ` : ''}${fmtDate(notice.at)}</p>`);
  const calm = still() || prefersReducedMotion() || document.documentElement.classList.contains('perf-lite');
  if (animate && !calm) { box.animate([{ transform: 'translateY(16px) scale(0.92)' }, { transform: 'none' }], { duration: 480, easing: POP }); box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }); }
}

/** Reloads the active notices, e.g. after an admin posts or hides one. */
export async function refreshNotices() {
  const list = await activeNotices();
  const gone = closed();
  const shown = queue[0]?.id;
  queue = list.filter((n) => !gone.has(n.id));
  draw(queue[0]?.id !== shown);
}

export async function initNoticeBar() {
  await refreshNotices();
  onLangChange(() => draw(false));
  delegate(document, 'click', '[data-notice-close]', () => {
    if (!queue[0]) return;
    remember(queue[0].id);
    queue = queue.slice(1);
    draw(!!queue.length);
  });
}
