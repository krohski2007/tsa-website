/**
 * Background music: one topbar button that opens a small player panel (play/pause, previous/next, seek,
 * volume, the full track list). Admins can also add their own files; those stay in this browser
 * (IndexedDB, see services/my-music.js) and are never uploaded.
 * The topbar is re-rendered on theme and language changes, so the panel lives in <body> and the
 * button reads its state from this module every time it is drawn.
 */
import { html, raw } from '../utils/dom.js';
import { asset } from '../utils/asset.js';
import { t, onLangChange } from '../i18n/index.js';
import { icons } from './icons.js';
import { webTracks } from '../data/music.js';
import { canReviewApplications } from '../state/admin-access.js';
import { myTracks, addMyTrack, deleteMyTrack, MY_MUSIC_MAX_BYTES } from '../services/my-music.js';
import { brackets, orbit, scramble } from '../gfx/index.js';
import { effectsOn } from '../state/prefs.js';

/** No decorative motion: effects toggle off, reduced motion, or a slow device. */
const calm = () => !effectsOn() || document.documentElement.classList.contains('perf-lite');
const BARS = 28;

const KEY = 'tsa.music';
const VOLUME_KEY = 'tsa.music.volume';
const MUTE_KEY = 'tsa.music.muted';
const TRACK_KEY = 'tsa.music.track';

const read = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* Storage is optional. */ } };
const clamp = (n) => (Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 22);
/** Slider position to loudness on a square curve, so the low end has room: 22 on the slider is about 5%. */
const gain = (level) => (level / 100) ** 2;
const pad = (n) => String(n).padStart(2, '0');
const clock = (s) => (Number.isFinite(s) && s > 0 ? `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}` : '0:00');

const svg = (body) => raw(`<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`);
const glyph = {
  play: svg('<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>'),
  pause: svg('<path d="M8 5v14M16 5v14" stroke-width="3"/>'),
  prev: svg('<path d="M18 6v12L9 12zM6 6v12" fill="currentColor"/>'),
  next: svg('<path d="M6 6v12l9-6zM18 6v12" fill="currentColor"/>'),
  sound: svg('<path d="M4 9h3l5-4v14l-5-4H4z"/><path d="M16 9.5a3.5 3.5 0 0 1 0 5M18.5 7a7 7 0 0 1 0 10"/>'),
  muted: svg('<path d="M4 9h3l5-4v14l-5-4H4z"/><path d="m16 10 5 5m0-5-5 5"/>'),
  list: svg('<path d="M4 7h11M4 12h11M4 17h7M18 15v5M18 15l3-1"/>'),
  chevron: svg('<path d="m7 10 5 5 5-5"/>'),
};

let enabled = read(KEY, 'on') !== 'off';
let level = clamp(Number(read(VOLUME_KEY, 22)));
let muted = read(MUTE_KEY, '') === '1';
let currentId = read(TRACK_KEY, webTracks[0].id);
let loadedId = null;
let playing = false;
let mine = [];
let mineLoaded = false;
let objectUrl = null;
let listOpen = false;
let seeking = false;
let audio;
let panel;
const failed = new Set();

const isAdmin = () => canReviewApplications();
const queue = () => [...webTracks.map((track) => ({ ...track, source: 'web' })), ...(isAdmin() ? mine.map((track) => ({ ...track, source: 'mine' })) : [])];
const current = () => { const list = queue(); return list.find((track) => track.id === currentId) || list[0]; };
let opened = false;
const isOpen = () => opened;

/** The topbar button: an equaliser that moves while music plays, with a slash when music is off. */
export function musicButton() {
  return html`<button class="music-btn ${stateClass()}" type="button" data-music-open aria-haspopup="dialog" aria-expanded="${String(isOpen())}" aria-controls="music-panel" aria-label="${buttonLabel()}" title="${buttonLabel()}">
    <span class="music-btn__eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
    <i class="music-btn__bar" aria-hidden="true" style="transform:scaleX(${progress()})"></i>
  </button>`;
}
const progress = () => (audio && Number.isFinite(audio.duration) && audio.duration > 0 ? (audio.currentTime / audio.duration).toFixed(4) : 0);
const stateClass = () => (playing ? 'is-playing' : enabled ? 'is-ready' : 'is-off');
const buttonLabel = () => t('music.button', { title: current()?.title || '', state: t(playing ? 'music.playing' : 'music.paused') });

function syncButtons() {
  for (const button of document.querySelectorAll('[data-music-open]')) {
    button.classList.remove('is-playing', 'is-ready', 'is-off');
    button.classList.add(stateClass());
    button.setAttribute('aria-expanded', String(isOpen()));
    button.setAttribute('aria-label', buttonLabel());
    button.title = buttonLabel();
  }
  syncBar();
}
/** The thin progress line under the topbar button. */
function syncBar() {
  for (const bar of document.querySelectorAll('.music-btn__bar')) bar.style.transform = `scaleX(${progress()})`;
}

/* ---------- spectrum: real frequencies where the browser allows it, a soft imitation otherwise ---------- */
let context;
let analyser;
let bins;
let frame = 0;
const finePointer = () => matchMedia('(pointer: fine)').matches;
/** Routes the music through an analyser. Only after a click (audio contexts need one), never on touch devices,
 *  where a suspended context would silence the music. */
function listen() {
  if (analyser || calm() || !finePointer()) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  try {
    context = new Ctx();
    const source = context.createMediaElementSource(audio);
    analyser = context.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.78;
    source.connect(analyser);
    analyser.connect(context.destination);
    bins = new Uint8Array(analyser.frequencyBinCount);
    fitAnalyser();
  } catch { analyser = null; }
}
const wake = () => { if (context?.state === 'suspended') context.resume().catch(() => {}); };

function animateSpectrum() {
  cancelAnimationFrame(frame);
  const bars = panel && [...panel.querySelectorAll('.mplayer__viz i')];
  panel?.classList.toggle('is-live', !!analyser && playing && !calm());
  if (!bars?.length || !analyser || !playing || calm() || !isOpen()) return;
  const draw = () => {
    analyser.getByteFrequencyData(bins);
    for (let i = 0; i < bars.length; i++) {
      // Bars follow a log-like spread over the lower ~60% of the spectrum (where music lives); higher bars get a
      // small lift because those frequencies are naturally quieter.
      const k = i / (bars.length - 1);
      const v = (bins[Math.min(bins.length - 1, 1 + Math.floor(k ** 1.6 * bins.length * 0.6))] / 255) * (0.85 + k * 0.6);
      bars[i].style.transform = `scaleY(${Math.min(1, Math.max(0.06, v ** 1.6)).toFixed(3)})`;
    }
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
}

/* ---------- playback ---------- */
function load(track) {
  if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; }
  if (track.source === 'mine') audio.src = objectUrl = URL.createObjectURL(track.blob);
  else audio.src = asset(track.file);
  loadedId = currentId = track.id;
  write(TRACK_KEY, track.id);
}

function play() {
  const track = current();
  if (!enabled || !track || failed.size >= queue().length) return;
  if (loadedId !== track.id) load(track);
  wake();
  // The browser may block this until the first click or key press; tryAfterGesture retries then.
  audio.play().catch(() => {});
}

function choose(id) {
  const track = queue().find((item) => item.id === id);
  if (!track) return;
  failed.delete(id);
  enabled = true;
  write(KEY, 'on');
  load(track);
  play();
  sync();
}

function step(direction) {
  const list = queue();
  if (!list.length || failed.size >= list.length) return;
  let i = Math.max(0, list.findIndex((track) => track.id === current().id));
  do { i = (i + direction + list.length) % list.length; } while (failed.has(list[i].id));
  enabled = true;
  write(KEY, 'on');
  load(list[i]);
  play();
  sync();
}

function toggle() {
  if (!audio.paused) {
    enabled = false;
    audio.pause();
  } else {
    enabled = true;
    play();
  }
  write(KEY, enabled ? 'on' : 'off');
  sync();
}

function applyVolume() {
  audio.volume = gain(level);
  audio.muted = muted;
  fitAnalyser();
}
/** The analyser hears the music after the volume, so a quiet setting would flatten the bars.
 *  Shift its decibel window by the same amount the volume takes away. */
function fitAnalyser() {
  if (!analyser) return;
  const offset = 20 * Math.log10(Math.max(gain(level), 0.0005));
  const min = -92 + offset;
  const max = -22 + offset;
  // min must stay below max at every step, so the order depends on the direction of the move.
  if (max > analyser.maxDecibels) { analyser.maxDecibels = max; analyser.minDecibels = min; }
  else { analyser.minDecibels = min; analyser.maxDecibels = max; }
}

/* ---------- panel ---------- */
function trackRow(track, n, active) {
  return html`<li class="mplayer__row" style="--i:${n}">
    <button type="button" class="mplayer__track" data-m-pick="${track.id}" aria-current="${active ? 'true' : 'false'}">
      <span class="mplayer__n mono">${pad(n)}</span><span class="mplayer__name">${track.title}</span>
      <span class="mplayer__live" aria-hidden="true"><i></i><i></i><i></i></span>
    </button>
    ${track.source === 'mine' ? html`<button type="button" class="mplayer__del" data-m-delete="${track.id}" aria-label="${t('music.remove', { title: track.title })}" title="${t('music.remove', { title: track.title })}">${icons.trash}</button>` : ''}
  </li>`;
}

function listMarkup() {
  const cur = current();
  const mineList = queue().filter((track) => track.source === 'mine');
  return html`
    <p class="mplayer__group label">${t('music.webGroup')}</p>
    <ol class="mplayer__tracks">${webTracks.map((track, i) => trackRow({ ...track, source: 'web' }, i + 1, track.id === cur?.id))}</ol>
    ${isAdmin() ? html`<div class="mplayer__mine">
      <p class="mplayer__group label">${t('music.mineGroup')}</p>
      ${mineList.length ? html`<ol class="mplayer__tracks">${mineList.map((track, i) => trackRow(track, i + 1, track.id === cur?.id))}</ol>` : html`<p class="mplayer__empty">${t('music.mineEmpty')}</p>`}
      <label class="mplayer__add">${icons.plus}<span>${t('music.add')}</span><input type="file" accept="audio/*" multiple data-m-add class="sr-only" /></label>
      <p class="mplayer__hint">${t('music.mineHint')}</p>
    </div>` : ''}`;
}

function renderPanel() {
  shownId = null;
  panel.innerHTML = String(html`
    <span class="mplayer__band" aria-hidden="true"></span>
    ${brackets({ size: 10 })}
    <header class="mplayer__head mplayer__in" style="--i:0">
      <span class="mplayer__tag mono">// ${t('music.title')}</span>
      <span class="mplayer__state mono"><i aria-hidden="true"></i><span data-m-state></span></span>
    </header>
    <div class="mplayer__now mplayer__in" style="--i:1">
      <div class="mplayer__art" aria-hidden="true">
        ${orbit({ rings: [[270, 270, 0, true], [290, 130, -24], [150, 285, 32]] })}
        <span class="mplayer__sweep"></span>
        <span class="mplayer__no" data-m-no></span>
      </div>
      <div class="mplayer__meta">
        <span class="mplayer__kicker mono" data-m-source></span>
        <strong class="mplayer__title" data-m-title></strong>
        <span class="mplayer__code mono"><span data-m-count></span><span data-m-length-code></span></span>
      </div>
    </div>
    <div class="mplayer__viz mplayer__in" style="--i:2" aria-hidden="true">${Array.from({ length: BARS }, (_, i) => html`<i style="--d:${(i * 37) % 11}"></i>`)}</div>
    <div class="mplayer__seek mplayer__in" style="--i:3">
      <input class="mplayer__range" type="range" min="0" max="1000" step="1" value="0" data-m-seek aria-label="${t('music.seek')}" />
      <span class="mplayer__time mono"><span data-m-at>0:00</span><span data-m-length>0:00</span></span>
    </div>
    <div class="mplayer__controls mplayer__in" style="--i:4">
      <button type="button" class="mplayer__btn mplayer__skip" data-m-prev aria-label="${t('music.prev')}" title="${t('music.prev')}">${glyph.prev}</button>
      <button type="button" class="mplayer__play" data-m-play><span class="mplayer__glyph is-play">${glyph.play}</span><span class="mplayer__glyph is-pause">${glyph.pause}</span></button>
      <button type="button" class="mplayer__btn mplayer__skip is-next" data-m-next aria-label="${t('music.next')}" title="${t('music.next')}">${glyph.next}</button>
    </div>
    <div class="mplayer__volume mplayer__in" style="--i:5">
      <button type="button" class="mplayer__btn mplayer__mute" data-m-mute><span class="mplayer__glyph is-sound">${glyph.sound}</span><span class="mplayer__glyph is-muted">${glyph.muted}</span></button>
      <input class="mplayer__range" type="range" min="0" max="100" step="1" data-m-volume aria-label="${t('music.volume')}" />
      <output class="mplayer__level mono" data-m-level></output>
    </div>
    <button type="button" class="mplayer__toggle mplayer__in" style="--i:6" data-m-list aria-expanded="${String(listOpen)}" aria-controls="music-list">${glyph.list}<span>${t('music.list')}</span><span class="mplayer__total mono" data-m-total></span><span class="mplayer__chev">${glyph.chevron}</span></button>
    <div class="mplayer__list" id="music-list" ${listOpen ? '' : html`hidden`}>${listMarkup()}</div>
    <p class="mplayer__note" role="status" data-m-note></p>`);
  sync();
}
let shownId = null;

function renderList() {
  const list = panel?.querySelector('#music-list');
  if (!list) return;
  const focused = document.activeElement?.matches?.('[data-m-add]') ? '[data-m-add]' : null;
  list.innerHTML = String(listMarkup());
  if (focused) list.querySelector(focused)?.focus();
  sync();
}

/** Writes the live state into the panel and the topbar button without rebuilding anything. */
function sync() {
  syncButtons();
  if (!isOpen()) return;
  const list = queue();
  const cur = current();
  const q = (selector) => panel.querySelector(selector);
  const index = list.findIndex((track) => track.id === cur?.id) + 1;
  q('[data-m-count]').textContent = `TRK ${pad(index)} / ${pad(list.length)}`;
  q('[data-m-no]').textContent = pad(index);
  q('[data-m-source]').textContent = t(cur?.source === 'mine' ? 'music.sourceMine' : 'music.sourceWeb');
  q('[data-m-total]').textContent = pad(list.length);
  q('[data-m-state]').textContent = t(playing ? 'music.playing' : 'music.paused');
  const title = q('[data-m-title]');
  if (shownId !== cur?.id) {
    // A new track: its title decodes into place, like the site's other HUD readouts.
    title.textContent = cur?.title || '—';
    title.title = title.textContent;
    if (shownId !== null && !calm()) {
      scramble(title, 520);
      title.animate([{ opacity: 0.4, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 360, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
    shownId = cur?.id;
  }
  const play = q('[data-m-play]');
  const label = t(playing ? 'music.pause' : 'music.play');
  play.classList.toggle('is-playing', playing);
  play.setAttribute('aria-label', label);
  play.title = label;
  const mute = q('[data-m-mute]');
  const quiet = muted || level === 0;
  mute.classList.toggle('is-quiet', quiet);
  mute.setAttribute('aria-pressed', String(muted));
  mute.setAttribute('aria-label', t(muted ? 'music.unmute' : 'music.mute'));
  mute.title = mute.getAttribute('aria-label');
  const volume = q('[data-m-volume]');
  volume.value = String(level);
  volume.style.setProperty('--fill', `${level}%`);
  volume.setAttribute('aria-valuetext', `${level}%`);
  q('[data-m-level]').textContent = `${level}%`;
  panel.classList.toggle('is-playing', playing);
  panel.querySelectorAll('[data-m-pick]').forEach((row) => row.setAttribute('aria-current', String(row.dataset.mPick === cur?.id)));
  tick();
  animateSpectrum();
}

function tick() {
  syncBar();
  if (!isOpen() || seeking) return;
  const duration = audio.duration;
  const at = audio.currentTime || 0;
  const seek = panel.querySelector('[data-m-seek]');
  const ratio = Number.isFinite(duration) && duration > 0 ? at / duration : 0;
  seek.value = String(Math.round(ratio * 1000));
  seek.style.setProperty('--fill', `${ratio * 100}%`);
  seek.setAttribute('aria-valuetext', `${clock(at)} / ${clock(duration)}`);
  panel.querySelector('[data-m-at]').textContent = clock(at);
  panel.querySelector('[data-m-length]').textContent = clock(duration);
  panel.querySelector('[data-m-length-code]').textContent = clock(duration);
}

function note(message) {
  const line = panel?.querySelector('[data-m-note]');
  if (line) line.textContent = message;
}

/** Lines the panel's right edge up with the button. Measured after the panel is shown, because the page's
 *  scroll container can make the fixed panel's box narrower than the window. The open/close transform keeps
 *  the right edge in place (origin: top right), so the measurement holds mid-transition too. */
function place(button) {
  const rect = button.getBoundingClientRect();
  panel.style.setProperty('--top', `${Math.round(rect.bottom + 10)}px`);
  const right = Math.max(8, Math.round(innerWidth - rect.right));
  panel.style.setProperty('--right', `${right}px`);
  if (panel.hidden || innerWidth <= 520) return;
  const drift = rect.right - panel.getBoundingClientRect().right;
  if (Math.abs(drift) > 0.5) panel.style.setProperty('--right', `${Math.max(8, Math.round(right - drift))}px`);
}

const onOutside = (event) => {
  if (!panel.contains(event.target) && !event.target.closest?.('[data-music-open]')) closePanel(false);
};
const onKey = (event) => { if (event.key === 'Escape') { event.stopPropagation(); closePanel(true); } };
const onResize = () => { const button = document.querySelector('[data-music-open]'); if (button) place(button); };

async function openPanel(button) {
  if (!panel) {
    panel = document.createElement('div');
    panel.className = 'mplayer';
    panel.id = 'music-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', t('music.title'));
    panel.hidden = true;
    document.body.appendChild(panel);
    bindPanel();
  }
  clearTimeout(hiding);
  listen();
  panel.setAttribute('aria-label', t('music.title'));
  panel.classList.toggle('is-calm', calm());
  opened = true;
  panel.hidden = false;
  place(button);
  renderPanel();
  // Next frame, so the entrance transition has a start state.
  requestAnimationFrame(() => panel.classList.add('is-open'));
  document.addEventListener('pointerdown', onOutside, true);
  document.addEventListener('keydown', onKey, true);
  addEventListener('resize', onResize);
  panel.querySelector('[data-m-play]').focus({ preventScroll: true });
  if (isAdmin() && !mineLoaded) await loadMine();
}

let hiding = 0;
function closePanel(focusButton) {
  if (!opened) return;
  opened = false;
  panel.classList.remove('is-open');
  cancelAnimationFrame(frame);
  document.removeEventListener('pointerdown', onOutside, true);
  document.removeEventListener('keydown', onKey, true);
  removeEventListener('resize', onResize);
  // Hidden once the exit fade has run (instantly when motion is off).
  const done = () => { panel.hidden = true; };
  if (calm()) done();
  else hiding = setTimeout(done, 160);
  syncButtons();
  if (focusButton) document.querySelector('[data-music-open]')?.focus();
}

async function loadMine() {
  try { mine = await myTracks(); } catch { mine = []; }
  mineLoaded = true;
  renderList();
}

async function addFiles(files) {
  const added = [];
  const problems = [];
  for (const file of files) {
    if (!file.type.startsWith('audio/') || !audio.canPlayType(file.type)) problems.push(t('music.badType', { name: file.name }));
    else if (file.size > MY_MUSIC_MAX_BYTES) problems.push(t('music.tooBig', { name: file.name, mb: MY_MUSIC_MAX_BYTES / 1048576 }));
    else {
      try { added.push(await addMyTrack(file)); } catch { problems.push(t('music.storeFail')); break; }
    }
  }
  mine = [...mine, ...added];
  renderList();
  note([added.length ? t('music.added', { n: added.length }) : '', ...problems].filter(Boolean).join(' '));
}

async function removeTrack(id) {
  const wasCurrent = current()?.id === id;
  try { await deleteMyTrack(id); } catch { note(t('music.storeFail')); return; }
  if (wasCurrent) {
    audio.pause();
    loadedId = null;
  }
  mine = mine.filter((track) => track.id !== id);
  failed.delete(id);
  if (wasCurrent) { currentId = webTracks[0].id; if (enabled) play(); }
  renderList();
  panel.querySelector('[data-m-list]')?.focus();
}

function bindPanel() {
  panel.addEventListener('click', (event) => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.matches('[data-m-play]')) toggle();
    else if (target.matches('[data-m-prev]')) step(-1);
    else if (target.matches('[data-m-next]')) step(1);
    else if (target.matches('[data-m-mute]')) {
      muted = !muted;
      if (!muted && level === 0) level = 22;
      write(MUTE_KEY, muted ? '1' : '');
      write(VOLUME_KEY, String(level));
      applyVolume();
      sync();
    } else if (target.matches('[data-m-list]')) {
      listOpen = !listOpen;
      target.setAttribute('aria-expanded', String(listOpen));
      panel.querySelector('#music-list').hidden = !listOpen;
      if (listOpen && isAdmin() && !mineLoaded) loadMine();
    } else if (target.matches('[data-m-pick]')) choose(target.dataset.mPick);
    else if (target.matches('[data-m-delete]')) removeTrack(target.dataset.mDelete);
  });
  panel.addEventListener('input', (event) => {
    const input = event.target;
    if (input.matches('[data-m-volume]')) {
      level = clamp(Number(input.value));
      if (muted && level > 0) { muted = false; write(MUTE_KEY, ''); }
      write(VOLUME_KEY, String(level));
      applyVolume();
      sync();
    } else if (input.matches('[data-m-seek]')) {
      seeking = true;
      if (Number.isFinite(audio.duration)) {
        audio.currentTime = (Number(input.value) / 1000) * audio.duration;
        input.style.setProperty('--fill', `${Number(input.value) / 10}%`);
        panel.querySelector('[data-m-at]').textContent = clock(audio.currentTime);
      }
    }
  });
  panel.addEventListener('change', (event) => {
    if (event.target.matches('[data-m-seek]')) { seeking = false; tick(); }
    if (event.target.matches('[data-m-add]')) {
      const files = [...event.target.files];
      event.target.value = '';
      if (files.length) addFiles(files);
    }
  });
}

export function initBackgroundMusic() {
  audio = new Audio();
  audio.preload = 'none';
  applyVolume();

  audio.addEventListener('playing', () => { playing = true; sync(); });
  audio.addEventListener('pause', () => { playing = false; sync(); });
  audio.addEventListener('ended', () => step(1));
  audio.addEventListener('timeupdate', tick);
  audio.addEventListener('loadedmetadata', tick);
  audio.addEventListener('error', () => {
    if (!loadedId) return;
    failed.add(loadedId);
    playing = false;
    if (failed.size < queue().length) step(1);
    else sync();
  });

  const tryAfterGesture = (event) => {
    if (event.isTrusted && enabled && audio.paused && !event.target.closest?.('[data-music-open], .mplayer')) play();
  };
  document.addEventListener('click', tryAfterGesture, true);
  document.addEventListener('keydown', tryAfterGesture, true);

  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-music-open]');
    if (!button) return;
    if (isOpen()) closePanel(false);
    else openPanel(button);
    syncButtons();
  });
  onLangChange(() => { if (isOpen()) { panel.setAttribute('aria-label', t('music.title')); renderPanel(); } });

  // A saved admin track can only resume once its file is read back from this browser.
  if (currentId.startsWith('mine-')) myTracks().then((list) => { mine = list; mineLoaded = true; play(); }).catch(() => play());
  else play();
}
