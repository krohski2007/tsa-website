/**
 * Agent dossier (v4.0) — the visitor's character, in the world of TSA, in the recruitment section.
 * Shows only what the applicant wrote and what TSA assigned; adds no lore of its own.
 *
 *  guest            sealed card · "log in to start your file" · login button
 *  not yet approved sealed card (silhouette + redaction bars under static fog — never the
 *                   draft itself) · application id + status · 3-step progress · next step
 *  approved         open card: portrait (face from the skin, or avatar, or initials),
 *                   name, callsign, Division · Team, weapon, ability, accent rule.
 *                   The first time it is seen open, the fog clears with a prism burst.
 */
import { html, raw } from '../utils/dom.js';
import { t, L } from '../i18n/index.js';
import { getUser } from '../state/session.js';
import { getApplication } from '../state/application.js';
import { recruitmentCTA } from '../state/cta.js';
import { getDivision, getTeamByNumber } from '../data/organization.js';
import { statusStamp } from './status-badge.js';
import { insignia, icons } from './icons.js';
import { asset } from '../utils/asset.js';
import { initials } from '../utils/format.js';
import { burstAt } from '../effects/burst.js';

const pad = (n) => String(n).padStart(2, '0');
const SEEN = (id) => `tsa.dossier.open.${id}`;

function stepIndex(user, app) {
  if (!user) return 0;
  if (!app || app.status === 'draft') return 1;
  return app.status === 'approved' ? 3 : 2;
}

function steps(i) {
  const names = [t('dossier.stepVerify'), t('dossier.stepFile'), t('dossier.stepAssign')];
  return html`<ol class="dossier__steps" aria-label="${t('dossier.progress')}">
    ${names.map((n, k) => html`<li class="${k < i ? 'is-done' : k === i ? 'is-now' : ''}"><span class="dossier__dot" aria-hidden="true"></span><span>${n}</span></li>`)}
  </ol>`;
}

function sealedBody() {
  return html`<div class="dossier__id dossier__id--sealed" aria-hidden="true">
      <span class="dossier__portrait"><img class="dossier__agent" src="${asset('assets/v8/agent.png')}" alt=""></span>
      <span class="dossier__lines"><i style="width:72%"></i><i style="width:46%"></i><i style="width:60%"></i></span>
    </div>
    <div class="dossier__fog" aria-hidden="true"></div>`;
}

export function dossierCard() {
  const user = getUser();
  const app = getApplication();
  const open = !!app && app.status === 'approved';
  const cta = recruitmentCTA();
  const i = stepIndex(user, app);

  if (!open) {
    return html`<aside class="dossier rgb-ring is-sealed" aria-labelledby="dossier-t" data-dossier data-locked>
      <header class="dossier__head">
        <span class="dossier__title" id="dossier-t"><span class="diamond" aria-hidden="true"></span>${t('dossier.title')}</span>
        <span class="dossier__seal">${icons.lock}<span>${t('dossier.sealed')}</span></span>
      </header>
      ${sealedBody()}
      <p class="dossier__note">${user ? t('dossier.openWhen') : t('dossier.guest')}</p>
      ${user && app ? html`<p class="dossier__app"><span class="mono">${app.id}</span>${statusStamp(app.status, { demo: !!app.demo && app.status !== 'draft' })}</p>` : ''}
      ${steps(i)}
      ${user
        ? html`<a class="dossier__go" href="${cta.href}">${t(cta.key)}${icons.arrow}</a>`
        : html`<button class="dossier__go" type="button" data-login>${t('dossier.login')}${icons.arrow}</button>`}
    </aside>`;
  }

  const c = app.character || {};
  const d = getDivision(app.assignment?.divisionId);
  const tm = getTeamByNumber(app.assignment?.teamNumber);
  const where = d || tm ? [d ? L(d.name) : '', tm ? `Team ${pad(tm.number)}` : ''].filter(Boolean).join(' · ') : t('dossier.unassigned');
  const first = (() => { try { return !localStorage.getItem(SEEN(app.id)); } catch { return false; } })();
  return html`<aside class="dossier rgb-ring is-open ${first ? 'is-unsealing' : ''}" style="--accent:${c.accent || '#8fb4ff'}" aria-labelledby="dossier-t" data-dossier data-app="${app.id}">
    <header class="dossier__head">
      <span class="dossier__title" id="dossier-t"><span class="diamond" aria-hidden="true"></span>${t('dossier.title')}</span>
      <span class="dossier__mark" data-dossier-mark>${insignia({ title: '' })}</span>
    </header>
    <div class="dossier__id">
      <span class="dossier__portrait" data-portrait>${c.avatar ? html`<img src="${c.avatar}" alt="">` : html`<span class="dossier__initials">${initials(c.name || user?.displayName || 'TSA')}</span>`}</span>
      <span class="dossier__who">
        <strong class="dossier__name">${c.name || user?.displayName}</strong>
        ${c.callsign ? html`<span class="dossier__callsign">“${c.callsign}”</span>` : ''}
        <span class="dossier__where">${where}</span>
      </span>
    </div>
    <span class="dossier__rule" aria-hidden="true"></span>
    <dl class="dossier__kv">
      ${c.weapon ? html`<div><dt>${t('dossier.weapon')}</dt><dd>${c.weapon}</dd></div>` : ''}
      ${c.power ? html`<div><dt>${t('dossier.power')}</dt><dd>${c.power}</dd></div>` : ''}
    </dl>
    <a class="dossier__go" href="#/profile">${t('dossier.open')}${icons.arrow}</a>
    ${first ? raw('<div class="dossier__fog" aria-hidden="true"></div>') : ''}
  </aside>`;
}

/** Skin face (8×8 + hat layer) → crisp pixel portrait; then the one-time unseal. */
export function mountDossier(root) {
  const card = root.querySelector('[data-dossier]');
  if (!card || !card.classList.contains('is-open')) return () => {};
  const app = getApplication();
  const skin = app?.character?.skin;
  const slot = card.querySelector('[data-portrait]');
  if (skin && !app.character.avatar && slot) {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = 64; cv.height = 64;
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 8, 8, 8, 8, 0, 0, 64, 64);
      g.drawImage(img, 40, 8, 8, 8, 0, 0, 64, 64);
      cv.className = 'dossier__face';
      cv.setAttribute('aria-hidden', 'true');
      slot.replaceChildren(cv);
    };
    img.src = skin;
  }
  let timer = 0;
  if (card.classList.contains('is-unsealing')) {
    timer = setTimeout(() => {
      burstAt(card.querySelector('[data-dossier-mark]'), { size: 'lg' });
      card.classList.add('is-unsealed');
      try { localStorage.setItem(SEEN(card.dataset.app), '1'); } catch { /* ignore */ }
    }, 900);
  }
  return () => clearTimeout(timer);
}
