/**
 * Home (v8): headquarters hero → 01 world → 02 organization → 03 timeline → 04 recruitment.
 */
import { html, render, disposer } from '../utils/dom.js';
import { t, L } from '../i18n/index.js';
import { icons, insignia } from '../components/icons.js';
import { ctaButton } from '../components/navigation.js';
import { heroSection, mountHero } from '../components/hero.js';
import { eraRift, mountEraRift } from '../components/era-rift.js';
import { dossierCard, mountDossier } from '../components/agent-dossier.js';
import { pauseOffscreen, revealOnScroll } from '../effects/motion.js';
import { frost, flake, garland, icicles } from '../gfx/lights.js';
import { horizon } from '../gfx/alps.js';
import { redact, mountRedact } from '../gfx/redact.js';
import { site } from '../data/content.js';
import { divisions, divisionStats } from '../data/organization.js';
import { getMilestones, isSampleProgress } from '../services/hub.js';
import { getUser } from '../state/session.js';
import { getApplication } from '../state/application.js';

/** Degree ticks around the dossier's issue pad (an ellipse, seen from above). */
const PAD_TICKS = Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * Math.PI * 2; const k = i % 6 ? 1.04 : 1.08; return `M${(Math.cos(a) * 250).toFixed(1)} ${(Math.sin(a) * 48).toFixed(1)}L${(Math.cos(a) * 250 * k).toFixed(1)} ${(Math.sin(a) * 48 * k).toFixed(1)}`; }).join('');
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** The HQ seal: a ring of Latin around the TSA insignia (unchanged). */
const SEAL_TXT = 'SIGILLUM TEMPORIS · NODE 00 · VIGILIA AETERNA · ';
const sealRing = html`<svg class="oseal__ring" viewBox="-100 -100 200 200" fill="none" aria-hidden="true"><defs><path id="oseal-path" d="M0 -80a80 80 0 1 1 0 160a80 80 0 1 1 0 -160"/></defs><circle r="97"/><circle r="91" stroke-dasharray="1 4"/><circle r="68"/><text><textPath href="#oseal-path" textLength="496">${SEAL_TXT.repeat(2).trim()}</textPath></text></svg>`;
/** HQ plate drawing (Endfield-style technical plate): ruler, crosshair, a sealed ring with degree ticks. */
const vaultGfx = (() => {
  const cx = 440, cy = 168;
  const deg = Array.from({ length: 72 }, (_, i) => { const a = (i * 5 * Math.PI) / 180, r1 = i % 6 ? 104 : 98; return `M${(cx + Math.cos(a) * r1).toFixed(1)} ${(cy + Math.sin(a) * r1).toFixed(1)}L${(cx + Math.cos(a) * 110).toFixed(1)} ${(cy + Math.sin(a) * 110).toFixed(1)}`; }).join('');
  const ruler = Array.from({ length: 61 }, (_, i) => `M${i * 10} 0v${i % 5 ? 5 : 11}`).join('');
  return html`<svg class="ovault" viewBox="0 0 600 380" preserveAspectRatio="xMaxYMid slice" fill="none">
    <text class="ovault__ghost" x="598" y="372" text-anchor="end">NODE 00</text>
    <path class="ovault__ruler" d="${ruler}" transform="translate(0 0)"/>
    <path class="ovault__hair" d="M0 ${cy}H600M${cx} 0V380"/>
    <path class="ovault__hair ovault__hair--gold" d="M${cx - 150} ${cy}h22M${cx + 128} ${cy}h22M${cx} ${cy - 150}v22M${cx} ${cy + 128}v22"/>
    <circle class="ovault__line" cx="${cx}" cy="${cy}" r="138"/>
    <path class="ovault__deg" d="${deg}"/>
    <g class="ovault__turn"><circle class="ovault__arc" cx="${cx}" cy="${cy}" r="84" pathLength="360"/></g>
    <circle class="ovault__line" cx="${cx}" cy="${cy}" r="62" stroke-dasharray="2 5"/>
    <path class="ovault__line" d="M${cx - 138} ${cy - 138}h18M${cx - 138} ${cy - 138}v18M${cx + 138} ${cy + 138}h-18M${cx + 138} ${cy + 138}v-18"/>
  </svg>`;
})();
const mark = (n, title) => html`<div class="marker"><span class="marker__num">0${n}</span><span class="marker__title">${title}</span><span class="marker__reg reg" aria-hidden="true">
  <svg viewBox="-32 -32 64 64"><use href="#ice-crystal"/></svg>TSA-0${n}</span></div>`;

/** The command chart: the HQ seal, a bus with data running down it, one dossier card per
 *  Division. A sealed Division is frozen this season: iced over, its role redacted. */
function orgMap() {
  const open = divisions.filter((d) => !d.sealed);
  const teams = open.reduce((n, d) => n + divisionStats(d.id).teams, 0);
  return html`<div class="orgmap" data-loop>
    <div class="orgmap__hq">
      <div class="orgmap__specimen" aria-hidden="true">
        ${vaultGfx}
        <span class="orgmap__signal">${icons.lock}</span>
        <span class="orgmap__tag">ACCESS // DENIED</span>
        <dl class="orgmap__data"><div><dt>SECTOR</dt><dd>∞ INTERMEDIA</dd></div><div><dt>CLEARANCE</dt><dd>Ω-00</dd></div><div><dt>NODE</dt><dd>00 // HQ</dd></div></dl>
        <i class="orgmap__scan"></i>
      </div>
      <span class="oseal">${sealRing}${insignia({ title: '', cls: 'oseal__mark' })}</span>
      <span class="orgmap__hqtxt"><strong>${t('home2.org.hq')}</strong><span class="label">${t('home2.org.sealed')}</span>
        <span class="orgmap__code" aria-hidden="true">NODE_00 // ${divisions.length} DIV // ${teams} TEAM</span></span>
    </div>
    <span class="orgmap__stem" aria-hidden="true"><i></i></span>
    <ul class="orgmap__row" style="--n:${divisions.length}">${divisions.map((d, i) => {
      const s = divisionStats(d.id);
      return html`<li class="${d.sealed ? 'is-sealed' : ''}"><span class="orgmap__drop" aria-hidden="true"><i style="--d:${i * 0.35}s"></i></span>
        <a class="dnode ${d.sealed ? 'is-sealed' : ''}" href="#/divisions/${d.id}" style="--div:${d.accent}" ${d.sealed ? html`data-locked` : ''}>
        <span class="dnode__top" aria-hidden="true"><span>DIV-0${d.number ?? i + 1}</span><b>${d.sealed ? t('christmas.frozen') : t('home2.org.active')}</b></span>
        <span class="dnode__num" aria-hidden="true">${ROMAN[(d.number ?? i + 1) - 1] || ''}</span>
        <span class="dnode__mark" ${d.sealed ? html`data-lock` : ''}>${insignia({ glyph: d.glyph, title: '', strokeWidth: 1.2 })}</span>
        <span class="dnode__name">${d.name}</span>
        ${d.sealed ? html`<span class="dnode__role dnode__redact"><i></i><i></i></span>` : html`<span class="dnode__role">${d.specialization ? L(d.specialization) : ''}</span>`}
        <span class="dnode__meta label">${d.sealed ? html`${flake} ${t('christmas.frozen')}` : html`<span class="dnode__pips" aria-hidden="true">${Array.from({ length: Math.min(s.teams, 8) }, () => html`<i></i>`)}</span>${t('home2.org.teams', { n: s.teams })}`}</span>
        ${d.sealed ? frost() : ''}
      </a></li>`;
    })}</ul>
  </div>`;
}

function track() {
  const milestones = getMilestones();
  const live = milestones.findIndex((m) => m.state === 'live');
  const p = live < 0 ? 0 : ((live + 0.5) / milestones.length) * 100;
  return html`<ol class="track" style="--n:${milestones.length}">
    <span class="track__done" style="--p:${p}%" aria-hidden="true"></span>
    ${milestones.map((m) => html`<li class="mile is-${m.state}" ${m.state === 'live' ? html`aria-current="step"` : ''}><span class="mile__dot" aria-hidden="true"></span><span class="mile__name">${L(m.name)}</span><span class="mile__state label">${t(`home2.timeline.${m.state}`)}</span></li>`)}
  </ol>`;
}

export default function homePage(root, { setTitle }) {
  setTitle('');
  const add = disposer();
  const user = getUser();
  const app = getApplication();
  const stage = !user ? 0 : (!app || app.status === 'draft') ? 1 : app.status === 'approved' ? 3 : 2;

  render(root, html`
    ${heroSection(t('home.hqAlt'))}

    <section class="home-sec" id="world" aria-labelledby="world-title">
      <div class="container">
        ${mark(1, t('home2.marks.world'))}
        <div class="world">
          <div class="reveal">
            <h2 class="t-section" id="world-title">${t('home2.world.title')}</h2>
            <dl class="world__facts">${['eras', 'rifts', 'tsa'].map((k) => html`<div data-fact="${k}"><dt>${t(`home2.world.${k}.t`)}</dt><dd>${redact(t(`home2.world.${k}.b`), { seed: k })}</dd></div>`)}</dl>
            <a class="link" href="#/world">${t('home2.world.link')} ${icons.arrow}</a>
          </div>
          <div class="world__plate">${eraRift(t('home2.world.fractureAlt'))}</div>
        </div>
      </div>
    </section>

    <section class="home-sec" aria-labelledby="org-title">
      <div class="container">
        ${mark(2, t('home2.marks.org'))}
        <div class="home-head reveal">
          <div><h2 class="t-section" id="org-title">${t('home2.org.title')}</h2><p class="t-lead">${t('home2.org.lead')}</p></div>
          <a class="link" href="#/organization">${t('home2.org.link')} ${icons.arrow}</a>
        </div>
        <div class="reveal">${orgMap()}</div>
      </div>
    </section>

    <section class="home-sec" aria-labelledby="tl-title">
      <div class="container">
        ${mark(3, t('home2.marks.timeline'))}
        <div class="home-head reveal">
          <h2 class="t-section" id="tl-title">${t('home2.timeline.title')}</h2>
          <a class="link" href="#/timeline">${t('home2.timeline.link')} ${icons.arrow}</a>
        </div>
        <div class="timeline-field reveal">
          ${track()}
          ${isSampleProgress() ? html`<p class="home-note">${t('home2.timeline.sample')}</p>` : ''}
        </div>
      </div>
    </section>

    <section class="enlist" id="recruitment" aria-labelledby="recruit-title" data-loop>
      ${garland({ cls: 'enlist__lights', spans: 5, sag: 30 })}
      <div class="enlist__sky" aria-hidden="true" data-loop><i class="enlist__aurora enlist__aurora--a"></i><i class="enlist__aurora enlist__aurora--b"></i><i class="enlist__aurora enlist__aurora--c"></i></div>
      ${horizon('enlist__horizon')}
      <div class="container">
        ${mark(4, t('home2.marks.recruit'))}
        <div class="enlist__grid">
          <div class="enlist__copy reveal">
            <p class="enlist__eyebrow"><svg viewBox="-32 -32 64 64" aria-hidden="true"><use href="#ice-crystal"/></svg>${t('christmas.intake')}</p>
            <h2 class="enlist__title" id="recruit-title">${t('home.recruit.title').split(/(?<=[.!?])\s+/).map((line) => html`<span>${line}</span>`)}</h2>
            <p class="enlist__sub">${t('home.recruit.sub')}</p>
            ${ctaButton('btn')}
          </div>
          <ol class="enlist__steps reveal">${['s1', 's2', 's3'].map((k, i) => {
            const st = i < stage ? 'done' : i === stage ? 'current' : 'todo';
            const tag = st === 'done' ? (i === 0 ? t('home.recruit.verifiedAs', { u: user.username }) : t('home.recruit.done')) : st === 'current' ? t('home.recruit.next') : '';
            return html`<li class="is-${st}" ${st === 'current' ? html`aria-current="step"` : ''}>
              <span class="enlist__bulb" aria-hidden="true"><i></i></span>
              <span class="enlist__num" aria-hidden="true">0${i + 1}</span>
              <span class="enlist__txt"><strong>${t(`home.recruit.${k}.title`)}</strong><span>${t(`home.recruit.${k}.body`)}</span></span>
              ${tag ? html`<span class="enlist__tag">${tag}</span>` : ''}
            </li>`;
          })}</ol>
          <div class="enlist__stage reveal" data-loop>
            <i class="enlist__beam" aria-hidden="true"></i>
            <svg class="enlist__pad" viewBox="-300 -70 600 140" aria-hidden="true">
              <ellipse class="pad__glow" rx="290" ry="62"/>
              <ellipse class="pad__ring" rx="250" ry="48"/><ellipse class="pad__ring pad__ring--dash" rx="210" ry="38"/>
              <ellipse class="pad__ring" rx="150" ry="26"/><ellipse class="pad__core" rx="70" ry="11"/>
              <path class="pad__ticks" d="${PAD_TICKS}"/>
            </svg>
            <div class="enlist__card">${dossierCard()}${icicles('enlist__ice')}<i class="enlist__sheen" aria-hidden="true"></i></div>
            <span class="enlist__bay" aria-hidden="true">ISSUE BAY // 04 <b>■</b></span>
          </div>
        </div>
      </div>
    </section>`);

  add(mountHero(root));
  add(mountDossier(root));
  add(mountEraRift(root));
  add(revealOnScroll(root));
  add(mountRedact(root));
  add(pauseOffscreen(root.querySelectorAll('[data-loop]')));
  return () => add.run();
}
