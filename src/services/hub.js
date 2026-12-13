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
