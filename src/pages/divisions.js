/** 04 DIVISIONS (v9): four tall strips; the one you point at opens, the rest fold to their spine. */
import { html, render, delegate, disposer } from '../utils/dom.js';
import { t, L } from '../i18n/index.js';
import { icons, insignia } from '../components/icons.js';
import { shell, sec, mountShell, redacted } from '../components/page.js';
import { frost, flake } from '../gfx/lights.js';
import { divisions, divisionStats, ORG_IS_SAMPLE } from '../data/organization.js';

export default function divisionsPage(root, { setTitle }) {
  setTitle(t('nav.divisions'));
  const add = disposer();
  const first = divisions.find((d) => !d.sealed)?.id;
  render(root, shell({
    num: '04', eyebrow: t('p8.head.divisions'), title: t('p8.divs.title'), lead: t('p8.divs.lead'), print: 'compass',
    body: html`${sec('list', 1, t('p9.divs.list'), html`
      <p class="strips__hint">${t('p9.divs.hint')}</p>
      <ul class="strips" data-strips>${divisions.map((d) => {
        const s = divisionStats(d.id);
        return html`<li class="strip ${d.sealed ? 'is-sealed' : ''} ${d.id === first ? 'is-open' : ''}" style="--div:${d.accent}" data-strip>
          <a href="#/divisions/${d.id}" ${d.sealed ? html`data-locked` : ''}>
            <span class="strip__glow" aria-hidden="true"></span>${d.sealed ? frost() : ''}
            <span class="strip__spine"><span class="strip__num">${String(d.number).padStart(2, '0')}</span><span class="strip__vname">${d.name}</span>${d.sealed ? html`<span class="strip__lock">${flake}</span>` : ''}</span>
            <span class="strip__mark" aria-hidden="true">${insignia({ glyph: d.glyph, title: '', strokeWidth: 0.9 })}</span>
            <span class="strip__body">
              <strong class="strip__name">${d.name}</strong>
              ${d.sealed ? html`<span class="seal seal--frozen">${flake} ${t('christmas.frozen')}</span><span class="strip__desc">${t('p8.divs.sealedBody')}</span>` : html`
              <span class="strip__desc">${d.specialization ? L(d.specialization) : t('p8.divs.unannounced')}</span>
              <dl class="strip__kv">
                <div><dt>${t('p8.divs.stats.teams')}</dt><dd>${s.teams}</dd></div>
                <div><dt>${t('p8.divs.stats.people')}</dt><dd>${s.personnel}</dd></div>
                <div><dt>${t('p8.divs.commander')}</dt><dd>${d.commanderId ? redacted(90, t('p8.org.withheld')) : '—'}</dd></div>
              </dl>
              <span class="strip__go">${t('p8.divs.open')} ${icons.arrow}</span>`}
            </span>
          </a></li>`;
      })}</ul>
      ${ORG_IS_SAMPLE ? html`<p class="sample-note">${t('p8.org.sample')}</p>` : ''}`)}`,
  }));
  add(mountShell(root));
  const list = root.querySelector('[data-strips]');
  const open = (li) => { if (!li || li.classList.contains('is-open')) return; list.querySelectorAll('[data-strip]').forEach((x) => x.classList.toggle('is-open', x === li)); };
  add(delegate(list, 'pointerover', '[data-strip]', (e, li) => { if (e.pointerType === 'mouse') open(li); }));
  add(delegate(list, 'focusin', '[data-strip]', (e, li) => open(li)));
  return () => add.run();
}
