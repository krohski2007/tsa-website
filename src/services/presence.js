/**
 * Presence: every open tab tells the server it is here (about every 45 s, only while visible) and gets
 * back who else is, plus the people this browser pinned. The network dock listens through onPresence().
 * The admin hub reads the same rows for its own board.
 * Demo builds have no server: the dock shows only this browser.
 */
import { live, request } from './live.js';
import { getUser } from '../state/session.js';
import { getApplication } from '../state/application.js';
import { publishedRosterEntry } from '../data/organization.js';

const BEAT_MS = 45_000;
const HIDE_KEY = 'tsa.presence.hidden';
const PIN_KEY = 'tsa.net.pins';
const PINS_MAX = 30;
const HISTORY = 24;
const PROFILE_TTL = 30_000;

let section = '';
let beat = 0;
let started = false;
let snapshot = null;
const history = [];
const subs = new Set();
const profiles = new Map();

export const isHidden = () => { try { return localStorage.getItem(HIDE_KEY) === '1'; } catch { return false; } };
export const getPresence = () => snapshot;
/** Online counts from earlier beats this visit, oldest first, for the dock's signal strip. */
export const presenceHistory = () => history.slice();
export function onPresence(fn) { subs.add(fn); if (snapshot) fn(snapshot); return () => subs.delete(fn); }

/* ---------- pins: kept in this browser, with a name and face so an offline pin still reads ---------- */
export function getPins() {
  try {
    const list = JSON.parse(localStorage.getItem(PIN_KEY) || '[]');
    return Array.isArray(list) ? list.filter((p) => p && typeof p.ref === 'string').slice(0, PINS_MAX) : [];
  } catch { return []; }
}
export const isPinned = (ref) => getPins().some((p) => p.ref === ref);
/** Pins or unpins a person; returns whether they are pinned now. */
export function togglePin(person) {
  const pins = getPins();
  const at = pins.findIndex((p) => p.ref === person.ref);
  if (at >= 0) pins.splice(at, 1);
  else pins.unshift({ ref: person.ref, name: person.name, avatar: person.avatar || '' });
  try { localStorage.setItem(PIN_KEY, JSON.stringify(pins.slice(0, PINS_MAX))); } catch { /* Storage is optional. */ }
  ping();
  return at < 0;
}

function publish(next) {
  snapshot = { ...next, at: Date.now() };
  history.push(snapshot.total);
  if (history.length > HISTORY) history.shift();
  subs.forEach((fn) => fn(snapshot));
}

/* ---------- demo: this browser is the whole network ---------- */
const DEMO_REF = 'demo-this-browse';
function demoMe() {
  const user = getUser();
  if (!user) return null;
  return { ref: DEMO_REF, name: user.displayName || user.username, avatar: user.avatar || '', role: user.role === 'owner' || user.role === 'admin' ? user.role : 'member', me: true };
}
function demoBoard() {
  const me = demoMe();
  const shown = me && !isHidden();
  const pinned = getPins().map((p) => (me && p.ref === me.ref ? { ...me, online: true, section, seen: new Date().toISOString() } : { ...p, role: 'member', online: false, section: '', seen: null }));
  return { total: 1, guests: shown ? 0 : 1, people: shown ? [{ ...me, section }] : [], more: 0, pinned, self: me ? me.ref : null, demo: true };
}
function demoProfile(ref) {
  const me = demoMe();
  if (!me || ref !== me.ref) throw new Error('not found');
  const entry = publishedRosterEntry(getApplication());
  return { ...me, online: true, section, seen: new Date().toISOString(), firstSeen: null,
    agent: entry ? { name: entry.name, callsign: entry.callsign, portrait: entry.avatar, teamNumber: entry.teamNumber, teamRole: 'agent' } : null };
}

/** A person's public profile; cached for half a minute. Rejects when the person is hidden or unknown. */
export async function loadProfile(ref, { fresh = false } = {}) {
  const cached = profiles.get(ref);
  if (cached && !fresh && Date.now() - cached.at < PROFILE_TTL) return cached.data;
  const data = live ? await request(`/people/${encodeURIComponent(ref)}`) : demoProfile(ref);
  profiles.set(ref, { at: Date.now(), data });
  return data;
}

async function ping() {
  if (document.hidden) return;
  if (!live) { publish(demoBoard()); return; }
  try { publish(await request('/presence', 'POST', { section, hidden: isHidden(), pins: getPins().map((p) => p.ref) })); } catch { /* the dock keeps its last state */ }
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
  profiles.clear();
  ping();
}

/** Sign-in and sign-out change who this tab is. */
export const refreshPresence = () => { profiles.clear(); if (started) ping(); };
export const stopPresence = () => { clearInterval(beat); beat = 0; started = false; };
