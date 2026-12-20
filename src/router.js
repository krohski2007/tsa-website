/**
 * Hash router with lazy-loaded pages. Hash routing keeps the prototype deployable on
 * any static host; switching to history routing only touches this file.
 *
 * Page contract: export default async function page(root, ctx) → optional cleanup().
 * ctx = { params, query, setTitle(text) }
 */
import { cover, reveal } from './components/page-transition.js';
import { setActive } from './components/navigation.js';
import { delegate } from './utils/dom.js';
import { t, onLangChange } from './i18n/index.js';
import { nav } from './data/content.js';

const sealedRoutes = new Set(nav.filter((item) => item.sealed).map((item) => item.id));

const routes = [
  { path: '/', nav: 'home', load: () => import('./pages/home.js') },
  { path: '/world', nav: 'world', load: () => import('./pages/world.js') },
  { path: '/organization', nav: 'organization', load: () => import('./pages/organization.js') },
  { path: '/divisions', nav: 'divisions', load: () => import('./pages/divisions.js') },
  { path: '/divisions/:id', nav: 'divisions', load: () => import('./pages/division.js') },
  { path: '/timeline', nav: 'timeline', load: () => import('./pages/timeline.js') },
  { path: '/apply', nav: 'apply', load: () => import('./pages/recruitment/apply.js') },
  { path: '/devlog', nav: 'devlog', load: () => import('./pages/devlog.js') },
  { path: '/status', nav: 'status', load: () => import('./pages/recruitment/status.js') },
  { path: '/profile', nav: 'profile', load: () => import('./pages/agent-profile.js') },
  { path: '/profile/:id', nav: 'divisions', load: () => import('./pages/agent-profile.js') },
  { path: '/admin', nav: 'admin', load: () => import('./pages/admin/hub.js') },
];

function match(path) {
  const parts = path.split('/').filter(Boolean);
  for (const r of routes) {
    const rp = r.path.split('/').filter(Boolean);
    if (rp.length !== parts.length) continue;
    const params = {};
    const ok = rp.every((seg, i) => {
      if (seg.startsWith(':')) { try { params[seg.slice(1)] = decodeURIComponent(parts[i]); return true; } catch { return false; } }
      return seg === parts[i];
    });
    if (ok) return { route: r, params };
  }
  return null;
}

function parse() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = h.split('?');
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(qs)), key: h };
}

export function startRouter({ onRoute } = {}) {
  const main = document.getElementById('main');
  let cleanup = null;
  let lastPath = null;
  let token = 0;

  async function go() {
    const { path, query } = parse();
    const my = ++token;
    const samePage = path === lastPath;
    const m = match(path);
    const loader = m
      ? (sealedRoutes.has(m.route.nav) ? () => import('./pages/route-sealed.js') : m.route.load)
      : () => import('./pages/not-found.js');
    const modP = loader();
    if (!samePage && lastPath !== null) await cover(m?.route.nav);
    let mod;
    try { mod = await modP; } catch (e) { console.error(e); mod = await import('./pages/not-found.js'); }
    if (my !== token) return; // a newer navigation won
    try { cleanup?.(); } catch (e) { console.warn(e); }
    cleanup = null;
    const root = document.createElement('div');
    root.className = 'page';
    main.replaceChildren(root);
    const navId = m?.route.nav ?? 'none';
    document.body.dataset.route = navId;
    setActive(navId);
    const ctx = {
      params: m?.params ?? {},
      navId: m?.route.nav,
      query,
      setTitle: (title) => { document.title = title ? `${title} — TSA` : t('site.documentTitle'); },
    };
    ctx.setTitle('');
    if (!samePage) window.scrollTo({ top: 0, behavior: 'instant' }); // before painting, so the new page never flashes mid-scroll
    const result = await mod.default(root, ctx);
    if (my !== token) { result?.(); return; }
    cleanup = typeof result === 'function' ? result : null;
    if (!samePage) {
      main.focus({ preventScroll: true });
      reveal(root);
    }
    lastPath = path;
    onRoute?.(navId);
  }

  // In-page anchors (#section) must not break hash routing: scroll instead.
  delegate(document, 'click', 'a[href^="#"]:not([href^="#/"])', (e, a) => {
    const id = a.getAttribute('href').slice(1);
    if (!id || id === 'top') return;
    const t = document.getElementById(id);
    if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ block: 'start' });
    if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
    t.focus({ preventScroll: true });
  });

  window.addEventListener('hashchange', go);
  // Language switch: re-render the current page in place (no reload, no transition).
  onLangChange(() => go());
  if (!location.hash) { try { history.replaceState(null, '', '#/'); } catch { /* sandboxed */ } }
  go();
  // v3.9: warm every page module while idle so later navigations never wait on the network
  // (matters most when served unbundled, e.g. Live Server).
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1));
  setTimeout(() => idle(() => [...new Set(routes.filter((r) => !sealedRoutes.has(r.nav)).map((r) => r.load))].reduce((p, load) => p.then(() => load().catch(() => {})).then(() => new Promise((ok) => setTimeout(ok, 60))), Promise.resolve()), { timeout: 4000 }), 3000);
}
