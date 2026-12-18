/**
 * TSA portal entry (v8). Boot order: shell (nav, footer) → effects → router.
 */
import './utils/fonts.js'; // first: declares @font-face via asset()
import { applyStatic, t } from './i18n/index.js'; // must load first: sets <html lang>
import { initSprites } from './effects/burst.js';
import { initClickPrism } from './effects/click-prism.js';
import { probePerformance } from './state/perf.js';
import { initLockedHover } from './effects/locked.js';
import { initNavigation, bindCTA } from './components/navigation.js';
import { initFooter } from './components/footer.js';
import { initHud } from './components/hud-frame.js';
import { initDemoPanel } from './components/demo-panel.js'; // DEMO — remove with backend
import { startRouter } from './router.js';
import { effectsOn } from './state/prefs.js';
import { initBackgroundMusic } from './components/background-music.js';
import { live, restoreLiveSession, watchLiveReviews, watchLiveRole } from './services/live.js';
import { toast } from './components/modal.js';
import { loadProgress } from './services/hub.js';
import { setPresenceSection, refreshPresence } from './services/presence.js';
import { initNoticeBar } from './components/notice-bar.js';
import { initNetDock } from './components/net-dock.js';
import { initTopoField } from './components/topo-field.js';
import { initSnow } from './gfx/winter.js';
import { sessionStore } from './state/session.js';

document.documentElement.classList.toggle('fx-off', !effectsOn());
document.documentElement.classList.add('js');

initTopoField();
initSnow();
const nav = initNavigation();
initBackgroundMusic();
initFooter();
const hud = initHud();
if (!live) initDemoPanel();
bindCTA();
initSprites();
initClickPrism();
initLockedHover();
applyStatic();

Promise.all([restoreLiveSession(), loadProgress()]).then(() => {
  const [path, query] = location.hash.split('?');
  const params = new URLSearchParams(query);
  const signInError = params.get('oauth');
  if (live && ['cancelled', 'failed', 'expired'].includes(signInError)) {
    params.delete('oauth');
    history.replaceState(history.state, '', params.size ? `${path}?${params}` : path);
    toast(t(`login.oauth.${signInError}`));
  }
  initNoticeBar();
  initNetDock();
  // everyone with the site open shows on the home page's network board (and admins in the hub)
  sessionStore.subscribe(refreshPresence);
  startRouter({ onRoute: (id) => {
    document.documentElement.classList.remove('is-booting');
    setPresenceSection(id);
    nav.refreshBar();
    hud.route(id);
  } });
  probePerformance();
  watchLiveRole();
  watchLiveReviews(({ status }) => {
    if (document.body.dataset.route === 'status') window.dispatchEvent(new HashChangeEvent('hashchange'));
    else toast(t('status.reviewNotice', { status: t(`status.${status}.label`) }));
  });
});
