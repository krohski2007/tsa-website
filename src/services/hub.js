/**
 * Admin hub data: series progress, site notices, admin presence and access.
 * Live: the TSA API. Demo (static hosting): this browser's storage, so the hub can be tried
 * on GitHub Pages without a server; nothing is shared with anyone else there.
 */
import { live, request } from './live.js';
import { getUser } from '../state/session.js';
import { milestones as sampleMilestones } from '../data/timeline.js';

const KEY = { progress: 'tsa.demo.progress', notices: 'tsa.demo.notices' };
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ } };
const uid = () => (crypto.randomUUID?.() || String(Date.now() + Math.random()));

/* ---------- series progress ---------- */
let current = sampleMilestones;
const subs = new Set();
const publish = (list) => { current = list?.length ? list : sampleMilestones; subs.forEach((fn) => fn(current)); return current; };

export const getMilestones = () => current;
export const onMilestones = (fn) => { subs.add(fn); return () => subs.delete(fn); };
export const isSampleProgress = () => current === sampleMilestones;

/** Loads the published progress once at boot; falls back to the sample parts. */
export async function loadProgress() {
  try { return publish(live ? (await request('/progress')).milestones : read(KEY.progress, null)); }
  catch { return publish(null); }
}
export async function saveProgress(list) {
  if (live) return publish((await request('/admin/progress', 'PUT', { milestones: list })).milestones);
  write(KEY.progress, list);
  return publish(list);
}

/* ---------- notices ---------- */
export async function activeNotices() {
  try { return live ? await request('/notices') : read(KEY.notices, []).filter((n) => n.active); }
  catch { return []; }
}
export const allNotices = async () => (live ? request('/admin/notices') : read(KEY.notices, []));
export async function postNotice({ text, tone }) {
  if (live) return request('/admin/notices', 'POST', { text, tone });
  const notice = { id: uid(), text, tone, author: getUser()?.displayName || 'Demo Admin', at: new Date().toISOString(), active: true };
  write(KEY.notices, [notice, ...read(KEY.notices, [])].slice(0, 30));
  return notice;
}
export async function setNoticeActive(id, active) {
  if (live) return request(`/admin/notices/${id}`, 'PATCH', { active });
  write(KEY.notices, read(KEY.notices, []).map((n) => (n.id === id ? { ...n, active } : n)));
}
export async function deleteNotice(id) {
  if (live) return request(`/admin/notices/${id}`, 'DELETE');
  write(KEY.notices, read(KEY.notices, []).filter((n) => n.id !== id));
}

/* ---------- admins: who they are, who is online ---------- */
function demoRoster() {
  const user = getUser();
  return [{ id: 'demo-owner', username: user?.username || 'demo.agent', displayName: user?.displayName || 'Demo Admin', avatar: user?.avatar || '',
    role: 'owner', section: 'admin', lastSeen: new Date().toISOString(), online: true }];
}
export const onlineAdmins = async () => (live ? request('/admin/online') : demoRoster());
export const accessList = async () => (live ? request('/admin/access') : { people: demoRoster(), history: [] });
export const grantAdmin = (id) => request('/admin/access', 'POST', { id });
export const revokeAdmin = (id) => request('/admin/access', 'DELETE', { id });

/* ---------- presence: an admin with the site open says so every 30 s ---------- */
let beat = 0, section = '', watching = false;
const ping = () => { if (!document.hidden) request('/admin/presence', 'POST', { section }).catch(() => {}); };
export function trackPresence(isAdmin, where = '') {
  section = where;
  if (!live) return;
  if (!isAdmin) { clearInterval(beat); beat = 0; return; }
  if (!beat) beat = setInterval(ping, 30_000);
  if (!watching) { watching = true; document.addEventListener('visibilitychange', () => { if (beat && !document.hidden) ping(); }); }
  ping();
}

/* ---------- accounts and activity ---------- */
const NOTES = 'tsa.demo.accountNotes';
/** Every account on TSA with its role, application and team. Demo: this browser's applicant and the sample record. */
export async function accountsList() {
  if (live) return request('/admin/accounts');
  const { demoReview } = await import('./demo-review.js');
  const user = getUser();
  const notes = read(NOTES, {});
  const now = new Date().toISOString();
  return (await demoReview.list()).map((row, i) => ({
    id: row.owner, provider: 'discord', username: i === 0 && user ? user.username : `agent.${i + 1}`, displayName: i === 0 && user ? user.displayName : row.name,
    avatar: i === 0 && user ? user.avatar || '' : '', role: i === 0 ? 'owner' : 'applicant', firstSeen: now, lastLogin: now, lastSeen: i === 0 ? now : null, online: i === 0,
    note: notes[row.owner] || '',
    application: { id: row.id, status: row.status, name: row.name, teamNumber: row.assignment?.teamNumber ?? null, divisionId: row.assignment?.divisionId ?? null,
      published: !!row.rosterPublished, personnelId: null, submittedAt: now, updatedAt: now },
  }));
}
export async function saveAccountNote(id, note) {
  if (live) return request(`/admin/accounts/${encodeURIComponent(id)}`, 'PATCH', { note });
  write(NOTES, { ...read(NOTES, {}), [id]: note });
  return { note };
}
/** Admin activity, newest first, 40 at a time. Demo: none is recorded. */
export async function auditLog({ before = '', actor = '', kind = '' } = {}) {
  if (!live) return { entries: [], more: false, people: {} };
  const q = new URLSearchParams(Object.entries({ before, actor, kind }).filter(([, v]) => v));
  return request(`/admin/audit${q.size ? `?${q}` : ''}`);
}
