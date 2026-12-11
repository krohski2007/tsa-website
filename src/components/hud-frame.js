/**
 * HUD frame (STYLE-RULE §4): a fixed, aria-hidden layer that holds the detail at the edges of
 * the viewport on every page, so the content in the middle can breathe.
 *   corners  — four brackets with node squares;
 *   left     — section counter (02 / 06) and the current section's title, set vertically;
 *   right    — scroll rail with a moving node and a percentage;
 *   bottom-right — the page's sector code.
 * Updates on route change and scroll. Moves only with transform; nothing loops.
 */
import { html } from '../utils/dom.js';
import { nav } from '../data/content.js';
import { pixels } from '../gfx/index.js';
import { effectsOn } from '../state/prefs.js';

const pad = (n) => String(n).padStart(2, '0');
const still = () => !effectsOn() || matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initHud() {
  const el = document.createElement('div');
  el.className = 'hud';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = String(html`
    <i class="hud__c hud__c--tl"></i><i class="hud__c hud__c--tr"></i><i class="hud__c hud__c--bl"></i><i class="hud__c hud__c--br"></i>
    <div class="hud__left"><span class="hud__count"><b data-hud-n>01</b> / <span data-hud-total>01</span></span><i class="hud__rule"></i><span class="hud__label" data-hud-label></span></div>
    <div class="hud__right"><span class="hud__pct" data-hud-pct>000%</span><span class="hud__rail"><i class="hud__fill" data-hud-fill></i><span class="hud__track" data-hud-track><i class="hud__node"></i></span></span></div>
    <div class="hud__code"><span data-hud-code>TSA // ATRIUM</span></div>
    <span class="hud__px">${pixels('hud', 4)}</span>`);
  document.body.appendChild(el);

  const $ = (k) => el.querySelector(`[data-hud-${k}]`);
  let sections = [];
  let io = null;
  let at = -1;

  const show = (i) => {
    if (i === at || !sections[i]) return;
    at = i;
    const s = sections[i];
    const head = document.getElementById(s.getAttribute('aria-labelledby'));
    $('n').textContent = pad(i + 1);
    $('label').textContent = (head?.textContent || '').trim().replace(/\s+/g, ' ').replace(/^\d+\s*/, '');
    if (!still()) $('label').animate([{ opacity: 0, transform: 'translateX(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  };

  let raf = 0;
  const onScroll = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
      $('fill').style.transform = `scaleY(${p.toFixed(4)})`;
      $('track').style.transform = `translateY(${(p * 100).toFixed(2)}%)`;
      $('pct').textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });

  /** Call after each route has rendered. */
  function route(navId) {
    const item = nav.find((n) => n.id === navId);
    const code = item ? item.code : 'NULLUS';
    $('code').textContent = `TSA // ${code}`;
    io?.disconnect();
    sections = [...document.querySelectorAll('#main section[aria-labelledby]')].filter((s) => !s.parentElement.closest('section[aria-labelledby]'));
    $('total').textContent = pad(Math.max(1, sections.length));
    at = -1;
    if (!sections.length) { $('n').textContent = '01'; $('label').textContent = code; }
    else {
      show(0);
      // the section that crosses the middle of the screen is the current one
      io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) show(sections.indexOf(e.target)); }), { rootMargin: '-48% 0px -48% 0px' });
      sections.forEach((s) => io.observe(s));
    }
    onScroll();
  }
  return { route };
}
