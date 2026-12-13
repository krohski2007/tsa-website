/** 05 TIMELINE (v9): a horizontal reel of parts. Drag, scroll or use the arrows; a bar shows where you are. */
import { html, render, delegate, disposer } from '../utils/dom.js';
import { t, L } from '../i18n/index.js';
import { icons } from '../components/icons.js';
import { shell, sec, mountShell } from '../components/page.js';
import { getMilestones, isSampleProgress } from '../services/hub.js';

export default function timelinePage(root, { setTitle }) {
  setTitle(t('nav.timeline'));
  const add = disposer();
  const milestones = getMilestones();
  const reached = milestones.filter((m) => m.state !== 'next').length;
  const live = Math.max(0, milestones.findIndex((m) => m.state === 'live'));
  render(root, shell({
    num: '05', eyebrow: t('p8.head.timeline'), title: t('p8.tl.title'), lead: t('p8.tl.lead'),
    headExtra: html`<div class="tlhead"><p class="label">${t('p8.tl.progress', { n: reached, total: milestones.length })}</p>
      <ul class="tlhead__legend">${['done', 'live', 'next'].map((k) => html`<li class="is-${k}"><i aria-hidden="true"></i>${t(`p8.tl.states.${k}`)}</li>`)}</ul></div>`,
    body: html`${sec('reel', 1, t('p9.tl.reel'), html`
      <div class="reel" data-reel tabindex="0" aria-label="${t('p9.tl.reel')} — ${t('p9.scroll')}">
        <ol class="reel__track">${milestones.map((m, i) => html`<li class="chap is-${m.state}" ${m.state === 'live' ? html`aria-current="step"` : ''} data-chap>
          <span class="chap__rail" aria-hidden="true"><i></i></span>
          <span class="chap__big" aria-hidden="true">${String(i).padStart(2, '0')}</span>
          <div class="chap__body"><p class="label chap__state">${t('p9.tl.chapter')} ${String(i).padStart(2, '0')} · ${t(`p8.tl.states.${m.state}`)}</p><h3>${L(m.name)}</h3><p>${L(m.text)}</p></div>
        </li>`)}</ol>
      </div>
      <div class="reel__ctl"><span class="reel__meter" aria-hidden="true"><span data-meter></span></span>
        <button class="icon-btn reel__btn" type="button" data-step="-1" aria-label="${t('p9.prev')}">${icons.arrowLeft}</button>
        <button class="icon-btn reel__btn" type="button" data-step="1" aria-label="${t('p9.next')}">${icons.arrow}</button></div>
      ${isSampleProgress() ? html`<p class="sample-note">${t('p8.tl.sample')}</p>` : ''}`)}`,
  }));
  add(mountShell(root));

  const reel = root.querySelector('[data-reel]');
  const meter = root.querySelector('[data-meter]');
  const chaps = [...reel.querySelectorAll('[data-chap]')];
  let raf = 0;
  const upd = () => { raf = 0; const max = reel.scrollWidth - reel.clientWidth; meter.style.transform = `scaleX(${max > 0 ? Math.max(0.04, reel.scrollLeft / max) : 1})`; };
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(upd); };
  reel.addEventListener('scroll', onScroll, { passive: true });
  add(() => { reel.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); });
  const go = (i) => { const c = chaps[Math.max(0, Math.min(chaps.length - 1, i))]; reel.scrollTo({ left: c.offsetLeft - reel.offsetLeft - 0, behavior: 'smooth' }); };
  const cur = () => chaps.reduce((b, c, i) => (Math.abs(c.offsetLeft - reel.offsetLeft - reel.scrollLeft) < Math.abs(chaps[b].offsetLeft - reel.offsetLeft - reel.scrollLeft) ? i : b), 0);
  add(delegate(root, 'click', '[data-step]', (e, b) => go(cur() + Number(b.dataset.step))));
  reel.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(cur() + d); } });

  // drag to scroll with a mouse (touch already scrolls natively)
  let down = null;
  const pd = (e) => { if (e.pointerType !== 'mouse' || e.button) return; down = { x: e.clientX, s: reel.scrollLeft, moved: false }; reel.classList.add('is-drag'); };
  const pm = (e) => { if (!down) return; const dx = e.clientX - down.x; if (Math.abs(dx) > 4) down.moved = true; reel.scrollLeft = down.s - dx; };
  const pu = () => { if (!down) return; reel.classList.remove('is-drag'); if (down.moved) go(cur()); down = null; };
  reel.addEventListener('pointerdown', pd); addEventListener('pointermove', pm); addEventListener('pointerup', pu);
  add(() => { reel.removeEventListener('pointerdown', pd); removeEventListener('pointermove', pm); removeEventListener('pointerup', pu); });

  requestAnimationFrame(() => { if (live) reel.scrollLeft = chaps[live].offsetLeft - reel.offsetLeft - 40; upd(); });
  return () => add.run();
}
