/** Role picker for a team member: three preset chips, titles already in use, and a field to write a new one. */
import { html } from '../utils/dom.js';
import { t } from '../i18n/index.js';
import { PRESET_ROLES, ROLE_MAX } from '../data/organization.js';
import { roleName, cleanRole } from '../services/roster.js';

export function rolePicker(current = 'agent', known = []) {
  const chips = [...PRESET_ROLES, ...known];
  const custom = chips.includes(current) ? '' : current;
  return html`<fieldset class="rolepick" data-role-picker>
    <legend class="label">${t('roster.role')}</legend>
    <div class="chips rolepick__chips">${chips.map((role) => html`<button type="button" class="chip ${PRESET_ROLES.includes(role) ? `is-${role}` : 'is-custom'}" data-role-pick="${role}" aria-pressed="${String(role === current)}">${roleName(role)}</button>`)}</div>
    <label class="field rolepick__custom">${t('roster.customRole')}<input class="input" name="customRole" maxlength="${ROLE_MAX}" value="${custom}" placeholder="${t('roster.customHint')}" autocomplete="off" /></label>
  </fieldset>`;
}

const same = (a, b) => a.toLocaleLowerCase() === b.toLocaleLowerCase();
/** The chip a written title stands for ("Đội trưởng" or "captain" both mean captain), if any. */
const chipFor = (chips, typed) => chips.find((c) => same(c.dataset.rolePick, typed) || same(roleName(c.dataset.rolePick), typed));

/** The chosen role: the written title when there is one, otherwise the pressed chip. */
export function readRolePicker(form) {
  const typed = form.elements.customRole?.value.trim();
  if (typed) return chipFor([...form.querySelectorAll('[data-role-pick]')], cleanRole(typed))?.dataset.rolePick || cleanRole(typed);
  return form.querySelector('[data-role-pick][aria-pressed="true"]')?.dataset.rolePick || 'agent';
}

export function bindRolePicker(form) {
  const chips = [...form.querySelectorAll('[data-role-pick]')];
  const input = form.elements.customRole;
  form.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-role-pick]');
    if (!chip) return;
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    input.value = '';
  });
  input.addEventListener('input', () => {
    // A written title that matches a chip presses that chip; anything new presses none; an empty field falls back to agent.
    const match = input.value.trim() ? chipFor(chips, cleanRole(input.value)) : chips.find((c) => c.dataset.rolePick === 'agent');
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === match)));
  });
}
