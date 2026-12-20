/**
 * ORGANIZATION — TSA → Divisions → Teams → Personnel.
 * Uses official.js when it has data, otherwise the clearly labelled sample.js.
 * All counts are derived here; the UI never hard-codes a number.
 */
import * as official from './org/official.js';
import * as sample from './org/sample.js';
import { getPerson } from './personnel.js';

export const ORG_IS_SAMPLE = official.divisions.length === 0;
const src = ORG_IS_SAMPLE ? sample : official;

export const divisions = [...src.divisions].sort((a, b) => a.number - b.number);
export const teams = [...src.teams].sort((a, b) => a.number - b.number);

const divById = new Map(divisions.map((d) => [d.id, d]));
const teamByNumber = new Map(teams.map((t) => [t.number, t]));

export const getDivision = (id) => divById.get(id) ?? null;
export const getTeamByNumber = (n) => teamByNumber.get(Number(n)) ?? null;
export const teamsOf = (divisionId) => teams.filter((t) => t.divisionId === divisionId);

/** Unique personnel ids of a team: captain, vice captain, members (missing ids skipped). */
export function teamPersonnelIds(team) {
  if (!team) return [];
  return [...new Set([team.captainId, team.viceCaptainId, ...(team.memberIds || [])].filter(Boolean))];
}
export const teamSize = (team) => teamPersonnelIds(team).length;

export function divisionStats(divisionId) {
  const ts = teamsOf(divisionId);
  const d = getDivision(divisionId);
  const people = new Set(ts.flatMap(teamPersonnelIds));
  if (d?.commanderId) people.add(d.commanderId);
  return { teams: ts.length, personnel: people.size };
}

/** A Team is sealed by its own status or by a sealed parent Division. */
export const isTeamSealed = (t) => t?.status === 'sealed' || !!getDivision(t?.divisionId)?.sealed;

export function publishedRosterEntry(app) {
  const team = getTeamByNumber(app?.assignment?.teamNumber);
  if (!app?.rosterPublished || app.status !== 'approved' || !team || isTeamSealed(team)) return null;
  return { id: app.personnelId || app.id, kind: 'agent', teamNumber: team.number, name: app.character.name, callsign: app.character.callsign || '', avatar: app.character.avatar || '' };
}

/**
 * What anyone may read about an agent on a team: the character TSA approved and where it serves.
 * Never the account, the reviewers' notes or the original submission. Used by the API and the demo.
 */
export function publicAgentFile(app, role = 'agent') {
  const entry = publishedRosterEntry(app);
  if (!entry) return null;
  const c = app.character || {};
  return {
    id: entry.id, personnelId: app.personnelId || '', teamNumber: entry.teamNumber, divisionId: getTeamByNumber(entry.teamNumber).divisionId, role,
    name: c.name || '', callsign: c.callsign || '', avatar: c.avatar || '', skin: c.skin || '', accent: c.accent || '',
    description: c.description || '', weapon: c.weapon || '', power: c.power || '',
    approvedAt: app.statusHistory?.find((h) => h.status === 'approved')?.at || null,
  };
}

/** Totals over OPEN records only; sealed Divisions are counted separately. */
export function totals() {
  const open = divisions.filter((d) => !d.sealed);
  const openTeams = teams.filter((t) => !isTeamSealed(t));
  const people = new Set(openTeams.flatMap(teamPersonnelIds));
  open.forEach((d) => d.commanderId && people.add(d.commanderId));
  return { divisions: open.length, sealedDivisions: divisions.length - open.length, teams: openTeams.length, allTeams: teams.length, personnel: people.size };
}

/** Where a person sits in the hierarchy (derived, never stored twice). */
export function placementOf(personId) {
  for (const d of divisions) if (d.commanderId === personId) return { division: d, team: null, role: 'commander' };
  for (const t of teams) {
    const role = t.captainId === personId ? 'captain' : t.viceCaptainId === personId ? 'viceCaptain' : (t.memberIds || []).includes(personId) ? 'member' : null;
    if (role) return { division: getDivision(t.divisionId), team: t, role };
  }
  return null;
}

/** Team roles: three presets, or any title an admin writes (stored as typed). */
export const PRESET_ROLES = ['captain', 'vice', 'agent'];
export const ROLE_MAX = 32;
export const roleRank = (role) => { const i = PRESET_ROLES.indexOf(role || 'agent'); return i === -1 ? 2 : i === 2 ? 3 : i; };

export const teamLabel = (t) => `Team ${String(t.number).padStart(2, '0')}`;
export { getPerson };
