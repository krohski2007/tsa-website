import { live, request } from './live.js';
import { demoReview } from './demo-review.js';
import { getTeamByNumber, isTeamSealed } from '../data/organization.js';

export async function loadRoster() {
  const rows = live ? await request('/roster') : demoReview.roster();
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
