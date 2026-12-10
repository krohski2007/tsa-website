/**
 * 03 ORGANIZATION (v9) — the core page. A radial map: headquarters in the middle, Divisions on
 * the inner ring, their Teams on the outer ring. Picking a Division turns the map so it faces the
 * detail panel; picking a Team opens its positions. Then the roles ladder and a filterable directory.
 */
import { html, render, delegate, disposer } from '../utils/dom.js';
import { t, L, tList } from '../i18n/index.js';
import { icons, insignia } from '../components/icons.js';
import { shell, sec, mountShell, redacted } from '../components/page.js';
import { divisions, teams, teamsOf, divisionStats, teamSize, isTeamSealed, getDivision, getTeamByNumber, teamLabel, ORG_IS_SAMPLE } from '../data/organization.js';
import { getApplication } from '../state/application.js';
import { profileAccess } from '../state/cta.js';
import { ctaButton } from '../components/navigation.js';

const R_DIV = 260, R_TEAM = 420, SPREAD = 17;
const pt = (a, r) => [500 + r * Math.sin((a * Math.PI) / 180), 500 - r * Math.cos((a * Math.PI) / 180)];
const pct = ([x, y]) => `left:${x / 10}%;top:${y / 10}%`;

function layout() {
  const n = divisions.length;
  return divisions.map((d, i) => {
    const a = (i * 360) / n;
    const ts = teamsOf(d.id);
    return { d, a, p: pt(a, R_DIV), teams: ts.map((tm, j) => { const ta = a + (j - (ts.length - 1) / 2) * SPREAD; return { tm, a: ta, p: pt(ta, R_TEAM) }; }) };
  });
}

function map(L8) {
  return html`<div class="omap__map" data-map>
    <div class="omap__spin" data-spin style="--rot:0deg">
      <svg class="omap__svg" viewBox="0 0 1000 1000" aria-hidden="true">
        <circle class="omap__ring" cx="500" cy="500" r="${R_DIV}"/><circle class="omap__ring omap__ring--out" cx="500" cy="500" r="${R_TEAM}"/>
        <circle class="omap__ring omap__ring--faint" cx="500" cy="500" r="${R_TEAM + 50}"/><circle class="omap__ring omap__ring--faint" cx="500" cy="500" r="130"/>
        ${L8.map((g) => html`<g class="omap__branch" data-branch="${g.d.id}" style="--div:${g.d.accent}">
          <path class="omap__link" d="M500 500L${g.p[0].toFixed(1)} ${g.p[1].toFixed(1)}"/>
          ${g.teams.map((x) => html`<path class="omap__link omap__link--t" d="M${g.p[0].toFixed(1)} ${g.p[1].toFixed(1)}L${x.p[0].toFixed(1)} ${x.p[1].toFixed(1)}"/>`)}
        </g>`)}
      </svg>
      <span class="onode onode--hq" style="left:50%;top:50%"><span class="onode__up">${insignia({ title: '' })}<span class="label">${t('p9.org.hq')}</span></span></span>
      ${L8.map((g) => html`
        <button class="onode onode--div ${g.d.sealed ? 'is-sealed' : ''}" type="button" style="${pct(g.p)};--div:${g.d.accent}" data-pick-div="${g.d.id}" aria-pressed="false">
          <span class="onode__up"><span class="onode__mark">${insignia({ glyph: g.d.glyph, title: '', strokeWidth: 1.2 })}</span><span class="onode__name">${g.d.name}</span></span>
        </button>
        ${g.teams.map((x) => html`<button class="onode onode--team ${isTeamSealed(x.tm) ? 'is-sealed' : ''}" type="button" style="${pct(x.p)};--div:${g.d.accent}" data-pick-team="${x.tm.number}" data-of="${g.d.id}" aria-label="${teamLabel(x.tm)}" aria-pressed="false">
          <span class="onode__up"><i aria-hidden="true"></i><span class="onode__tn">${String(x.tm.number).padStart(2, '0')}</span></span></button>`)}`)}
    </div>
  </div>`;
}

function slots(tm) {
  if (isTeamSealed(tm)) return html`<p class="seal">${icons.lock} ${t('p8.org.sealed')}</p>`;
  const cell = (role, filled, w) => html`<li class="slot ${filled ? '' : 'is-empty'}"><span class="slot__role">${role}</span>${filled ? redacted(w, t('p8.org.withheld')) : html`<span class="slot__none">—</span>`}</li>`;
  return html`<ul class="slots" aria-label="${t('p9.org.slots')}">
    ${cell(t('p8.org.captain'), !!tm.captainId, 70)}${cell(t('p8.org.vice'), !!tm.viceCaptainId, 56)}
    ${(tm.memberIds || []).map((_, k) => cell(t('p9.div.agent'), true, 38 + ((k * 23) % 44)))}
  </ul>`;
}

function panel(d, tm) {
  const s = divisionStats(d.id);
  const ts = teamsOf(d.id);
  return html`<div class="opanel" style="--div:${d.accent}">
    <div class="opanel__head">
      <span class="opanel__mark" aria-hidden="true">${insignia({ glyph: d.glyph, title: '', strokeWidth: 1 })}</span>
      <div><p class="label">${String(d.number).padStart(2, '0')} · Division</p><h3>${d.name}</h3><p class="opanel__role">${d.specialization ? L(d.specialization) : t('p8.divs.unannounced')}</p></div>
    </div>
    ${d.sealed ? html`<p class="opanel__sealed"><span class="seal">${icons.lock} ${t('p8.org.sealed')}</span><span>${t('p8.divs.sealedBody')}</span></p>` : html`
    <dl class="opanel__stats"><div><dt>${t('p8.divs.stats.teams')}</dt><dd>${s.teams}</dd></div><div><dt>${t('p8.divs.stats.people')}</dt><dd>${s.personnel}</dd></div><div><dt>${t('p8.divs.commander')}</dt><dd>${d.commanderId ? redacted(80, t('p8.org.withheld')) : '—'}</dd></div></dl>
    <ul class="opanel__teams">${ts.map((x) => html`<li><button type="button" class="${tm?.number === x.number ? 'is-on' : ''}" data-pick-team="${x.number}" data-of="${d.id}"><span>${teamLabel(x)}</span>${isTeamSealed(x) ? html`<span class="opanel__lock">${icons.lock}</span>` : html`<span class="mono">${teamSize(x)}</span>`}</button></li>`)}</ul>
    <div class="opanel__team" data-teambox>${tm ? html`<div class="opanel__tt"><p class="label">${t('p9.org.team')}</p><strong>${teamLabel(tm)}</strong></div>${slots(tm)}` : html`<p class="opanel__hint">${t('p9.org.mapHint')}</p>`}</div>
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

export default function organizationPage(root, { setTitle }) {
  setTitle(t('nav.organization'));
  const add = disposer();
  const L8 = layout();
  let sel = divisions.find((d) => !d.sealed)?.id ?? divisions[0]?.id;
  let team = null, rot = 0;

  render(root, shell({
    num: '03', eyebrow: t('p8.head.org'), title: t('p8.org.title'), lead: t('p8.org.lead'), cls: 'cx--org',
    sections: [{ id: 'map', label: t('p9.org.map') }, { id: 'roles', label: t('p9.org.roles') }, { id: 'dir', label: t('p9.org.dir') }],
    body: html`
      ${sec('map', 1, t('p9.org.map'), html`<div class="omap">${map(L8)}<div class="omap__side frame" data-panel aria-live="polite"></div></div>
        ${ORG_IS_SAMPLE ? html`<p class="sample-note">${t('p8.org.sample')}</p>` : ''}`)}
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
              <span role="cell">${sealed ? html`<span class="seal">${icons.lock} ${t('p8.org.sealed')}</span>` : tm.captainId ? redacted(60, t('p8.org.withheld')) : '—'}</span>
              <span role="cell" class="mono">${sealed ? '—' : teamSize(tm)}</span></a>`; })}
        </div>`)}`,
  }));
  add(mountShell(root));

  const mapEl = root.querySelector('[data-map]');
  const spin = root.querySelector('[data-spin]');
  const side = root.querySelector('[data-panel]');
  const wide = matchMedia('(min-width: 1101px)');

  const draw = (first = false) => {
    const g = L8.find((x) => x.d.id === sel);
    // turn the map so the picked Division faces the panel (right on desktop, bottom on mobile)
    const target = (wide.matches ? 90 : 180) - g.a;
    let delta = ((target - rot) % 360 + 540) % 360 - 180;
    rot += delta;
    spin.style.setProperty('--rot', `${rot}deg`);
    mapEl.dataset.sel = sel;
    root.querySelectorAll('[data-branch]').forEach((b) => b.classList.toggle('is-on', b.dataset.branch === sel));
    root.querySelectorAll('[data-pick-div]').forEach((b) => { const on = b.dataset.pickDiv === sel; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    root.querySelectorAll('.onode--team').forEach((b) => {
      b.classList.toggle('is-rel', b.dataset.of === sel);
      const on = b.dataset.of === sel && Number(b.dataset.pickTeam) === team?.number;
      b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on));
    });
    render(side, panel(g.d, team));
    if (!first) side.firstElementChild.animate([{ opacity: 0, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  };
  draw(true);

  add(delegate(root, 'click', '[data-pick-div]', (e, b) => { if (sel !== b.dataset.pickDiv) { sel = b.dataset.pickDiv; team = null; draw(); } }));
  add(delegate(root, 'click', '[data-pick-team]', (e, b) => {
    const tm = getTeamByNumber(b.dataset.pickTeam);
    const same = sel === b.dataset.of && team?.number === tm.number;
    sel = b.dataset.of; team = same ? null : tm;
    if (b.closest('[data-panel]')) {
      // inside the panel: only swap the Team box, keep the panel steady
      root.querySelectorAll('.opanel__teams button').forEach((x) => x.classList.toggle('is-on', !same && x === b));
      root.querySelectorAll('.onode--team').forEach((x) => { const on = x.dataset.of === sel && Number(x.dataset.pickTeam) === team?.number; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
      const box = root.querySelector('[data-teambox]');
      render(box, team ? html`<div class="opanel__tt"><p class="label">${t('p9.org.team')}</p><strong>${teamLabel(team)}</strong></div>${slots(team)}` : html`<p class="opanel__hint">${t('p9.org.mapHint')}</p>`);
      box.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    } else draw();
  }));
  const onWide = () => draw(true); wide.addEventListener('change', onWide); add(() => wide.removeEventListener('change', onWide));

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
