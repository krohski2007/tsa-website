import { html, render } from '../utils/dom.js';
import { t } from '../i18n/index.js';
import { nav } from '../data/content.js';
import { icons } from '../components/icons.js';
import { winterPost } from '../gfx/winter-post.js';
import { ornaments } from '../gfx/winter.js';

export default function routeSealed(root, { navId, setTitle }) {
  const title = t(nav.find((item) => item.id === navId).key);
  setTitle(title);
  render(root, html`<section class="building"><div class="container building__inner">
    ${ornaments()}
    ${winterPost()}
    <span class="building__mark" aria-hidden="true">${icons.lock}</span>
    <h1 class="t-page">${title}</h1>
    <p class="t-lead">${t('nav.sealedDesc')}</p>
    <div><a class="btn btn--ghost" href="#/">${t('notFound.back')} ${icons.arrow}</a></div>
  </div></section>`);
}
