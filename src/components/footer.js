import { html, delegate } from '../utils/dom.js';
import { insignia } from './icons.js';
import { site, nav } from '../data/content.js';
import { recruitmentCTA } from '../state/cta.js';
import { sessionStore } from '../state/session.js';
import { applicationStore } from '../state/application.js';
import { prefsStore, effectsOn } from '../state/prefs.js';
import { t, onLangChange } from '../i18n/index.js';
import { langSwitch } from './navigation.js';
import { live } from '../services/live.js';
import { ornaments } from '../gfx/winter.js';
import { pauseOffscreen } from '../effects/motion.js';
import { redact, mountRedact } from '../gfx/redact.js';

/** Footer: always the deep night colour, in both themes. States the demo status plainly. */
export function initFooter() {
  const root = document.getElementById('footer');
  // The footer persists across routes. Pause the swinging SVG even when its contents are redrawn.
  pauseOffscreen([root]);
  let unredact = null; // the creed is a sealed line (gfx/redact.js); its glitch restarts with each redraw
  const draw = () => {
    unredact?.();
    const cta = recruitmentCTA();
    const agency = nav.filter((n) => !['apply', 'status', 'profile'].includes(n.id));
    root.innerHTML = String(html`
      <div class="container">
        ${ornaments()}
        <div class="footer__top">
          <div class="footer__crest">${insignia({ title: t('a11y.insignia') })}<strong>${site.fullName}</strong><p>${redact(t('nav.creed'), { seed: 'creed' })}</p></div>
          <nav class="footer__col" aria-label="${t('footer.agency')}"><h2>${t('footer.agency')}</h2>${agency.map((n) => html`<a href="${n.href}">${t(n.key)}</a>`)}</nav>
          <div class="footer__col"><h2>${t('nav.recruitment')}</h2>
            <a href="${cta.href}" data-cta="${cta.action}">${t(cta.key)}</a><a href="#/status">${t('nav.status')}</a><a href="#/profile">${t('nav.agentProfile')}</a>
            <div class="footer__tools">${langSwitch()}<button type="button" class="switch" role="switch" aria-checked="${String(effectsOn())}" data-fx><span class="switch__track" aria-hidden="true"></span><span>${t('nav.effects')}</span></button></div>
            ${live ? '' : html`<button type="button" data-demo-open>${t('demo.open')}</button>`}
          </div>
        </div>
        <div class="footer__bottom">${live ? '' : html`<span>${t('footer.demoNotice')}</span>`}<span class="mono">© ${new Date().getFullYear()} ${site.universe} · ${site.version}</span></div>
      </div>`);
    unredact = mountRedact(root);
  };
  draw();
  [sessionStore, applicationStore, prefsStore].forEach((s) => s.subscribe(draw));
  onLangChange(draw);
  delegate(root, 'click', '[data-top]', (e) => { e.preventDefault(); window.scrollTo({ top: 0 }); });
}
