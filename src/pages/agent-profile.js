/**
 * AGENT PROFILE (v8) — opens only for an approved file. A personnel card: portrait,
 * name, callsign, placement in TSA, character facts, skin, service record (empty until
 * missions exist). Shows only what the applicant wrote and what TSA assigned.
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
import { initials } from '../utils/format.js';
import { DEFAULT_SKIN } from '../three/model-viewer.js';
import { live, syncLiveApplication } from '../services/live.js';
import { still } from '../effects/motion.js';

function lockedView(root, access) {
  const app = getApplication();
  render(root, html`${pageHead({ num: '08', eyebrow: t('profile.lockedEyebrow'), title: t(`profile.locked.${access.reason}.title`), lead: t(`profile.locked.${access.reason}.body`),
    side: html`<div class="plock">${app ? statusStamp(app.status) : ''}${access.reason === 'login'
      ? html`<button class="btn" type="button" data-l>${live ? '' : icons.discord}<span>${t(live ? 'login.accountTitle' : 'nav.loginDiscord')}</span></button>`
      : access.reason === 'pending' ? html`<a class="btn" href="#/status">${t('cta.status')} ${icons.arrow}</a>` : html`<a class="btn" href="#/apply">${t('cta.create')} ${icons.arrow}</a>`}</div>` })}
    <div class="section"></div>`);
}

export default async function profilePage(root, { setTitle }) {
  setTitle(t('nav.agentProfile'));
  const add = disposer();
  if (live && getUser() && getApplication()?.status !== 'draft') await syncLiveApplication().catch(console.error);
  const access = profileAccess();
  if (access.locked) {
    lockedView(root, access);
    add(delegate(root, 'click', '[data-l]', () => openLogin({ reason: 'login', next: 'profile' })));
    return () => add.run();
  }
  const user = getUser();
  const app = getApplication();
  const c = app.character || {};
  const d = getDivision(app.assignment?.divisionId);
  const tm = getTeamByNumber(app.assignment?.teamNumber);
  const approvedAt = app.statusHistory?.find((h) => h.status === 'approved')?.at;
  const fact = (k, v) => html`<div><dt>${k}</dt><dd class="${v ? '' : 'is-empty'}">${v || '—'}</dd></div>`;

  const who = c.name || user.displayName;
  render(root, shell({
    num: '08', eyebrow: t('profile.eyebrow'), title: who, lead: c.callsign ? `“${c.callsign}”` : '', cls: 'cx--profile', style: `--accent:${c.accent || '#9fc2ff'}`,
    sections: [{ id: 'badge', label: t('p9.profile.badge') }, { id: 'data', label: t('p9.profile.data') }],
    body: html`
      ${sec('badge', 1, t('p8.profile.card'), html`<div class="badge-wrap"><article class="badge" data-badge aria-label="${t('p8.profile.card')}">
        <span class="badge__sheen" aria-hidden="true"></span>
        <header class="badge__head"><span class="badge__org">${insignia({ title: '' })}<span>Temporal Security Agency</span></span><span class="label">${t('p8.profile.card')}</span></header>
        <div class="badge__id">
          <span class="badge__photo" data-portrait>${c.avatar ? html`<img src="${c.avatar}" alt="">` : html`<span>${initials(who)}</span>`}</span>
          <div class="badge__who"><strong>${who}</strong>${c.callsign ? html`<span>“${c.callsign}”</span>` : ''}<span class="label">@${user.username}</span></div>
          ${d ? html`<span class="badge__div" style="--div:${d.accent}" aria-hidden="true">${insignia({ glyph: d.glyph, title: '', strokeWidth: 1.1 })}</span>` : ''}
        </div>
        <dl class="badge__kv">
          ${fact(t('p8.profile.id'), app.personnelId)}
          ${fact(t('p8.profile.placement'), [d?.name, tm ? teamLabel(tm) : ''].filter(Boolean).join(' · ') || t('dossier.unassigned'))}
          ${fact(t('p8.profile.approved'), approvedAt ? fmtDate(approvedAt) : '')}
        </dl>
        <span class="badge__strip" aria-hidden="true"></span>
      </article>
      ${d ? html`<a class="link" href="#/divisions/${d.id}">${t('p8.profile.viewTeam')} ${icons.arrow}</a>` : ''}</div>`)}
      ${sec('data', 2, t('p8.profile.character'), html`<div class="pdata">
        <dl class="pfacts">
          ${fact(t('p8.profile.description'), c.description)}
          ${fact(t('apply.fields.weapon'), c.weapon)}
          ${fact(t('apply.fields.power'), c.power)}
          <div><dt>${t('p8.profile.accent')}</dt><dd><span class="swatch" style="background:${c.accent}"></span> <span class="mono">${c.accent}</span></dd></div>
          <div><dt>${t('p8.profile.record')}</dt><dd class="is-empty">${t('p8.profile.recordEmpty')}</dd></div>
        </dl>
        <div class="pstage frame" data-stage></div>
      </div>`)}`,
  }));
  add(mountShell(root));
  // badge tilts toward the pointer (transform only)
  const badge = root.querySelector('[data-badge]');
  // measured once per hover, written at most once a frame, the sheen moved directly (no inherited variable)
  const sheen = badge.querySelector('.badge__sheen');
  let rect = null, px = 0, py = 0, raf = 0;
  const paint = () => { raf = 0; const x = (px - rect.left) / rect.width - 0.5, y = (py - rect.top) / rect.height - 0.5;
    badge.style.transform = `perspective(900px) rotateY(${(x * 10).toFixed(2)}deg) rotateX(${(-y * 8).toFixed(2)}deg)`;
    if (sheen) sheen.style.transform = `translateX(${(x * 100).toFixed(1)}%)`; };
  const enter = () => { rect = badge.getBoundingClientRect(); };
  const tilt = (e) => { if (still()) return; rect ||= badge.getBoundingClientRect(); px = e.clientX; py = e.clientY; raf ||= requestAnimationFrame(paint); };
  const untilt = () => { cancelAnimationFrame(raf); raf = 0; rect = null; badge.style.transform = ''; if (sheen) sheen.style.transform = ''; };
  if (matchMedia('(hover: hover)').matches) { badge.addEventListener('pointerenter', enter); badge.addEventListener('pointermove', tilt); badge.addEventListener('pointerleave', untilt); add(() => { untilt(); badge.removeEventListener('pointerenter', enter); badge.removeEventListener('pointermove', tilt); badge.removeEventListener('pointerleave', untilt); }); }

  // pixel face from the skin when there is no avatar
  const slot = root.querySelector('[data-portrait]');
  if (c.skin && !c.avatar) {
    const img = new Image();
    img.onload = () => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 8, 8, 8, 8, 0, 0, 64, 64); g.drawImage(img, 40, 8, 8, 8, 0, 0, 64, 64); cv.className = 'badge__face'; slot.replaceChildren(cv); };
    img.src = c.skin;
  }
  let viewer = null, gone = false;
  import('../three/model-viewer.js').then(({ createSkinViewer }) => createSkinViewer(root.querySelector('[data-stage]'), { skin: c.skin || DEFAULT_SKIN, label: t('apply.preview.skinLabel') }))
    .then((v) => { if (gone) v.dispose(); else viewer = v; }).catch(() => {});
  add(() => { gone = true; viewer?.dispose(); });
  return () => add.run();
}
