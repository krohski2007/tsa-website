/**
 * Lightweight i18n — no dependency.
 *
 *   t('nav.home')                    → string for the current language
 *   t('teams.count', { count: 3 })   → interpolation + plural ({ one, other }) objects
 *   L({ vi: '…', en: '…' })          → pick a language-dependent data value
 *   fmtDate(iso) / fmtNumber(n)      → Intl, locale-aware
 *
 * Vietnamese is the default for new visitors; the choice persists in localStorage.
 * Missing keys never fail silently: the other language is used and a warning is
 * logged once; if both are missing the key is shown inside ⟦ ⟧ and an error logged.
 */
import vi from '../locales/vi.js';
import en from '../locales/en.js';

export const LANGS = ['vi', 'en'];
const DICTS = { vi, en };
const LOCALES = { vi: 'vi-VN', en: 'en-GB' };
const KEY = 'tsa.lang';
/** Maintenance: while set (e.g. 'en'), the site stays in this language and the switch is locked. null = unlocked. */
export const LANG_LOCKED = null;

function readStored() {
  try {
    const v = localStorage.getItem(KEY);
    return LANGS.includes(v) ? v : null;
  } catch { return null; }
}

// A locked language wins over the saved choice, which is kept for when the lock is lifted.
let lang = LANG_LOCKED || readStored() || 'vi';
const subs = new Set();
const warned = new Set();

export const getLang = () => lang;
export const locale = () => LOCALES[lang];

export function setLang(next) {
  if (!LANGS.includes(next) || next === lang || (LANG_LOCKED && next !== LANG_LOCKED)) return;
  lang = next;
  try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
  document.documentElement.lang = next;
  applyStatic();
  subs.forEach((fn) => fn(lang));
}

/** Subscribe to language changes. Returns an unsubscribe function. */
export function onLangChange(fn) { subs.add(fn); return () => subs.delete(fn); }

const lookup = (dict, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), dict);

function warnOnce(kind, key) {
  const id = `${kind}:${key}`;
  if (warned.has(id)) return;
  warned.add(id);
  if (kind === 'missing') console.error(`[i18n] Missing translation in every language: "${key}"`);
  else console.warn(`[i18n] "${key}" missing in "${lang}", using fallback language.`);
}

function interpolate(str, vars) {
  if (!vars) return str;
  return str.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : String(vars[k])));
}

function resolvePlural(v, vars) {
  if (v && typeof v === 'object' && ('other' in v)) {
    const n = Number(vars?.count ?? 0);
    const rule = new Intl.PluralRules(LOCALES[lang]).select(n);
    return v[rule] ?? v.other;
  }
  return v;
}

export function t(key, vars) {
  let v = lookup(DICTS[lang], key);
  if (v === undefined) {
    const other = LANGS.find((l) => l !== lang);
    v = lookup(DICTS[other], key);
    if (v === undefined) { warnOnce('missing', key); return `⟦${key}⟧`; }
    warnOnce('fallback', key);
  }
  v = resolvePlural(v, vars);
  if (typeof v !== 'string') { warnOnce('missing', key); return `⟦${key}⟧`; }
  return interpolate(v, vars);
}

/** Localize a data value: plain strings pass through, { vi, en } objects resolve. */
export function L(value) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value === 'object') return value[lang] || value.vi || value.en || ''; // an untranslated field falls back
  return '';
}

export function fmtDate(v, opts = { day: '2-digit', month: 'short', year: 'numeric' }) {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(LOCALES[lang], opts).format(d);
}
export const fmtDateTime = (v) => fmtDate(v, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const fmtNumber = (n, opts) => new Intl.NumberFormat(LOCALES[lang], opts).format(n);

/** Static markup outside the app shell (e.g. the skip link) uses data-i18n="key". */
export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.setAttribute('content', t('meta.description'));
}

document.documentElement.lang = lang;

/** A list (array of objects) from the dictionary, e.g. steps. Falls back to the other language. */
export function tList(key) {
  const v = lookup(DICTS[lang], key) ?? lookup(DICTS[LANGS.find((l) => l !== lang)], key);
  return Array.isArray(v) ? v : [];
}
