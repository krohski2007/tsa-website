/**
 * 03 ORGANIZATION (v11) — the core page. A command tree in the game-UI language:
 * headquarters at the top of a trunk, each Division a selector bar branching off it (the list
 * simply grows when Divisions are added), and a dossier stage for the picked Division: its mark
 * inside orbit rings, its stats, and its Teams as numbered tiles hanging from one bus line.
 * Picking a Team opens its positions. Then the roles ladder and a filterable directory.
 */
import { html, render, delegate, disposer } from '../utils/dom.js';
import { t, L, tList } from '../i18n/index.js';
import { icons, insignia } from '../components/icons.js';
import { shell, sec, mountShell, redacted } from '../components/page.js';
import { divisions, teams, teamsOf, divisionStats, teamSize, isTeamSealed, getDivision, getTeamByNumber, teamLabel, ORG_IS_SAMPLE } from '../data/organization.js';
import { loadRoster, roleName } from '../services/roster.js';
import { getApplication } from '../state/application.js';
import { profileAccess } from '../state/cta.js';
import { ctaButton } from '../components/navigation.js';
import { orbit, ghost, brackets, hatch } from '../gfx/index.js';
import { frost, flake } from '../gfx/lights.js';
import { still } from '../effects/motion.js';

const pad = (n) => String(n).padStart(2, '0');

function tree() {
  return html`<div class="otree__rail">
    <div class="otree__hq">${insignia({ title: '' })}<div><strong>${t('home2.org.hq')}</strong><span class="label">${t('home2.org.hqSub')}</span></div></div>
    <ol class="otree__divs">${divisions.map((d) => {
      const s = divisionStats(d.id);
      return html`<li><button class="odiv ${d.sealed ? 'is-sealed' : ''}" type="button" style="--div:${d.accent}" data-pick-div="${d.id}" aria-pressed="false">
        <span class="odiv__no" aria-hidden="true">${pad(d.number)}</span>
        <span class="odiv__mark" aria-hidden="true">${insignia({ glyph: d.glyph, title: '', strokeWidth: 1.4 })}</span>
        <span class="odiv__txt"><strong>${d.name}</strong><span>${d.sealed ? html`${flake} ${t('christmas.frozen')}` : (d.specialization ? L(d.specialization) : t('p8.divs.unannounced'))}</span></span>
        <span class="odiv__meta">${d.sealed ? '—' : t('home2.org.teams', { n: s.teams })}</span>${d.sealed ? frost({ crystal: false }) : ''}
      </button></li>`;
    })}</ol>
  </div>`;
}

const teamBox = (tm, roster) => (tm
  ? html`<div class="opanel__tt"><p class="label">${t('p9.org.team')}</p><strong>${teamLabel(tm)}</strong></div>${slots(tm, roster)}`
  : html`<p class="opanel__hint">${t('p9.org.mapHint')}</p>`);

function slots(tm, roster) {
  if (isTeamSealed(tm)) return html`<p class="seal">${icons.lock} ${t('p8.org.sealed')}</p>`;
  const members = roster.get(tm.number) || [];
  const vacant = (role) => (members.some((m) => m.role === role) ? '' : html`<li class="slot is-empty"><span class="slot__role">${roleName(role)}</span><span class="slot__none">—</span></li>`);
  const member = (agent) => html`<li class="slot"><span class="slot__role">${roleName(agent.role)}</span>${agent.avatar ? html`<img class="slot__portrait" src="${agent.avatar}" alt="" />` : ''}<strong>${agent.name}</strong>${agent.callsign ? html`<small>${agent.callsign}</small>` : ''}</li>`;
  const of = (role) => members.filter((m) => m.role === role).map(member);
  // Captain and vice captain keep their places, filled or vacant; then every other title and the agents.
  return html`<ul class="slots" aria-label="${t('p9.org.slots')}">
    ${of('captain')}${vacant('captain')}${of('vice')}${vacant('vice')}
    ${members.filter((m) => m.role !== 'captain' && m.role !== 'vice').map(member)}
  </ul>`;
}

function panel(d, tm, roster) {
  const s = divisionStats(d.id);
  const ts = teamsOf(d.id);
  return html`<div class="opanel ${d.sealed ? 'is-sealed' : ''}" style="--div:${d.accent}">
    ${ghost(d.name, { cls: 'opanel__ghost' })}
    <div class="opanel__head">
      <span class="opanel__mark" aria-hidden="true">${orbit({ rings: [[290, 290, 0], [250, 250, 0, true], [290, 120, -28]], cls: 'opanel__orbit' })}${insignia({ glyph: d.glyph, title: '', strokeWidth: 1.1 })}</span>
      <div><p class="label">${pad(d.number)} // Division</p><h3>${d.name}</h3><p class="opanel__role">${d.specialization ? L(d.specialization) : t('p8.divs.unannounced')}</p></div>
    </div>
    ${d.sealed ? html`<div class="opanel__sealed">${hatch({ h: '10px', cls: 'opanel__hatch' })}<span class="seal seal--frozen">${flake} ${t('christmas.frozen')}</span><span>${t('p8.divs.sealedBody')}</span></div>` : html`
    <dl class="opanel__stats"><div><dt>${t('p8.divs.stats.teams')}</dt><dd>${pad(s.teams)}</dd></div><div><dt>${t('p8.divs.stats.people')}</dt><dd>${pad(s.personnel + ts.reduce((n, team) => n + (roster.get(team.number)?.length || 0), 0))}</dd></div><div><dt>${t('p8.divs.commander')}</dt><dd>${d.commanderId ? redacted(80, t('p8.org.withheld')) : '—'}</dd></div></dl>
    <div class="obus">
      <p class="label obus__label">${t('p8.divs.stats.teams')} <span aria-hidden="true">// ${pad(ts.length)}</span></p>
      <ul class="obus__teams">${ts.map((x) => html`<li><button type="button" class="oteam ${tm?.number === x.number ? 'is-on' : ''} ${isTeamSealed(x) ? 'is-sealed' : ''}" data-pick-team="${x.number}" data-of="${d.id}" aria-pressed="${String(tm?.number === x.number)}">
        <span class="oteam__num" aria-hidden="true"><span>${pad(x.number)}</span></span>
        <span class="oteam__txt"><strong>${teamLabel(x)}</strong><span>${isTeamSealed(x) ? html`${icons.lock} ${t('home2.org.sealed')}` : html`${teamSize(x) + (roster.get(x.number)?.length || 0)} · ${t('p8.divs.stats.people')}`}</span></span>
      </button></li>`)}</ul>
    </div>
    <div class="opanel__team" data-teambox>${teamBox(tm, roster)}</div>
    <a class="link" href="#/divisions/${d.id}">${t('p8.org.open')} ${icons.arrow}</a>`}
  </div>`;
}

function where() {
  const app = getApplication();
  if (profileAccess().locked) return html`<p>${t('p8.org.you.none')}</p>${ctaButton('btn btn--sm')}`;
  const d = getDivision(app?.assignment?.divisionId), tm = getTeamByNumber(app?.assignment?.teamNumber);
  if (!d && !tm) return html`<p>${t('p8.org.you.unassigned')}</p>`;
  return html`<p>${t('p8.org.you.placed', { where: [d?.name, tm ? teamLabel(tm) : ''].filter(Boolean).join(' · ') })}</p><a class="btn btn--sm" href="#/profile">${t('cta.record')} ${icons.arrow}</a>`;
}

export default async function organizationPage(root, { setTitle }) {
  setTitle(t('nav.organization'));
  const add = disposer();
  const roster = await loadRoster().catch(() => new Map());
  let sel = divisions.find((d) => !d.sealed)?.id ?? divisions[0]?.id;
  let team = null;

  render(root, shell({
    num: '03', eyebrow: t('p8.head.org'), title: t('p8.org.title'), lead: t('p8.org.lead'), cls: 'cx--org',
    sections: [{ id: 'map', label: t('p9.org.map') }, { id: 'roles', label: t('p9.org.roles') }, { id: 'dir', label: t('p9.org.dir') }],
    body: html`
      ${sec('map', 1, t('p9.org.map'), html`<div class="otree">${tree()}<div class="otree__stage" data-panel aria-live="polite"></div></div>
        ${ORG_IS_SAMPLE ? html`<p class="sample-note">${t(roster.size ? 'roster.sampleStructure' : 'p8.org.sample')}</p>` : ''}`)}
      ${sec('roles', 2, t('p8.org.ranksTitle'), html`<div class="roles">
        <ol class="ladder">${tList('p8.org.ranks').map((r, i) => html`<li style="--lv:${i}"><span class="ladder__n">${String(i + 1).padStart(2, '0')}</span><div><strong>${r.t}</strong><span>${r.b}</span></div></li>`)}</ol>
        <aside class="you frame"><p class="label">${t('p8.org.youTitle')}</p>${where()}</aside>
      </div>`)}
      ${sec('dir', 3, t('p8.org.dirTitle'), html`
        <div class="chips" role="group" aria-label="${t('p8.org.dirDivision')}"><button type="button" class="chip" aria-pressed="true" data-filter="">${t('p9.org.all')}</button>${divisions.map((d) => html`<button type="button" class="chip" aria-pressed="false" data-filter="${d.id}" style="--div:${d.accent}"><i aria-hidden="true"></i>${d.name}</button>`)}</div>
        <div class="dir" role="table" aria-label="${t('p8.org.dirTitle')}">
          <div class="dir__row dir__row--head" role="row"><span role="columnheader">${t('p8.org.dirTeam')}</span><span role="columnheader">${t('p8.org.dirDivision')}</span><span role="columnheader">${t('p8.org.dirCaptain')}</span><span role="columnheader">${t('p8.org.dirSize')}</span></div>
          ${teams.map((tm) => { const d = getDivision(tm.divisionId); const sealed = isTeamSealed(tm); return html`
            <a class="dir__row ${sealed ? 'is-sealed' : ''}" role="row" href="#/divisions/${d?.id}" style="--div:${d?.accent}" data-of="${d?.id}">
              <span role="cell" class="dir__team">${teamLabel(tm)}</span><span role="cell" class="dir__div"><i aria-hidden="true"></i>${d?.name}</span>
              <span role="cell">${sealed ? html`<span class="seal">${icons.lock} ${t('p8.org.sealed')}</span>` : (roster.get(tm.number) || []).find((m) => m.role === 'captain')?.name || '—'}</span>
              <span role="cell" class="mono">${sealed ? '—' : teamSize(tm) + (roster.get(tm.number)?.length || 0)}</span></a>`; })}
        </div>`)}`,
  }));
  add(mountShell(root));

  const side = root.querySelector('[data-panel]');
  const enter = (el, from) => { if (!still()) el?.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }); };

  const draw = (first = false) => {
    const d = getDivision(sel);
    root.querySelectorAll('[data-pick-div]').forEach((b) => { const on = b.dataset.pickDiv === sel; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    render(side, panel(d, team, roster));
    if (!first) { enter(side.firstElementChild, 'translateX(18px)'); side.querySelectorAll('.oteam').forEach((x, i) => x.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 120 + i * 50, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' })); }
  };
  draw(true);

  add(delegate(root, 'click', '[data-pick-div]', (e, b) => { if (sel !== b.dataset.pickDiv) { sel = b.dataset.pickDiv; team = null; draw(); } }));
  add(delegate(root, 'click', '[data-pick-team]', (e, b) => {
    const tm = getTeamByNumber(b.dataset.pickTeam);
    team = team?.number === tm.number ? null : tm;
    side.querySelectorAll('.oteam').forEach((x) => { const on = Number(x.dataset.pickTeam) === team?.number; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
    const box = side.querySelector('[data-teambox]');
    render(box, teamBox(team, roster));
    enter(box, 'translateY(10px)');
  }));

  add(delegate(root, 'click', '[data-filter]', (e, b) => {
    const f = b.dataset.filter;
    root.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    root.querySelectorAll('.dir__row[data-of]').forEach((r, i) => {
      const show = !f || r.dataset.of === f;
      r.hidden = !show;
      if (show) r.animate([{ opacity: 0, transform: 'translateX(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: i * 25, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' });
    });
  }));
  return () => add.run();
}
