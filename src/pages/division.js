/** DIVISION (v9): overview, the roster board of every Team, and the other Divisions. */
import { html, render, disposer } from '../utils/dom.js';
import { t, L } from '../i18n/index.js';
import { icons, insignia } from '../components/icons.js';
import { shell, sec, mountShell, redacted, bigMark } from '../components/page.js';
import { divisions, getDivision, teamsOf, divisionStats, isTeamSealed, teamLabel, ORG_IS_SAMPLE } from '../data/organization.js';

export default function divisionPage(root, { params, setTitle }) {
  const d = getDivision(params.id);
  const add = disposer();
  if (!d) return import('./not-found.js').then((m) => m.default(root, { setTitle }));
  setTitle(d.name);
  const others = divisions.filter((x) => x.id !== d.id);
  const s = divisionStats(d.id);
  const back = html`<a class="link link--back" href="#/divisions">${icons.arrowLeft} ${t('p8.divs.back')}</a>`;
  const othersList = html`<ul class="dothers">${others.map((o) => html`<li><a href="#/divisions/${o.id}" class="${o.sealed ? 'is-sealed' : ''}" style="--div:${o.accent}" ${o.sealed ? html`data-locked` : ''}>
    <span class="dothers__mark">${insignia({ glyph: o.glyph, title: '', strokeWidth: 1.2 })}</span><span class="dothers__n">${String(o.number).padStart(2, '0')}</span><strong>${o.name}</strong>
    <span class="dothers__go">${o.sealed ? html`<span data-lock>${icons.lock}</span>` : icons.arrow}</span></a></li>`)}</ul>`;

  if (d.sealed) {
    render(root, shell({
      num: String(d.number).padStart(2, '0'), eyebrow: t('p8.head.divisions'), title: t('p8.divs.sealedTitle', { name: d.name }), lead: t('p8.divs.sealedBody'),
      cls: 'cx--div is-sealed', style: `--div:${d.accent}`, mark: bigMark(d.glyph),
      headExtra: html`<div class="cxh__row">${back}<span class="seal">${icons.lock} ${t('p8.org.sealed')}</span></div>`,
      sections: [{ id: 'others', label: t('p9.div.others') }],
      body: sec('others', 1, t('p9.div.others'), othersList),
    }));
    add(mountShell(root));
    return () => add.run();
  }

  const ts = teamsOf(d.id);
  render(root, shell({
    num: String(d.number).padStart(2, '0'), eyebrow: t('p8.head.divisions'), title: d.name, lead: d.specialization ? L(d.specialization) : t('p8.divs.unannounced'),
    cls: 'cx--div', style: `--div:${d.accent}`, mark: bigMark(d.glyph),
    headExtra: html`<div class="cxh__row">${back}</div>`,
    sections: [{ id: 'overview', label: t('p9.div.overview') }, { id: 'teams', label: t('p9.div.teams') }, { id: 'others', label: t('p9.div.others') }],
    body: html`
      ${sec('overview', 1, t('p9.div.overview'), html`<div class="dov">
        <dl class="dov__stats">
          <div class="frame"><dt>${t('p8.divs.stats.teams')}</dt><dd>${s.teams}</dd></div>
          <div class="frame"><dt>${t('p8.divs.stats.people')}</dt><dd>${s.personnel}</dd></div>
          <div class="frame"><dt>${t('p8.divs.stats.realm')}</dt><dd class="is-text">${d.dimension ? L(d.dimension) : t('p8.divs.unannounced')}</dd></div>
          <div class="frame"><dt>${t('p8.divs.commander')}</dt><dd class="is-text">${d.commanderId ? redacted(80, t('p8.org.withheld')) : '—'}</dd></div>
        </dl>
        <div class="dov__mission"><p class="label">${t('p8.divs.mission')}</p><p>${d.mission ? L(d.mission) : t('p8.divs.missionEmpty')}</p></div>
      </div>`)}
      ${sec('teams', 2, t('p8.divs.teamsTitle'), html`<ul class="roster">${ts.map((tm) => {
        const sealed = isTeamSealed(tm);
        const slot = (role, filled, w) => html`<li class="rslot ${filled ? '' : 'is-empty'}"><span class="rslot__role">${role}</span><span class="rslot__face" aria-hidden="true"></span>${filled ? redacted(w, t('p8.org.withheld')) : html`<span class="slot__none">—</span>`}</li>`;
        return html`<li class="rboard frame ${sealed ? 'is-sealed' : ''}">
          <div class="rboard__head"><strong>${teamLabel(tm)}</strong>${sealed ? html`<span class="seal">${icons.lock} ${t('p8.org.sealed')}</span>` : html`<span class="label">${(tm.memberIds || []).length + (tm.captainId ? 1 : 0) + (tm.viceCaptainId ? 1 : 0)} / ${t('p8.divs.stats.people')}</span>`}</div>
          ${sealed ? html`<div class="rboard__sealed" aria-hidden="true">${[0, 1, 2, 3].map(() => html`<span></span>`)}</div>` : html`<ul class="rboard__slots">
            ${slot(t('p9.div.captain'), !!tm.captainId, 72)}${slot(t('p9.div.vice'), !!tm.viceCaptainId, 60)}
            ${(tm.memberIds || []).map((_, k) => slot(t('p9.div.agent'), true, 42 + ((k * 19) % 40)))}</ul>`}
        </li>`;
      })}</ul>${ORG_IS_SAMPLE ? html`<p class="sample-note">${t('p8.org.sample')}</p>` : ''}`)}
      ${sec('others', 3, t('p9.div.others'), othersList)}`,
  }));
  add(mountShell(root));
  return () => add.run();
}
