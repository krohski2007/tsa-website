/** 02 WORLD (v9): a concept reader (list + live visual) and the rift procedure as a sequence. */
import { html, render, delegate, disposer } from '../utils/dom.js';
import { t, tList } from '../i18n/index.js';
import { icons } from '../components/icons.js';
import { shell, sec, mountShell } from '../components/page.js';
import { rift } from '../components/rift.js';
import { asset } from '../utils/asset.js';
import { burstAt } from '../effects/burst.js';
import { pauseOffscreen } from '../effects/motion.js';

const KEYS = ['eras', 'rifts', 'hq', 'threats'];

const eras = () => html`<div class="vis-eras" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => html`<span class="vis-eras__plane" style="--i:${i}"><i></i></span>`)}<span class="vis-eras__beam"></span></div>`;
const hq = () => html`<div class="vis-hq" aria-hidden="true">
  <img class="only-day" src="${asset('assets/v8/castle-day-sm.webp')}" alt="" loading="lazy" decoding="async">
  <img class="only-night" src="${asset('assets/v8/castle-night-sm.webp')}" alt="" loading="lazy" decoding="async">
  <span class="vis-hq__orbit"></span><span class="vis-hq__orbit vis-hq__orbit--2"></span></div>`;
const threats = () => html`<svg class="vis-threat" viewBox="0 0 400 400" aria-hidden="true">
  <g class="vis-threat__spin"><circle cx="200" cy="200" r="150" stroke-dasharray="70 24 8 24"/><circle cx="200" cy="200" r="118" stroke-dasharray="4 10"/></g>
  <g class="vis-threat__core"><path d="M200 120l70 80-70 80-70-80z"/><path d="M200 150l42 50-42 50-42-50z"/><path class="vis-threat__x" d="M176 176l48 48M224 176l-48 48"/></g>
  <g class="vis-threat__shards"><path d="M86 120l22 6-10 18z"/><path d="M314 96l-20 16 24 6z"/><path d="M300 300l-8-24 24 4z"/><path d="M96 292l24-4-8 22z"/></g>
</svg>`;

export default function worldPage(root, { setTitle }) {
  setTitle(t('nav.world'));
  const add = disposer();
  const ops = tList('p8.world.ops');
  const visual = { eras, rifts: () => rift(t('home2.world.riftAlt')), hq, threats };

  render(root, shell({
    num: '02', eyebrow: t('p8.head.world'), title: t('p8.world.title'), lead: t('p8.world.lead'),
    sections: [{ id: 'concepts', label: t('p9.world.concepts') }, { id: 'ops', label: t('p9.world.ops') }],
    body: html`
      ${sec('concepts', 1, t('p9.world.concepts'), html`<div class="reader">
        <div class="reader__list" role="tablist" aria-orientation="vertical" aria-label="${t('p9.world.concepts')}">${KEYS.map((k, i) => html`
          <button class="reader__tab" type="button" role="tab" id="wt-${k}" aria-controls="wp-${k}" aria-selected="${String(i === 0)}" tabindex="${i === 0 ? '0' : '-1'}" data-k="${k}">
            <span class="reader__n">${String(i + 1).padStart(2, '0')}</span><strong>${t(`p8.world.${k}.t`)}</strong><span class="reader__bar" aria-hidden="true"></span>
          </button>`)}</div>
        <div class="reader__stage frame" data-stage>${KEYS.map((k, i) => html`
          <div class="reader__pane ${i === 0 ? 'is-on' : ''}" role="tabpanel" id="wp-${k}" aria-labelledby="wt-${k}" ${i ? html`hidden` : ''} data-pane="${k}">
            <div class="reader__vis" data-loop>${visual[k]()}</div>
            <div class="reader__text"><p class="label">${t('p9.world.view')} · ${String(i + 1).padStart(2, '0')}/04</p><h3>${t(`p8.world.${k}.t`)}</h3><p>${t(`p8.world.${k}.b`)}</p>${k === 'rifts' ? html`<p class="reader__hint">${t('p8.world.riftHint')}</p>` : ''}</div>
          </div>`)}</div>
      </div>`)}
      ${sec('ops', 2, t('p8.world.opsTitle'), html`<div class="proc" data-proc style="--k:0">
        <div class="proc__line" aria-hidden="true"><span class="proc__fill"></span></div>
        <ol class="proc__steps">${ops.map((o, i) => html`<li class="proc__step" data-step="${i}"><span class="proc__node" aria-hidden="true"></span><span class="proc__n">${String(i + 1).padStart(2, '0')}</span><strong>${o.t}</strong><span>${o.b}</span></li>`)}</ol>
        <div class="proc__foot"><button class="btn btn--ghost btn--sm" type="button" data-replay>${t('p9.world.play')}</button><a class="link" href="#/organization">${t('p8.world.next')} ${icons.arrow}</a></div>
      </div>`)}`,
  }));
  add(mountShell(root));

  // concept reader: one pane visible, crossfade between them
  const tabs = [...root.querySelectorAll('.reader__tab')];
  const select = (b) => {
    const k = b.dataset.k;
    tabs.forEach((x) => { const on = x === b; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; });
    root.querySelectorAll('[data-pane]').forEach((p) => {
      const on = p.dataset.pane === k;
      if (on) { p.hidden = false; requestAnimationFrame(() => p.classList.add('is-on')); } else { p.classList.remove('is-on'); p.hidden = true; }
    });
  };
  add(delegate(root, 'click', '.reader__tab', (e, b) => select(b)));
  add(delegate(root, 'keydown', '.reader__tab', (e, b) => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return;
    e.preventDefault(); const n = tabs[(tabs.indexOf(b) + d + tabs.length) % tabs.length]; n.focus(); select(n);
  }));
  add(delegate(root, 'click', '[data-core]', (e, c) => {
    const r = c.closest('[data-rift]'); r.classList.remove('is-flare'); void r.offsetWidth; r.classList.add('is-flare'); burstAt(c, { size: 'sm' });
  }));

  // procedure: plays once when it comes into view, step by step
  const proc = root.querySelector('[data-proc]');
  const steps = [...proc.querySelectorAll('[data-step]')];
  let timers = [];
  const play = () => {
    timers.forEach(clearTimeout); timers = [];
    steps.forEach((s) => s.classList.remove('is-on')); proc.style.setProperty('--k', 0);
    steps.forEach((s, i) => timers.push(setTimeout(() => {
      s.classList.add('is-on'); proc.style.setProperty('--k', i / (steps.length - 1));
      if (i === 2) burstAt(s.querySelector('.proc__node'), { size: 'sm' });
    }, 250 + i * 650)));
  };
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { play(); io.disconnect(); } }, { threshold: 0.5 });
  io.observe(proc);
  add(() => { io.disconnect(); timers.forEach(clearTimeout); });
  add(delegate(root, 'click', '[data-replay]', play));
  add(pauseOffscreen(root.querySelectorAll('[data-loop]')));
  return () => add.run();
}
