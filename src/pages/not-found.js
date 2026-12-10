import { html, render } from '../utils/dom.js';
import { t } from '../i18n/index.js';
import { icons, insignia } from '../components/icons.js';

export default function notFound(root, { setTitle }) {
  setTitle(t('notFound.title'));
  render(root, html`<section class="building"><div class="container building__inner">
    <span class="building__mark" aria-hidden="true">${insignia({ title: '', strokeWidth: 1 })}</span>
    <p class="label">${t('notFound.eyebrow')}</p>
    <h1 class="t-page" data-rgb-title>${t('notFound.title')}</h1>
    <p class="t-lead">${t('notFound.body')}</p>
    <div><a class="btn btn--ghost" href="#/">${t('notFound.back')} ${icons.arrow}</a></div>
  </div></section>`);
}
