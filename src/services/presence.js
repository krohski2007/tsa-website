/**
 * Presence: every open tab tells the server it is here (about every 45 s, only while visible) and gets
 * back who else is. The home page's network board listens through onPresence(). The admin hub reads the
 * same rows for its own board.
 * Demo builds have no server: the board shows only this browser.
 */
import { live, request } from './live.js';
import { getUser } from '../state/session.js';

const BEAT_MS = 45_000;
const HIDE_KEY = 'tsa.presence.hidden';
const HISTORY = 24;

let section = '';
let beat = 0;
let started = false;
let snapshot = null;
const history = [];
const subs = new Set();

export const isHidden = () => { try { return localStorage.getItem(HIDE_KEY) === '1'; } catch { return false; } };
export const getPresence = () => snapshot;
/** Online counts from earlier beats this visit, oldest first, for the board's signal strip. */
export const presenceHistory = () => history.slice();
export function onPresence(fn) { subs.add(fn); if (snapshot) fn(snapshot); return () => subs.delete(fn); }

function publish(next) {
  snapshot = { ...next, at: Date.now() };
  history.push(snapshot.total);
  if (history.length > HISTORY) history.shift();
  subs.forEach((fn) => fn(snapshot));
}

function demoBoard() {
  const user = getUser();
  const me = user && !isHidden() ? [{ name: user.displayName || user.username, avatar: user.avatar || '', section, role: 'member', me: true }] : [];
  return { total: 1, guests: me.length ? 0 : 1, people: me, more: 0, demo: true };
}

async function ping() {
  if (document.hidden) return;
  if (!live) { publish(demoBoard()); return; }
  try { publish(await request('/presence', 'POST', { section, hidden: isHidden() })); } catch { /* the board keeps its last state */ }
}

/** Call on every route change: the page someone is on shows beside their name. */
export function setPresenceSection(next) {
  section = next || '';
  if (!started) {
    started = true;
    beat = setInterval(ping, BEAT_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ping(); });
  }
  ping();
}

export function setHidden(hidden) {
  try { localStorage.setItem(HIDE_KEY, hidden ? '1' : ''); } catch { /* Storage is optional. */ }
  ping();
}

/** Sign-in and sign-out change who this tab is. */
export const refreshPresence = () => { if (started) ping(); };
export const stopPresence = () => { clearInterval(beat); beat = 0; started = false; };
