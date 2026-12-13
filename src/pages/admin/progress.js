/** Series progress: the parts of ETERNAL MISSION that Home and Timeline show. */
import { html, render, delegate, disposer } from '../../utils/dom.js';
import { t } from '../../i18n/index.js';
import { live } from '../../services/live.js';
import { getMilestones, isSampleProgress, saveProgress } from '../../services/hub.js';
import { say } from './shared.js';

const STATES = ['done', 'live', 'next'];
const MAX = 12;
const blank = () => ({ id: `part-${Date.now().toString(36)}`, name: { vi: '', en: '' }, text: { vi: '', en: '' }, state: 'next' });
const copy = (list) => list.map((m) => ({ id: m.id, state: m.state, name: { vi: m.name?.vi || '', en: m.name?.en || '' }, text: { vi: m.text?.vi || '', en: m.text?.en || '' } }));

export default function progressTab(panel) {
  const add = disposer();
  let list = copy(getMilestones());

  const row = (m, i) => html`<li class="hubpart" data-index="${i}">
    <header class="hubpart__head">
      <span class="hubpart__n mono" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
      <strong>${t('hub.progress.part', { n: i + 1 })}</strong>
      <label class="hubpart__state">${t('hub.progress.state')}<select name="state">${STATES.map((s) => html`<option value="${s}" ${m.state === s ? 'selected' : null}>${t(`p8.tl.states.${s}`)}</option>`)}</select></label>
      <span class="hubpart__tools">
        <button class="hubicon" type="button" data-move="-1" ${i === 0 ? 'disabled' : ''} aria-label="${t('hub.progress.up')}">↑</button>
        <button class="hubicon" type="button" data-move="1" ${i === list.length - 1 ? 'disabled' : ''} aria-label="${t('hub.progress.down')}">↓</button>
        <button class="hubicon" type="button" data-remove ${list.length === 1 ? 'disabled' : ''} aria-label="${t('hub.progress.remove')}">×</button>
      </span>
    </header>
    <div class="hubpart__grid">
      <label class="field">${t('hub.progress.nameVi')}<input class="input" name="nameVi" maxlength="40" value="${m.name.vi}" /></label>
      <label class="field">${t('hub.progress.nameEn')}<input class="input" name="nameEn" maxlength="40" value="${m.name.en}" /></label>
      <label class="field">${t('hub.progress.textVi')}<textarea class="textarea" name="textVi" rows="2" maxlength="240">${m.text.vi}</textarea></label>
      <label class="field">${t('hub.progress.textEn')}<textarea class="textarea" name="textEn" rows="2" maxlength="240">${m.text.en}</textarea></label>
    </div>
  </li>`;

  const draw = () => {
    render(panel, html`<form class="hubprog" data-progress novalidate>
      <p class="hubblock__note">${t('hub.progress.lead')}</p>
      ${isSampleProgress() ? html`<p class="hub__flag">${t('hub.progress.sample')}</p>` : ''}
      ${live ? '' : html`<p class="hub__flag">${t('hub.progress.demo')}</p>`}
      <ol class="hubparts">${list.map(row)}</ol>
      <div class="hubprog__bar">
        <button class="btn btn--ghost" type="button" data-add ${list.length >= MAX ? 'disabled' : ''}>+ ${t('hub.progress.add')}</button>
        <button class="btn" type="submit">${t('hub.progress.save')}</button>
        <p class="hub__msg" data-msg role="status"></p>
      </div>
    </form>`);
  };
  /** Reads the form back into the list, so a re-render never drops what was typed. */
  const sync = () => {
    panel.querySelectorAll('.hubpart').forEach((li) => {
      const m = list[Number(li.dataset.index)];
      const v = (name) => li.querySelector(`[name="${name}"]`).value.trim();
      m.state = v('state');
      m.name = { vi: v('nameVi'), en: v('nameEn') };
      m.text = { vi: v('textVi'), en: v('textEn') };
    });
  };
  /** Focuses the first of the selectors that exists in row i. */
  const focusRow = (i, ...sels) => {
    for (const sel of sels) { const el = panel.querySelector(`.hubpart[data-index="${i}"] ${sel}`); if (el) { el.focus(); return; } }
  };

  add(delegate(panel, 'click', '[data-move]', (_, button) => {
    sync();
    const i = Number(button.closest('.hubpart').dataset.index), j = i + Number(button.dataset.move);
    [list[i], list[j]] = [list[j], list[i]];
    draw();
    focusRow(j, `[data-move="${button.dataset.move}"]:not([disabled])`, 'select');
  }));
  add(delegate(panel, 'click', '[data-remove]', (_, button) => {
    sync();
    const i = Number(button.closest('.hubpart').dataset.index);
    list.splice(i, 1);
    draw();
    focusRow(Math.min(i, list.length - 1), 'select');
  }));
  add(delegate(panel, 'click', '[data-add]', () => {
    sync();
    list.push(blank());
    draw();
    focusRow(list.length - 1, '[name="nameVi"]');
  }));
  add(delegate(panel, 'submit', '[data-progress]', async (event, form) => {
    event.preventDefault();
    sync();
    const message = form.querySelector('[data-msg]');
    const unnamed = list.findIndex((m) => !m.name.vi);
    if (unnamed >= 0) { say(message, t('hub.progress.needName', { n: unnamed + 1 }), true); focusRow(unnamed, '[name="nameVi"]'); return; }
    if (list.filter((m) => m.state === 'live').length > 1) { say(message, t('hub.progress.oneLive'), true); return; }
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      list = copy(await saveProgress(list));
      draw();
      say(panel.querySelector('[data-msg]'), t('hub.progress.saved'));
    } catch (reason) { say(message, reason.message, true); button.disabled = false; }
  }));
  draw();
  return () => add.run();
}
