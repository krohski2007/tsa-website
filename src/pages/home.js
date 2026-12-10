/**
 * Home (v8): headquarters hero → 01 world → 02 organization → 03 timeline → 04 recruitment.
 */
import { html, render, disposer } from '../utils/dom.js';
import { t, L } from '../i18n/index.js';
import { icons, insignia } from '../components/icons.js';
import { ctaButton } from '../components/navigation.js';
import { heroScene, mountHero } from '../components/hero.js';
import { rift } from '../components/rift.js';
import { dossierCard, mountDossier } from '../components/agent-dossier.js';
import { pauseOffscreen, revealOnScroll } from '../effects/motion.js';
import { burstAt } from '../effects/burst.js';
import { site } from '../data/content.js';
import { divisions, divisionStats } from '../data/organization.js';
import { milestones } from '../data/timeline.js';
import { getUser } from '../state/session.js';
import { getApplication } from '../state/application.js';

const mark = (n, title) => html`<div class="marker"><span class="marker__num">0${n}</span><span class="marker__title">${title}</span><span class="marker__reg reg" aria-hidden="true">TSA-0${n}</span></div>`;

function orgMap() {
  return html`<div class="orgmap">
    <div class="orgmap__hq glass">${insignia({ title: '' })}<strong>${t('home2.org.hq')}</strong><span class="label t-muted">${t('home2.org.hqSub')}</span></div>
    <span class="orgmap__stem" aria-hidden="true"></span>
    <ul class="orgmap__row" style="--n:${divisions.length}">${divisions.map((d) => {
      const s = divisionStats(d.id);
      return html`<li><a class="dnode glass ${d.sealed ? 'is-sealed' : ''}" href="#/divisions/${d.id}" style="--div:${d.accent}" ${d.sealed ? html`data-locked` : ''}>
        <span class="dnode__mark" ${d.sealed ? html`data-lock` : ''}>${insignia({ glyph: d.glyph, title: '', strokeWidth: 1.2 })}</span>
        <span class="dnode__name">${d.name}</span>
        <span class="dnode__role">${d.specialization ? L(d.specialization) : ''}</span>
        <span class="dnode__meta label">${d.sealed ? html`${icons.lock} ${t('home2.org.sealed')}` : t('home2.org.teams', { n: s.teams })}</span>
      </a></li>`;
    })}</ul>
  </div>`;
}

function track() {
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
    <section class="hero" aria-labelledby="hero-title">
      <div class="container hero__grid">
        <div class="hero__text">
          <h1 class="hero__title" id="hero-title">TSA</h1>
          <p class="hero__full">${site.fullName}<span aria-hidden="true"> // </span><span class="hero__uni">${site.universe}</span></p>
          <p class="hero__tagline">${t('p8.hero.lead')}</p>
          <div class="hero__ctas">${ctaButton('btn btn--dark')}<a class="btn btn--ghost" href="#world">${t('home.enter')}</a></div>
          <p class="reg hero__reg"><i class="hero__tick" aria-hidden="true"></i>${t('site.slogan')}</p>
        </div>
        ${heroScene(t('home.hqAlt'))}
      </div>
    </section>

    <section class="home-sec" id="world" aria-labelledby="world-title">
      <div class="container">
        ${mark(1, t('home2.marks.world'))}
        <div class="world">
          <div class="reveal">
            <h2 class="t-section" id="world-title">${t('home2.world.title')}</h2>
            <dl class="world__facts">${['eras', 'rifts', 'tsa'].map((k) => html`<div><dt>${t(`home2.world.${k}.t`)}</dt><dd>${t(`home2.world.${k}.b`)}</dd></div>`)}</dl>
            <a class="link" href="#/world">${t('home2.world.link')} ${icons.arrow}</a>
          </div>
          ${rift(t('home2.world.riftAlt'))}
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
        <div class="reveal">${track()}</div>
        <p class="home-note">${t('home2.timeline.sample')}</p>
      </div>
    </section>

    <section class="enlist" id="recruitment" aria-labelledby="recruit-title">
      <div class="container">
        ${mark(4, t('home2.marks.recruit'))}
        <div class="enlist__grid">
          <div class="reveal">
            <h2 class="enlist__title" id="recruit-title">${t('home.recruit.title').split(/(?<=[.!?])\s+/).map((line) => html`<span>${line}</span>`)}</h2>
            <p class="enlist__sub">${t('home.recruit.sub')}</p>
            ${ctaButton('btn')}
          </div>
          <div class="reveal" data-loop>${dossierCard()}</div>
        </div>
        <ol class="enlist__steps reveal">${['s1', 's2', 's3'].map((k, i) => {
          const st = i < stage ? 'done' : i === stage ? 'current' : 'todo';
          const tag = st === 'done' ? (i === 0 ? t('home.recruit.verifiedAs', { u: user.username }) : t('home.recruit.done')) : st === 'current' ? t('home.recruit.next') : '';
          return html`<li class="is-${st}" ${st === 'current' ? html`aria-current="step"` : ''}><strong>${t(`home.recruit.${k}.title`)}</strong><span>${t(`home.recruit.${k}.body`)}</span>${tag ? html`<span class="enlist__tag">${tag}</span>` : ''}</li>`;
        })}</ol>
      </div>
    </section>`);

  add(mountHero(root));
  add(mountDossier(root));
  add(revealOnScroll(root));
  add(pauseOffscreen(root.querySelectorAll('[data-loop]')));
  const r = root.querySelector('[data-rift]');
  const flare = (e) => {
    if (!e.target.closest('[data-core]')) return;
    r.classList.remove('is-flare'); void r.offsetWidth; r.classList.add('is-flare');
    burstAt(e.target.closest('[data-core]'), { size: 'sm' });
  };
  r.addEventListener('click', flare);
  add(() => r.removeEventListener('click', flare));
  return () => add.run();
}
