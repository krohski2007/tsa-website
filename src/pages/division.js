/** DIVISION (v9): overview, the roster board of every Team, and the other Divisions. */
import { html, render, disposer, delegate } from '../utils/dom.js';
import { t, L } from '../i18n/index.js';
import { icons, insignia } from '../components/icons.js';
import { shell, sec, mountShell, redacted, bigMark } from '../components/page.js';
import { divisions, getDivision, getTeamByNumber, teamsOf, teamSize, divisionStats, isTeamSealed, teamLabel, ORG_IS_SAMPLE, PRESET_ROLES } from '../data/organization.js';
import { canReviewApplications } from '../state/admin-access.js';
import { loadRoster, rosterCandidates, publishRosterMember, createLoreMember, setMemberRole, removeMember, roleName, knownRoles } from '../services/roster.js';
import { rolePicker, readRolePicker, bindRolePicker } from '../components/role-picker.js';
import { openModal, toast } from '../components/modal.js';
import { initials } from '../utils/format.js';
import { limits } from '../data/content.js';
import { brackets, orbit } from '../gfx/index.js';
import { readAvatar } from './recruitment/uploads.js';

const searchKey = (value) => value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replaceAll('đ', 'd');

/** One member card: role tag, face, name; admins get an edit button. */
function memberSlot(member, canAssign) {
  const preset = PRESET_ROLES.includes(member.role);
  return html`<li class="rslot rslot--published is-${preset ? member.role : 'custom'}">
    <span class="rslot__role">${roleName(member.role)}</span>
    <span class="rslot__face" aria-hidden="true">${member.avatar ? html`<img src="${member.avatar}" alt="" />` : initials(member.name)}</span>
    <strong class="rslot__name" title="${member.name}">${member.kind === 'agent' ? html`<a class="rslot__open" href="#/profile/${encodeURIComponent(member.id)}" aria-label="${t('roster.openProfile', { name: member.name })}">${member.name}</a>` : member.name}${member.callsign ? html` <small>${member.callsign}</small>` : ''}</strong>
    ${canAssign ? html`<button class="rslot__edit" type="button" data-member-edit="${member.id}" aria-label="${t('roster.editMember', { name: member.name })}" title="${t('roster.editMember', { name: member.name })}">${icons.edit}</button>` : ''}
  </li>`;
}
const openSlot = (role) => html`<li class="rslot is-empty is-${role}"><span class="rslot__role">${roleName(role)}</span><span class="rslot__face" aria-hidden="true"></span><span class="slot__none">${t('roster.vacant')}</span></li>`;

function teamRecord(team, division, members, canAssign) {
  const title = teamLabel(team);
  const sealed = isTeamSealed(team);
  const command = members.filter((m) => m.role === 'captain' || m.role === 'vice');
  const rest = members.filter((m) => !command.includes(m));
  return html`<article class="rboard" aria-labelledby="roster-team-title">
    <header class="rboard__head">
      <span class="rboard__gfx" aria-hidden="true">
        ${orbit({ rings: [[270, 112, -24], [190, 250, 27], [220, 220]] })}
        ${insignia({ glyph: team.insignia || division.glyph, title: '', cls: 'rboard__sigil', strokeWidth: 1 })}
        ${brackets({ size: 12 })}
      </span>
      <div><h3 id="roster-team-title">${title}</h3>${team.name ? html`<p>${L(team.name)}</p>` : ''}</div>
      ${sealed ? html`<span class="seal">${icons.lock} ${t('p8.org.sealed')}</span>` : html`<span class="label">${teamSize(team) + members.length} / ${t('p8.divs.stats.people')}</span>
      ${canAssign ? html`<button class="icon-btn rboard__add" type="button" data-roster-add="${team.number}" aria-label="${t('roster.addTo', { team: title })}" title="${t('roster.addTo', { team: title })}">+</button>` : ''}`}
    </header>
    ${sealed ? html`<p class="rboard__empty">${t('p8.divs.sealedBody')}</p>` : html`
      <ul class="rboard__slots rboard__command" aria-label="${t('roster.command')}">
        ${command.filter((m) => m.role === 'captain').map((m) => memberSlot(m, canAssign))}${command.some((m) => m.role === 'captain') ? '' : openSlot('captain')}
        ${command.filter((m) => m.role === 'vice').map((m) => memberSlot(m, canAssign))}${command.some((m) => m.role === 'vice') ? '' : openSlot('vice')}
      </ul>
      <div class="rboard__members"><h4 class="label">${t('roster.agents')}</h4>
        ${rest.length ? html`<ul class="rboard__slots">${rest.map((m) => memberSlot(m, canAssign))}</ul>`
          : html`<p class="rboard__empty">${t(canAssign ? 'roster.noAgentsAdmin' : 'roster.noAgents')}</p>`}
      </div>`}
  </article>`;
}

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
  let roster = await loadRoster().catch(() => new Map());
  const canAssign = canReviewApplications();
  const people = () => s.personnel + ts.reduce((n, team) => n + (roster.get(team.number)?.length || 0), 0);
  render(root, shell({
    num: String(d.number).padStart(2, '0'), eyebrow: t('p8.head.divisions'), title: d.name, lead: d.specialization ? L(d.specialization) : t('p8.divs.unannounced'),
    cls: 'cx--div', style: `--div:${d.accent}`, mark: bigMark(d.glyph),
    headExtra: html`<div class="cxh__row">${back}</div>`,
    sections: [{ id: 'overview', label: t('p9.div.overview') }, { id: 'teams', label: t('p9.div.teams') }, { id: 'others', label: t('p9.div.others') }],
    body: html`
      ${sec('overview', 1, t('p9.div.overview'), html`<div class="dov">
        <dl class="dov__stats">
          <div class="frame"><dt>${t('p8.divs.stats.teams')}</dt><dd>${s.teams}</dd></div>
          <div class="frame"><dt>${t('p8.divs.stats.people')}</dt><dd data-division-people>${people()}</dd></div>
          <div class="frame"><dt>${t('p8.divs.stats.realm')}</dt><dd class="is-text">${d.dimension ? L(d.dimension) : t('p8.divs.unannounced')}</dd></div>
          <div class="frame"><dt>${t('p8.divs.commander')}</dt><dd class="is-text">${d.commanderId ? redacted(80, t('p8.org.withheld')) : '—'}</dd></div>
        </dl>
        <div class="dov__mission"><p class="label">${t('p8.divs.mission')}</p><p>${d.mission ? L(d.mission) : t('p8.divs.missionEmpty')}</p></div>
      </div>`)}
      ${sec('teams', 2, t('p8.divs.teamsTitle'), html`<div class="roster">
        <div class="roster__index"><label class="roster__search"><span class="sr-only">${t('roster.search')}</span><input class="input" type="search" data-team-search placeholder="${t('roster.search')}" /></label>
          <ul class="roster__list" aria-label="${t('p8.divs.teamsTitle')}">${ts.map((team) => html`<li><button class="roster__team" type="button" data-team-select="${team.number}" aria-controls="division-team-record" aria-pressed="false"><strong>${teamLabel(team)}</strong>${team.name ? html`<span>${L(team.name)}</span>` : ''}<span class="roster__team-count label">${isTeamSealed(team) ? html`<span class="sr-only">${t('p8.org.sealed')}</span>${icons.lock}` : teamSize(team) + (roster.get(team.number)?.length || 0)}</span></button></li>`)}</ul>
        </div><div class="roster__record" id="division-team-record"></div>
      </div>${ORG_IS_SAMPLE ? html`<p class="sample-note" data-roster-note>${t(roster.size ? 'roster.sampleStructure' : 'p8.org.sample')}</p>` : ''}`)}
      ${sec('others', 3, t('p9.div.others'), othersList)}`,
  }));
  const detail = root.querySelector('#division-team-record');
  const items = [...root.querySelectorAll('[data-team-select]')];
  let selected;
  const showTeam = (team) => {
    selected = team;
    items.forEach((item) => item.setAttribute('aria-pressed', String(Number(item.dataset.teamSelect) === team?.number)));
    render(detail, team ? teamRecord(team, d, roster.get(team.number) || [], canAssign) : html`<p class="rboard__empty">${t('roster.noTeams')}</p>`);
  };
  showTeam(ts.find((team) => !isTeamSealed(team)) || ts[0]);
  add(delegate(root, 'click', '[data-team-select]', (_, button) => showTeam(getTeamByNumber(button.dataset.teamSelect))));
  add(delegate(root, 'input', '[data-team-search]', (_, input) => {
    const query = searchKey(input.value.trim());
    const match = ts.filter((team, i) => {
      const label = `${teamLabel(team)} Team ${team.number} ${team.name ? L(team.name) : ''}`;
      const visible = searchKey(label).includes(query);
      items[i].parentElement.hidden = !visible;
      return visible;
    });
    if (!match.includes(selected)) showTeam(match[0]);
  }));
  add(mountShell(root));
  if (canAssign) {
    let modal;
    add(() => modal?.close());
    const refresh = async () => {
      roster = await loadRoster();
      if (!root.isConnected) return;
      for (const item of items) {
        const entry = getTeamByNumber(item.dataset.teamSelect);
        if (!isTeamSealed(entry)) item.querySelector('.roster__team-count').textContent = teamSize(entry) + (roster.get(entry.number)?.length || 0);
      }
      root.querySelector('[data-division-people]').textContent = people();
      const note = root.querySelector('[data-roster-note]');
      if (note) note.textContent = t(roster.size ? 'roster.sampleStructure' : 'p8.org.sample');
      showTeam(selected);
    };
    add(delegate(root, 'click', '[data-member-edit]', (_, button) => {
      const member = [...roster.values()].flat().find((m) => m.id === button.dataset.memberEdit);
      if (!member) return;
      const team = getTeamByNumber(member.teamNumber);
      const title = t('roster.editMember', { name: member.name });
      const dialog = openModal({ label: title, body: html`<h2 class="modal__title">${title}</h2>
        <p class="rolepick__who">${teamLabel(team)} · ${member.kind === 'lore' ? t('roster.loreRole') : t('roster.candidate')}</p>
        <form class="admin__form">${rolePicker(member.role, knownRoles(roster))}
          <p data-roster-error role="alert"></p>
          <div class="rolepick__actions"><button class="btn" type="submit">${t('roster.saveRole')}</button>
          <button class="btn btn--ghost rolepick__remove" type="button" data-member-remove>${t('roster.remove')}</button></div>
        </form>`, onClose: () => { modal = null; } });
      modal = dialog;
      const form = dialog.content.querySelector('form');
      bindRolePicker(form);
      const message = form.querySelector('[data-roster-error]');
      const run = async (job, done) => {
        form.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        message.textContent = '';
        try {
          await job();
          dialog.close();
          toast(done);
          await refresh();
        } catch (error) {
          if (message.isConnected) message.textContent = error.message;
          else if (root.isConnected) toast(error.message);
        } finally { form.querySelectorAll('button').forEach((b) => { b.disabled = false; }); }
      };
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const role = readRolePicker(form);
        run(() => setMemberRole(member.id, role), t('roster.roleSaved', { name: member.name, role: roleName(role) }));
      });
      const remove = form.querySelector('[data-member-remove]');
      remove.addEventListener('click', () => {
        // Two presses: the first arms the button, the second removes.
        if (remove.dataset.armed !== 'true') {
          remove.dataset.armed = 'true';
          remove.textContent = t('roster.removeConfirm', { team: teamLabel(team) });
          return;
        }
        run(() => removeMember(member.id), t('roster.removed', { name: member.name, team: teamLabel(team) }));
      });
    }));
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
          ${rolePicker('agent', knownRoles(roster))}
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
          await refresh();
          if (selected === team) detail.querySelector('[data-roster-add]')?.focus({ preventScroll: true });
        } catch (error) {
          if (message.isConnected) message.textContent = error.message;
          else if (root.isConnected) toast(error.message);
        }
        finally { submit.disabled = false; }
      };
      delegate(dialog.content, 'click', '[data-roster-mode]', (_, tab) => {
        const showLore = tab.dataset.rosterMode === 'lore';
        lore.hidden = !showLore;
        picker.hidden = showLore;
        dialog.content.querySelectorAll('[data-roster-mode]').forEach((item) => item.setAttribute('aria-pressed', String(item === tab)));
      });
      bindRolePicker(lore.querySelector('form'));
      lore.querySelector('form').addEventListener('submit', (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const name = form.elements.name.value.trim();
        const file = form.elements.image.files[0];
        finish(form, async () => {
          if (!name || !file) throw new Error(t('roster.invalidLore'));
          const result = await readAvatar(file);
          if (!result.ok) throw new Error(t(result.error, result.vars));
          if (form.isConnected) await createLoreMember(team.number, name, result.dataUrl, readRolePicker(form));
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
          ${rolePicker('agent', knownRoles(roster))}
          <p>${t('roster.publishedHint')}</p><p data-roster-error role="alert"></p><button class="btn" type="submit">${t('roster.add')}</button></form>`);
        const form = picker.querySelector('form');
        bindRolePicker(form);
        if (!picker.hidden) form.elements.candidate.focus();
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          finish(form, () => publishRosterMember(form.elements.candidate.value, team.number, readRolePicker(form)));
        });
      } catch (error) { picker.textContent = error.message; }
    }));
  }
  return () => add.run();
}
