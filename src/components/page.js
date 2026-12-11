/**
 * Inner-page console (v9). Every page except home sits in the same frame: a sticky rail on the
 * left (page number, vertical name, section index with scroll-spy) and the working area on the
 * right. One entrance per page: the title rises while a scan line crosses the header.
 */
import { html } from '../utils/dom.js';
import { t } from '../i18n/index.js';
import { insignia } from './icons.js';

export function shell({ num = '', eyebrow, title, lead = '', sections = [], cls = '', style = '', headExtra = '', mark = '', body }) {
  return html`<div class="cx ${cls}" style="${style}">
    <aside class="cx__rail">
      <span class="cx__num" aria-hidden="true">${num}</span>
      <span class="cx__vt" aria-hidden="true">${eyebrow}</span>
      ${sections.length ? html`<nav class="cx__toc" aria-label="${t('p9.rail')}"><p class="label">${t('p9.rail')}</p><ol>${sections.map((s, i) => html`
        <li><button type="button" data-toc="${s.id}"><span>${String(i + 1).padStart(2, '0')}</span>${s.label}</button></li>`)}</ol></nav>` : ''}
    </aside>
    <div class="cx__main">
      <header class="cxh" data-cxh>
        ${mark ? html`<span class="cxh__mark" aria-hidden="true">${mark}</span>` : ''}
        <p class="cxh__path"><span>${t('p9.path')}</span><i aria-hidden="true"></i><span>${num ? `${num} · ` : ''}${eyebrow}</span></p>
        <h1 class="cxh__title" data-rgb-title><span>${title}</span></h1>
        ${lead ? html`<p class="cxh__lead">${lead}</p>` : ''}
        ${headExtra}
        <span class="cxh__scan" aria-hidden="true"></span>
      </header>
      ${body}
    </div>
  </div>`;
}

/** A numbered section inside the console. */
export const sec = (id, n, label, inner, cls = '') => html`<section class="cxs ${cls}" id="sec-${id}" data-sec="${id}" aria-labelledby="sec-${id}-h">
  <h2 class="cxs__h" id="sec-${id}-h"><span class="cxs__n">${String(n).padStart(2, '0')}</span><span>${label}</span><i aria-hidden="true"></i></h2>
  ${inner}
</section>`;

/** Scroll-spy + rail buttons. Returns a cleanup. */
export function mountShell(root) {
  const btns = [...root.querySelectorAll('[data-toc]')];
  const secs = [...root.querySelectorAll('[data-sec]')];
  const onClick = (e) => {
    const b = e.target.closest('[data-toc]'); if (!b) return;
    root.querySelector(`#sec-${b.dataset.toc}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };
  root.addEventListener('click', onClick);
  let io;
  if (secs.length) {
    const seen = new Map();
    io = new IntersectionObserver((es) => {
      es.forEach((e) => seen.set(e.target.dataset.sec, e.isIntersecting));
      const on = secs.find((s) => seen.get(s.dataset.sec))?.dataset.sec;
      if (on) btns.forEach((b) => b.classList.toggle('is-on', b.dataset.toc === on));
    }, { rootMargin: '-35% 0px -55% 0px' });
    secs.forEach((s) => io.observe(s));
  }
  requestAnimationFrame(() => root.querySelector('[data-cxh]')?.classList.add('is-in'));
  return () => { root.removeEventListener('click', onClick); io?.disconnect(); };
}

/** Compact header for pages outside the console (profile lock etc.). Same look as the console head. */
export function pageHead({ num = '', eyebrow, title, lead = '', side = '' }) {
  return html`<header class="cxh cxh--solo is-in"><div class="container cxh__solo">
    <div><p class="cxh__path"><span>${t('p9.path')}</span><i aria-hidden="true"></i><span>${num ? `${num} · ` : ''}${eyebrow}</span></p>
    <h1 class="cxh__title" data-rgb-title><span>${title}</span></h1>
    ${lead ? html`<p class="cxh__lead">${lead}</p>` : ''}</div>
    ${side ? html`<div class="cxh__side">${side}</div>` : ''}
  </div></header>`;
}

export const redacted = (w = 64, label = '') => html`<span class="redact" style="--w:${w}%">${label ? html`<span class="sr-only">${label}</span>` : ''}</span>`;

export const bigMark = (glyph) => insignia({ glyph, title: '', strokeWidth: 0.7 });
