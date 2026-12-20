import { live, request } from './live.js';
import { demoReview } from './demo-review.js';
import { getTeamByNumber, isTeamSealed, publishedRosterEntry, roleRank, ROLE_MAX, PRESET_ROLES } from '../data/organization.js';
import { canReviewApplications } from '../state/admin-access.js';
import { t } from '../i18n/index.js';

const loreKey = 'tsa.demo.lore-members.v1';
const rolesKey = 'tsa.demo.roster-roles.v1';

function readList(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return value && typeof value === 'object' ? value : fallback;
  } catch { return fallback; }
}
const demoLoreMembers = () => {
  const list = readList(loreKey, []);
  // Members saved before roles existed had no id.
  return Array.isArray(list) ? list.map((member, i) => ({ ...member, id: member.id || `lore-${i}-${member.name}` })) : [];
};
const demoRoles = () => readList(rolesKey, {});
const saveDemo = (key, value) => localStorage.setItem(key, JSON.stringify(value));

/** A role an admin typed: trimmed, single-spaced, at most ROLE_MAX characters; blank means agent. */
export const cleanRole = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, ROLE_MAX) || 'agent';

/** Members of every open team, by team number; each list is ordered captain, vice, other titles, agents. */
export async function loadRoster() {
  let rows;
  if (live) rows = await request('/roster');
  else {
    const roles = demoRoles();
    rows = [...demoReview.roster(), ...demoLoreMembers()].map((row) => ({ ...row, role: roles[row.id] || 'agent' }));
  }
  const teams = new Map();
  for (const row of rows) {
    const team = getTeamByNumber(row.teamNumber);
    if (!team || isTeamSealed(team)) continue;
    if (!teams.has(row.teamNumber)) teams.set(row.teamNumber, []);
    teams.get(row.teamNumber).push({ ...row, role: row.role || 'agent' });
  }
  for (const list of teams.values()) list.sort((a, b) => roleRank(a.role) - roleRank(b.role));
  return teams;
}

/** One agent's public file (anyone may read it). Throws with status 404 when there is none. */
export async function loadAgent(id) {
  if (live) return request(`/agents/${encodeURIComponent(id)}`);
  const file = demoReview.agent(id, demoRoles()[id] || 'agent');
  if (!file) throw Object.assign(new Error('Not found'), { status: 404 });
  return file;
}

export async function rosterCandidates(teamNumber) {
  const rows = live ? await request('/admin/applications') : await demoReview.list();
  return rows.filter((row) => row.status === 'approved' && !(row.rosterPublished && row.assignment?.teamNumber === teamNumber));
}

export async function publishRosterMember(id, teamNumber, role) {
  if (live) return request(`/admin/applications/${encodeURIComponent(id)}/roster`, 'PATCH', { teamNumber, role: cleanRole(role) });
  await demoReview.publish(id, teamNumber);
  const entry = publishedRosterEntry(await demoReview.get(id));
  if (entry) await setMemberRole(entry.id, role);
}

export async function createLoreMember(teamNumber, name, avatar, role) {
  if (live) return request('/admin/lore-members', 'POST', { teamNumber, name, avatar, role: cleanRole(role) });
  const team = getTeamByNumber(teamNumber);
  if (!canReviewApplications() || !team || isTeamSealed(team) || !name || !avatar) throw new Error(t('roster.invalidLore'));
  const member = { id: `lore-${Date.now().toString(36)}`, teamNumber: team.number, name, avatar, kind: 'lore' };
  saveDemo(loreKey, [...demoLoreMembers(), member]);
  await setMemberRole(member.id, role);
  return member;
}

export async function setMemberRole(id, role) {
  const value = cleanRole(role);
  if (live) return request(`/admin/roster/${encodeURIComponent(id)}`, 'PATCH', { role: value });
  saveDemo(rolesKey, { ...demoRoles(), [id]: value });
  return { id, role: value };
}

export async function removeMember(id) {
  if (live) return request(`/admin/roster/${encodeURIComponent(id)}`, 'DELETE');
  const roles = demoRoles();
  delete roles[id];
  saveDemo(rolesKey, roles);
  const lore = demoLoreMembers();
  if (lore.some((member) => member.id === id)) saveDemo(loreKey, lore.filter((member) => member.id !== id));
  else await demoReview.unpublish(id);
  return null;
}

/** A role as people read it: the three presets are translated, written titles show as typed. */
export const roleName = (role) => (PRESET_ROLES.includes(role || 'agent') ? t(`p9.div.${role || 'agent'}`) : role);

/** Titles admins have already written, so the next one is a click away. */
export const knownRoles = (roster) => [...new Set([...roster.values()].flat().map((m) => m.role).filter((role) => role && !PRESET_ROLES.includes(role)))].sort();
