/**
 * 06 DEVLOG — patch notes built from the git history (scripts/devlog.mjs → public/devlog.json).
 * One card per day of work; each line is tagged New / Improved / Fixed and can be filtered.
 * The same lines go to Discord when commits are pushed, so the site and the server read alike.
 */
import { html, render, delegate, disposer } from '../utils/dom.js';
import { t, getLang } from '../i18n/index.js';
import { asset } from '../utils/asset.js';
import { shell, sec, mountShell } from '../components/page.js';
import { revealOnScroll } from '../effects/motion.js';
import { brackets } from '../gfx/index.js';

const TYPES = ['new', 'improve', 'fix'];
const PAGE = 6;
const pad = (n) => String(n).padStart(2, '0');
const dayParts = (iso) => {
  const d = new Date(`${iso}T12:00:00`);
  return {
    day: pad(d.getDate()),
    month: new Intl.DateTimeFormat(getLang(), { month: 'short' }).format(d),
    year: d.getFullYear(),
    weekday: new Intl.DateTimeFormat(getLang(), { weekday: 'long' }).format(d),
  };
};
const build = (iso) => iso.replaceAll('-', '.');

function patch(release, index, filter, latest) {
  const items = release.items.filter((item) => filter === 'all' || item.type === filter);
  if (!items.length) return '';
  const when = dayParts(release.date);
  const counts = TYPES.map((type) => [type, items.filter((item) => item.type === type).length]).filter(([, n]) => n);
  return html`<article class="patch reveal ${latest ? 'is-latest' : ''}" style="--rd:${Math.min(index, 3) * 70}ms" aria-labelledby="patch-${release.date}">
    <div class="patch__when">
      <span class="patch__node" aria-hidden="true"></span>
      <time datetime="${release.date}"><strong>${when.day}</strong><span>${when.month} ${when.year}</span><small>${when.weekday}</small></time>
    </div>
    <div class="patch__card">
      ${brackets({ size: 10 })}
      <header class="patch__head">
        <h3 id="patch-${release.date}"><span class="patch__code mono">BUILD</span> ${build(release.date)}</h3>
        ${latest ? html`<span class="patch__latest">${t('devlog.latest')}</span>` : ''}
        <span class="patch__sum mono">${counts.map(([type, n]) => html`<span class="is-${type}">${n} ${t(`devlog.types.${type}`)}</span>`)}</span>
      </header>
      <ul class="patch__list">${items.map((item) => html`<li class="patch__item is-${item.type}">
        <span class="ptag">${t(`devlog.types.${item.type}`)}</span>
        <p>${item.text}</p>
        <code class="patch__sha" title="${t('devlog.commit')}">${item.sha}</code>
      </li>`)}</ul>
    </div>
  </article>`;
}

export default async function devlogPage(root, { setTitle }) {
  setTitle(t('nav.devlog'));
  const add = disposer();
  let data = null;
  try {
    const response = await fetch(asset('devlog.json'), { cache: 'no-cache' });
    if (response.ok) data = await response.json();
  } catch { /* shown as the empty state */ }
  const releases = data?.releases || [];
  const all = releases.flatMap((r) => r.items);
  const count = (type) => (type === 'all' ? all.length : all.filter((item) => item.type === type).length);
  const latest = releases[0];

  render(root, shell({
    num: '06', eyebrow: t('devlog.eyebrow'), title: t('devlog.title'), lead: t('devlog.lead'), print: 'logbook',
    headExtra: latest ? html`<dl class="devstats">
      <div><dt>${t('devlog.stats.build')}</dt><dd class="mono">${build(latest.date)}</dd></div>
      <div><dt>${t('devlog.stats.changes')}</dt><dd class="mono">${pad(all.length)}</dd></div>
      <div><dt>${t('devlog.stats.fixes')}</dt><dd class="mono">${pad(count('fix'))}</dd></div>
      <div><dt>${t('devlog.stats.patches')}</dt><dd class="mono">${pad(releases.length)}</dd></div>
    </dl>` : '',
    body: sec('log', 1, t('devlog.section'), releases.length ? html`
      <div class="chips devfilter" role="group" aria-label="${t('devlog.filter')}">
        ${['all', ...TYPES].map((type) => html`<button type="button" class="chip devchip is-${type}" data-filter="${type}" aria-pressed="${String(type === 'all')}">
          ${type === 'all' ? t('devlog.all') : t(`devlog.types.${type}`)}<span class="devchip__n mono">${count(type)}</span></button>`)}
      </div>
      <div class="patches" data-patches aria-live="polite"></div>
      <div class="devmore"><button type="button" class="btn btn--ghost" data-more hidden>${t('devlog.more')}</button></div>
      <p class="sample-note">${t('devlog.note')}</p>`
      : html`<p class="devempty">${t('devlog.empty')}</p>`),
  }));
  add(mountShell(root));
  if (!releases.length) return () => add.run();

  const list = root.querySelector('[data-patches]');
  const more = root.querySelector('[data-more]');
  let filter = 'all';
  let shown = PAGE;
  let stopReveal = () => {};
  const draw = () => {
    const visible = releases.filter((r) => r.items.some((item) => filter === 'all' || item.type === filter));
    render(list, visible.slice(0, shown).map((release, i) => patch(release, i, filter, release === releases[0])));
    more.hidden = visible.length <= shown;
    stopReveal();
    stopReveal = revealOnScroll(list);
  };
  draw();
  add(() => stopReveal());
  add(delegate(root, 'click', '[data-filter]', (_, button) => {
    filter = button.dataset.filter;
    shown = PAGE;
    root.querySelectorAll('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    draw();
  }));
  add(delegate(root, 'click', '[data-more]', () => {
    const before = list.children.length;
    shown += PAGE;
    draw();
    list.children[before]?.querySelector('h3')?.setAttribute('tabindex', '-1');
    list.children[before]?.querySelector('h3')?.focus({ preventScroll: true });
  }));
  return () => add.run();
}
