import { demoPresets } from '../data/demo-application.js';
import { getTeamByNumber, isTeamSealed, publishedRosterEntry, publicAgentFile } from '../data/organization.js';
import { validate } from '../pages/recruitment/validation.js';
import { t } from '../i18n/index.js';
import { applicationStore } from '../state/application.js';
import { getUser } from '../state/session.js';

const owner = 'demo-applicant';
const seed = demoPresets.submitted();
let record = { ...seed, username: 'demo.agent', originalCharacter: { ...seed.character }, version: 1, history: [] };

function applicantRecord() {
  const user = getUser();
  const app = applicationStore.get();
  if (!user?.simulated || !app || app.status === 'draft') return null;
  return { ...app, username: user.username, originalCharacter: app.originalCharacter || app.character, version: app.version || 1, history: app.history || [] };
}

function find(id) {
  if (id === owner) return record;
  const app = applicantRecord();
  if (app && id === `local:${app.id}`) return app;
  throw new Error(t('demo.reviewStale'));
}

function store(id, next) {
  if (id === owner) record = next;
  else applicationStore.set({ ...next, demo: true });
}

export const demoReview = {
  async list() {
    const app = applicantRecord();
    const selected = app || record;
    return [{ owner: app ? `local:${app.id}` : owner, id: selected.id, name: selected.character.name, status: selected.status, assignment: selected.assignment, rosterPublished: selected.rosterPublished }];
  },

  get: async (id) => structuredClone(find(id)),

  roster: () => [applicationStore.get(), record].map(publishedRosterEntry).filter(Boolean),

  /** A published agent's public file by roster id (or null). */
  agent: (id, role) => [applicationStore.get(), record].map((app) => publicAgentFile(app, role)).find((file) => file?.id === id) || null,

  async publish(id, teamNumber) {
    const app = find(id);
    const team = getTeamByNumber(teamNumber);
    if (app.status !== 'approved' || !team || isTeamSealed(team)) throw new Error(t('roster.invalid'));
    if (app.rosterPublished && app.assignment?.teamNumber === team.number) return;
    const at = new Date().toISOString();
    const version = app.version + 1;
    store(id, { ...app, version, updatedAt: at, assignment: { divisionId: team.divisionId, teamNumber: team.number }, rosterPublished: true,
      history: [{ actor: 'Demo Admin', action: 'publish_roster', at }, ...app.history], reviewNotice: { version, status: app.status, at } });
  },

  /** Takes a member off their team (by roster id); the application keeps its decision. */
  async unpublish(rosterId) {
    const app = applicantRecord();
    const id = [[owner, record], app && [`local:${app.id}`, app]].find((pair) => pair && publishedRosterEntry(pair[1])?.id === rosterId)?.[0];
    if (!id) throw new Error(t('demo.reviewStale'));
    const current = find(id);
    store(id, { ...current, version: current.version + 1, updatedAt: new Date().toISOString(), rosterPublished: false });
  },

  async save(id, { version, status, teamNumber, character, reviewerMessage, loreNote }) {
    const app = find(id);
    if (version !== app.version) throw new Error(t('demo.reviewStale'));
    if (status === 'info_requested' && !reviewerMessage.trim()) throw new Error(t('demo.reviewNeedsMessage'));
    const official = { ...app.character, ...character };
    if (status === 'approved') {
      const firstError = Object.values(validate(official))[0];
      if (firstError) throw new Error(t(firstError));
    }
    const clock = new Date();
    const at = new Date(clock.getTime() - clock.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
    const team = status === 'approved' ? getTeamByNumber(teamNumber) : null;
    const next = {
      ...app, status, version: version + 1, updatedAt: at, reviewerMessage, loreNote,
      character: status === 'approved' ? official : app.character,
      officialCharacter: status === 'approved' ? official : null,
      personnelId: status === 'approved' ? (app.personnelId || (app.id === seed.id ? demoPresets.approved().personnelId : `DEMO-${app.id.slice(4)}`)) : null,
      assignment: team ? { divisionId: team.divisionId, teamNumber: team.number } : null,
      rosterPublished: !!(app.rosterPublished && team && app.assignment?.teamNumber === team.number),
      statusHistory: status === app.status ? app.statusHistory : [...app.statusHistory, { status, at }],
      history: [{ actor: 'Demo Admin', action: status === app.status ? 'update' : status, at }, ...app.history],
      reviewNotice: { version: version + 1, status, at },
    };
    store(id, next);
  },
};
