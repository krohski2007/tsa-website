/** Formatting helpers. Dates and numbers are locale-aware via src/i18n. */
export { fmtDate, fmtDateTime, fmtNumber } from '../i18n/index.js';

/** Shows a dash for any missing value instead of inventing one. */
export const dash = (v) => (v === undefined || v === null || String(v).trim() === '' ? '—' : v);
export const pad = (n, l = 2) => String(n).padStart(l, '0');
export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || 'A';
export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
