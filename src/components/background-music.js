import { html, delegate } from '../utils/dom.js';
import { asset } from '../utils/asset.js';
import { t } from '../i18n/index.js';

const key = 'tsa.music';
const tracks = [1, 2, 3, 4, 5];
let enabled = true;
try { enabled = localStorage.getItem(key) !== 'off'; } catch { /* Storage is optional. */ }

export function musicButton() {
  return html`<div class="music-controls">
  <button class="music-btn" type="button" data-music-toggle aria-pressed="${String(enabled)}" aria-label="${t('nav.music')}" title="${t('nav.music')}">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 9h4l5-4v14l-5-4H3z"/>
      <path class="music-btn__on" d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>
      <path class="music-btn__off" d="m16 9 5 6m0-6-5 6"/>
    </svg>
  </button>
  <button class="music-btn music-btn--next" type="button" data-music-next aria-label="${t('nav.nextTrack')}" title="${t('nav.nextTrack')}">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d="m6 5 11 7-11 7zM19 5v14"/>
    </svg>
  </button>
  </div>`;
}

export function initBackgroundMusic() {
  const audio = new Audio();
  audio.preload = 'none';
  audio.volume = 0.05;
  const failed = new Set();
  let index = 0;

  const play = () => {
    if (!enabled || failed.size === tracks.length) return;
    if (!audio.hasAttribute('src')) audio.src = asset(`assets/music/track-${tracks[index]}.mp3`);
    // A gesture can retry when the browser blocks the initial autoplay attempt.
    audio.play().catch(() => {});
  };

  const next = () => {
    if (failed.size === tracks.length) return;
    do { index = (index + 1) % tracks.length; } while (failed.has(index));
    audio.removeAttribute('src');
    play();
  };

  audio.addEventListener('ended', next);
  audio.addEventListener('error', () => { failed.add(index); next(); });
  const tryAfterGesture = (event) => {
    if (event.isTrusted && audio.paused && !event.target.closest?.('.music-controls')) play();
  };
  document.addEventListener('click', tryAfterGesture, true);
  document.addEventListener('keydown', tryAfterGesture, true);

  delegate(document, 'click', '[data-music-toggle]', (_, button) => {
    enabled = !enabled;
    button.setAttribute('aria-pressed', String(enabled));
    try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch { /* Storage is optional. */ }
    if (enabled) play();
    else audio.pause();
  });
  delegate(document, 'click', '[data-music-next]', next);
  play();
}
