/** DIVISION (v9): overview, the roster board of every Team, and the other Divisions. */
import { html, render, disposer, delegate } from '../utils/dom.js';
import { t, L } from '../i18n/index.js';
import { icons, insignia } from '../components/icons.js';
import { shell, sec, mountShell, redacted, bigMark } from '../components/page.js';
import { divisions, getDivision, getTeamByNumber, teamsOf, divisionStats, isTeamSealed, teamLabel, ORG_IS_SAMPLE } from '../data/organization.js';
import { canReviewApplications } from '../state/admin-access.js';
import { loadRoster, rosterCandidates, publishRosterMember, createLoreMember } from '../services/roster.js';
import { openModal, toast } from '../components/modal.js';
import { initials } from '../utils/format.js';
import { limits } from '../data/content.js';
import { readAvatar } from './recruitment/uploads.js';

export default async function divisionPage(root, { params, setTitle }) {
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
  const roster = await loadRoster().catch(() => new Map());
  const canAssign = canReviewApplications();
  render(root, shell({
    num: String(d.number).padStart(2, '0'), eyebrow: t('p8.head.divisions'), title: d.name, lead: d.specialization ? L(d.specialization) : t('p8.divs.unannounced'),
    cls: 'cx--div', style: `--div:${d.accent}`, mark: bigMark(d.glyph),
    headExtra: html`<div class="cxh__row">${back}</div>`,
    sections: [{ id: 'overview', label: t('p9.div.overview') }, { id: 'teams', label: t('p9.div.teams') }, { id: 'others', label: t('p9.div.others') }],
    body: html`
      ${sec('overview', 1, t('p9.div.overview'), html`<div class="dov">
        <dl class="dov__stats">
          <div class="frame"><dt>${t('p8.divs.stats.teams')}</dt><dd>${s.teams}</dd></div>
          <div class="frame"><dt>${t('p8.divs.stats.people')}</dt><dd>${s.personnel + ts.reduce((n, team) => n + (roster.get(team.number)?.length || 0), 0)}</dd></div>
          <div class="frame"><dt>${t('p8.divs.stats.realm')}</dt><dd class="is-text">${d.dimension ? L(d.dimension) : t('p8.divs.unannounced')}</dd></div>
          <div class="frame"><dt>${t('p8.divs.commander')}</dt><dd class="is-text">${d.commanderId ? redacted(80, t('p8.org.withheld')) : '—'}</dd></div>
        </dl>
        <div class="dov__mission"><p class="label">${t('p8.divs.mission')}</p><p>${d.mission ? L(d.mission) : t('p8.divs.missionEmpty')}</p></div>
      </div>`)}
      ${sec('teams', 2, t('p8.divs.teamsTitle'), html`<ul class="roster">${ts.map((tm) => {
        const sealed = isTeamSealed(tm);
        const agents = roster.get(tm.number) || [];
        const slot = (role, filled, w) => html`<li class="rslot ${filled ? '' : 'is-empty'}"><span class="rslot__role">${role}</span><span class="rslot__face" aria-hidden="true"></span>${filled ? redacted(w, t('p8.org.withheld')) : html`<span class="slot__none">—</span>`}</li>`;
        return html`<li class="rboard frame ${sealed ? 'is-sealed' : ''}">
          <div class="rboard__head"><strong>${teamLabel(tm)}</strong>${sealed ? html`<span class="seal">${icons.lock} ${t('p8.org.sealed')}</span>` : html`<span class="label">${(tm.memberIds || []).length + (tm.captainId ? 1 : 0) + (tm.viceCaptainId ? 1 : 0) + agents.length} / ${t('p8.divs.stats.people')}</span>${canAssign ? html`<button class="icon-btn rboard__add" type="button" data-roster-add="${tm.number}" aria-label="${t('roster.addTo', { team: teamLabel(tm) })}" title="${t('roster.addTo', { team: teamLabel(tm) })}">+</button>` : ''}`}</div>
          ${sealed ? html`<div class="rboard__sealed" aria-hidden="true">${[0, 1, 2, 3].map(() => html`<span></span>`)}</div>` : html`<ul class="rboard__slots">
            ${slot(t('p9.div.captain'), !!tm.captainId, 72)}${slot(t('p9.div.vice'), !!tm.viceCaptainId, 60)}
            ${(tm.memberIds || []).map((_, k) => slot(t('p9.div.agent'), true, 42 + ((k * 19) % 40)))}
            ${agents.map((agent) => html`<li class="rslot rslot--published"><span class="rslot__role">${t(agent.kind === 'lore' ? 'roster.loreRole' : 'p9.div.agent')}</span><span class="rslot__face" aria-hidden="true">${agent.avatar ? html`<img src="${agent.avatar}" alt="" />` : initials(agent.name)}</span><span><strong>${agent.name}</strong>${agent.callsign ? html`<small>${agent.callsign}</small>` : ''}</span></li>`)}</ul>`}
        </li>`;
      })}</ul>${ORG_IS_SAMPLE ? html`<p class="sample-note">${t(roster.size ? 'roster.sampleStructure' : 'p8.org.sample')}</p>` : ''}`)}
      ${sec('others', 3, t('p9.div.others'), othersList)}`,
  }));
  add(mountShell(root));
  if (canAssign) {
    let modal;
    add(() => modal?.close());
    add(delegate(root, 'click', '[data-roster-add]', async (_, button) => {
      const team = getTeamByNumber(button.dataset.rosterAdd);
      const title = t('roster.addTo', { team: teamLabel(team) });
      const dialog = openModal({ label: title, body: html`<h2 class="modal__title">${title}</h2>
        <div class="chips roster__modes" role="group" aria-label="${t('roster.memberType')}">
          <button type="button" class="chip" data-roster-mode="applicant" aria-pressed="true">${t('roster.candidate')}</button>
          <button type="button" class="chip" data-roster-mode="lore" aria-pressed="false">${t('roster.createLore')}</button>
        </div>
        <div data-roster-picker>${t('roster.loading')}</div>
        <div data-roster-lore hidden><form class="admin__form">
          <label class="field">${t('roster.loreName')}<input class="input" name="name" maxlength="${limits.name}" required /></label>
          <label class="field">${t('roster.loreImage')}<input type="file" name="image" accept="image/png,image/jpeg,image/webp" required /></label>
          <p data-roster-error role="alert"></p><button class="btn" type="submit">${t('roster.createLore')}</button>
        </form></div>`, onClose: () => { modal = null; } });
      modal = dialog;
      const picker = dialog.content.querySelector('[data-roster-picker]');
      const lore = dialog.content.querySelector('[data-roster-lore]');
      const finish = async (form, save) => {
        const submit = form.querySelector('[type="submit"]');
        const message = form.querySelector('[data-roster-error]');
        submit.disabled = true;
        message.textContent = '';
        try {
          await save();
          if (!form.isConnected) return;
          dialog.close();
          toast(t('roster.added', { team: teamLabel(team) }));
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        } catch (error) { message.textContent = error.message; }
        finally { submit.disabled = false; }
      };
      delegate(dialog.content, 'click', '[data-roster-mode]', (_, tab) => {
        const showLore = tab.dataset.rosterMode === 'lore';
        lore.hidden = !showLore;
        picker.hidden = showLore;
        dialog.content.querySelectorAll('[data-roster-mode]').forEach((item) => item.setAttribute('aria-pressed', String(item === tab)));
      });
      lore.querySelector('form').addEventListener('submit', (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const name = form.elements.name.value.trim();
        const file = form.elements.image.files[0];
        finish(form, async () => {
          if (!name || !file) throw new Error(t('roster.invalidLore'));
          const result = await readAvatar(file);
          if (!result.ok) throw new Error(t(result.error, result.vars));
          if (form.isConnected) await createLoreMember(team.number, name, result.dataUrl);
        });
      });
      try {
        const candidates = await rosterCandidates(team.number);
        if (!picker.isConnected) return;
        if (!candidates.length) { picker.textContent = t('roster.empty'); return; }
        render(picker, html`<form class="admin__form"><label class="field">${t('roster.candidate')}<select name="candidate" required>
          <option value="">${t('roster.choose')}</option>${candidates.map((entry) => {
            const previous = getTeamByNumber(entry.assignment?.teamNumber);
            return html`<option value="${entry.owner}">${entry.name} · ${entry.id}${previous && previous.number !== team.number ? ` · ${teamLabel(previous)}` : ''}</option>`;
          })}</select></label>
          <p>${t('roster.publishedHint')}</p><p data-roster-error role="alert"></p><button class="btn" type="submit">${t('roster.add')}</button></form>`);
        const form = picker.querySelector('form');
        if (!picker.hidden) form.elements.candidate.focus();
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          finish(form, () => publishRosterMember(form.elements.candidate.value, team.number));
        });
      } catch (error) { picker.textContent = error.message; }
    }));
  }
  return () => add.run();
}
