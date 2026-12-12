import { live, request } from './live.js';
import { demoReview } from './demo-review.js';
import { getTeamByNumber, isTeamSealed } from '../data/organization.js';
import { canReviewApplications } from '../state/admin-access.js';
import { t } from '../i18n/index.js';

const loreKey = 'tsa.demo.lore-members.v1';

function demoLoreMembers() {
  try {
    const members = JSON.parse(localStorage.getItem(loreKey) || '[]');
    return Array.isArray(members) ? members : [];
  } catch { return []; }
}

export async function loadRoster() {
  const rows = live ? await request('/roster') : [...demoReview.roster(), ...demoLoreMembers()];
  const teams = new Map();
  for (const row of rows) {
    const team = getTeamByNumber(row.teamNumber);
    if (!team || isTeamSealed(team)) continue;
    if (!teams.has(row.teamNumber)) teams.set(row.teamNumber, []);
    teams.get(row.teamNumber).push(row);
  }
  return teams;
}

export async function rosterCandidates(teamNumber) {
  const rows = live ? await request('/admin/applications') : await demoReview.list();
  return rows.filter((row) => row.status === 'approved' && !(row.rosterPublished && row.assignment?.teamNumber === teamNumber));
}

export function publishRosterMember(id, teamNumber) {
  return live ? request(`/admin/applications/${encodeURIComponent(id)}/roster`, 'PATCH', { teamNumber }) : demoReview.publish(id, teamNumber);
}

export async function createLoreMember(teamNumber, name, avatar) {
  if (live) return request('/admin/lore-members', 'POST', { teamNumber, name, avatar });
  const team = getTeamByNumber(teamNumber);
  if (!canReviewApplications() || !team || isTeamSealed(team) || !name || !avatar) throw new Error(t('roster.invalidLore'));
  const member = { teamNumber: team.number, name, avatar, kind: 'lore' };
  localStorage.setItem(loreKey, JSON.stringify([...demoLoreMembers(), member]));
  return member;
}
