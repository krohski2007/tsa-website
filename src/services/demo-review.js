import { demoPresets } from '../data/demo-application.js';
import { getTeamByNumber } from '../data/organization.js';
import { validate } from '../pages/recruitment/validation.js';
import { t } from '../i18n/index.js';

const owner = 'demo-applicant';
const seed = demoPresets.submitted();
let record = { ...seed, username: 'demo.agent', originalCharacter: { ...seed.character }, version: 1, history: [] };

export const demoReview = {
  list: async () => [{ owner, id: record.id, name: record.character.name, status: record.status }],

  get: async () => structuredClone(record),

  async save(_, { version, status, teamNumber, character, reviewerMessage, loreNote }) {
    if (version !== record.version) throw new Error(t('demo.reviewStale'));
    if (status === 'info_requested' && !reviewerMessage.trim()) throw new Error(t('demo.reviewNeedsMessage'));
    const official = { ...record.character, ...character };
    if (status === 'approved') {
      const firstError = Object.values(validate(official))[0];
      if (firstError) throw new Error(t(firstError));
    }
    const at = new Date().toISOString();
    const team = status === 'approved' ? getTeamByNumber(teamNumber) : null;
    record = {
      ...record, status, version: version + 1, updatedAt: at, reviewerMessage, loreNote,
      character: status === 'approved' ? official : record.character,
      officialCharacter: status === 'approved' ? official : null,
      assignment: team ? { divisionId: team.divisionId, teamNumber: team.number } : null,
      history: [{ actor: 'Demo Admin', action: status === record.status ? 'update' : status, at }, ...record.history],
    };
  },
};
