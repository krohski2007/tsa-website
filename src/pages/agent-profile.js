/**
 * AGENT PROFILE (v8) — a personnel card: portrait, name, callsign, placement in TSA, character
 * facts, skin, service record (empty until missions exist). Shows only what the applicant wrote
 * and what TSA assigned.
 *  - #/profile      your own file; opens only once it is approved.
 *  - #/profile/:id  any agent on a team, for anyone (the public file from services/roster.js).
 */
import { html, render, delegate, disposer } from '../utils/dom.js';
import { t, fmtDate } from '../i18n/index.js';
import { icons, insignia } from '../components/icons.js';
import { pageHead, shell, sec, mountShell } from '../components/page.js';
import { openLogin } from '../components/login-modal.js';
import { statusStamp } from '../components/status-badge.js';
import { getUser } from '../state/session.js';
import { getApplication } from '../state/application.js';
import { profileAccess } from '../state/cta.js';
import { getDivision, getTeamByNumber, teamLabel } from '../data/organization.js';
import { loadAgent, roleName } from '../services/roster.js';
import { initials } from '../utils/format.js';
import { DEFAULT_SKIN } from '../three/model-viewer.js';
import { live, syncLiveApplication } from '../services/live.js';
import { holoFoil } from '../gfx/holo-foil.js';

function lockedView(root, access) {
  const app = getApplication();
  render(root, html`${pageHead({ num: '08', eyebrow: t('profile.lockedEyebrow'), title: t(`profile.locked.${access.reason}.title`), lead: t(`profile.locked.${access.reason}.body`),
    side: html`<div class="plock">${app ? statusStamp(app.status) : ''}${access.reason === 'login'
      ? html`<button class="btn" type="button" data-l>${live ? '' : icons.discord}<span>${t(live ? 'login.accountTitle' : 'nav.loginDiscord')}</span></button>`
      : access.reason === 'pending' ? html`<a class="btn" href="#/status">${t('cta.status')} ${icons.arrow}</a>` : html`<a class="btn" href="#/apply">${t('cta.create')} ${icons.arrow}</a>`}</div>` })}
    <div class="section"></div>`);
}

function missingView(root) {
  render(root, html`${pageHead({ num: '08', eyebrow: t('profile.publicEyebrow'), title: t('profile.missing.title'), lead: t('profile.missing.body'),
    side: html`<div class="plock"><a class="btn" href="#/divisions">${t('profile.missing.back')} ${icons.arrow}</a></div>` })}
    <div class="section"></div>`);
}

/** Your own approved file, in the same shape as a public one. */
function ownFile(app, user) {
  const c = app.character || {};
  return {
    id: app.personnelId || app.id, personnelId: app.personnelId, divisionId: app.assignment?.divisionId, teamNumber: app.assignment?.teamNumber, role: null,
    name: c.name || user.displayName, callsign: c.callsign, avatar: c.avatar, skin: c.skin, accent: c.accent,
    description: c.description, weapon: c.weapon, power: c.power, handle: user.username,
    approvedAt: app.statusHistory?.find((h) => h.status === 'approved')?.at,
  };
}

function profileView(root, f, { own }) {
  const add = disposer();
  const d = getDivision(f.divisionId);
  const tm = getTeamByNumber(f.teamNumber);
  const fact = (k, v) => html`<div><dt>${k}</dt><dd class="${v ? '' : 'is-empty'}">${v || '—'}</dd></div>`;
  const placement = [d?.name, tm ? teamLabel(tm) : '', f.role ? roleName(f.role) : ''].filter(Boolean).join(' · ');
  const accent = /^#[0-9a-f]{6}$/i.test(f.accent || '') ? f.accent : '#9fc2ff';

  render(root, shell({
    num: '08', eyebrow: t(own ? 'profile.eyebrow' : 'profile.publicEyebrow'), title: f.name, lead: f.callsign ? `“${f.callsign}”` : '', cls: 'cx--profile', style: `--accent:${accent}`,
    sections: [{ id: 'badge', label: t('p9.profile.badge') }, { id: 'data', label: t('p9.profile.data') }],
    body: html`
      ${sec('badge', 1, t('p8.profile.card'), html`<div class="badge-wrap"><article class="badge" style="--accent:${accent}" data-badge aria-label="${t('p8.profile.card')}">
        <span class="badge__sheen" aria-hidden="true"></span>
        <header class="badge__head"><span class="badge__org">${insignia({ title: '' })}<span>Temporal Security Agency</span></span><span class="label">${t('p8.profile.card')}</span></header>
        <div class="badge__id">
          <span class="badge__photo" data-portrait>${f.avatar ? html`<img src="${f.avatar}" alt="">` : html`<span>${initials(f.name)}</span>`}</span>
          <div class="badge__who"><strong>${f.name}</strong>${f.callsign ? html`<span>“${f.callsign}”</span>` : ''}${f.handle ? html`<span class="label">@${f.handle}</span>` : ''}</div>
          ${d ? html`<span class="badge__div" style="--div:${d.accent}" aria-hidden="true">${insignia({ glyph: d.glyph, title: '', strokeWidth: 1.1 })}</span>` : ''}
        </div>
        <dl class="badge__kv">
          ${fact(t('p8.profile.id'), f.personnelId)}
          ${fact(t('p8.profile.placement'), placement || t('dossier.unassigned'))}
          ${fact(t('p8.profile.approved'), f.approvedAt ? fmtDate(f.approvedAt) : '')}
        </dl>
        <span class="badge__strip" aria-hidden="true"></span>
      </article>
      ${d ? html`<a class="link" href="#/divisions/${d.id}">${t('p8.profile.viewTeam')} ${icons.arrow}</a>` : ''}</div>`)}
      ${sec('data', 2, t('p8.profile.character'), html`<div class="pdata">
        <dl class="pfacts">
          ${fact(t('p8.profile.description'), f.description)}
          ${fact(t('apply.fields.weapon'), f.weapon)}
          ${fact(t('apply.fields.power'), f.power)}
          <div><dt>${t('p8.profile.accent')}</dt><dd><span class="swatch" style="background:${accent}"></span> <span class="mono">${accent}</span></dd></div>
          <div><dt>${t('p8.profile.record')}</dt><dd class="is-empty">${t('p8.profile.recordEmpty')}</dd></div>
        </dl>
        <div class="pstage frame" data-stage></div>
      </div>`)}`,
  }));
  add(mountShell(root));
  // the badge is a foil card: shattered-ice holo that turns with the pointer (gfx/holo-foil.js)
  add(holoFoil(root.querySelector('[data-badge]')));

  // pixel face from the skin when there is no avatar
  const slot = root.querySelector('[data-portrait]');
  if (f.skin && !f.avatar) {
    const img = new Image();
    img.onload = () => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 8, 8, 8, 8, 0, 0, 64, 64); g.drawImage(img, 40, 8, 8, 8, 0, 0, 64, 64); cv.className = 'badge__face'; slot.replaceChildren(cv); };
    img.src = f.skin;
  }
  let viewer = null, gone = false;
  import('../three/model-viewer.js').then(({ createSkinViewer }) => createSkinViewer(root.querySelector('[data-stage]'), { skin: f.skin || DEFAULT_SKIN, label: t('apply.preview.skinLabel') }))
    .then((v) => { if (gone) v.dispose(); else viewer = v; }).catch(() => {});
  add(() => { gone = true; viewer?.dispose(); });
  return () => add.run();
}

export default async function profilePage(root, { params, setTitle }) {
  const add = disposer();
  if (live && getUser() && getApplication()?.status !== 'draft') await syncLiveApplication().catch(console.error);
  const mine = getApplication();
  const id = params?.id;

  // someone else's file (or your own, reached by its id): public, no sign-in needed
  if (id && !(getUser() && mine?.status === 'approved' && (mine.personnelId || mine.id) === id)) {
    const file = await loadAgent(id).catch((error) => { if (error.status !== 404) console.error(error); return null; });
    setTitle(file?.name || t('nav.agentProfile'));
    if (!file) { missingView(root); return () => add.run(); }
    return profileView(root, file, { own: false });
  }

  setTitle(t('nav.agentProfile'));
  const access = profileAccess();
  if (access.locked) {
    lockedView(root, access);
    add(delegate(root, 'click', '[data-l]', () => openLogin({ reason: 'login', next: 'profile' })));
    return () => add.run();
  }
  return profileView(root, ownFile(mine, getUser()), { own: true });
}
