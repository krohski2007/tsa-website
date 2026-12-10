/**
 * DEMO APPLICATION PRESETS — used only by the demo state switcher.
 * "Demo state: no real application exists." Statuses after "submitted" never happen
 * in this frontend; they preview future staff decisions and are labelled as demo.
 */
import { demoRecord } from './demo-personnel.js';

export const emptyCharacter = () => ({
  name: '', callsign: '', description: '', weapon: '', power: '',
  accent: '#8fb4ff', accentPreset: 'steel', avatar: '', skin: null, skinName: '', model: null,
});

const filled = () => ({
  ...emptyCharacter(),
  name: 'Demo Agent', callsign: 'Harrow',
  description: 'Mô tả nhân vật mẫu cho chế độ demo. / Demo character description.',
  weapon: 'Demo weapon',
  power: 'Mô tả năng lực mẫu cho chế độ demo. / Demo ability description.',
});

const base = (over) => ({
  schemaVersion: 3, id: 'APP-DEMO', status: 'draft', statusHistory: [],
  character: emptyCharacter(), legacy: null, reviewerMessage: '', replies: [], welcomeMessage: '',
  assignment: null, personnelId: null, submittedAt: null,
  createdAt: '2026-11-20T18:40:00', updatedAt: '2026-11-20T18:52:00', seenStatus: null, profileNotes: '', demo: true,
  ...over,
});
const sub = { status: 'submitted', at: '2026-11-22T10:14:00' };

export const demoPresets = {
  draft: () => base({ character: { ...filled(), weapon: '', power: '' } }),
  submitted: () => base({ character: filled(), status: 'submitted', submittedAt: sub.at, statusHistory: [sub] }),
  pending_review: () => base({ character: filled(), status: 'pending_review', submittedAt: sub.at, statusHistory: [sub, { status: 'pending_review', at: '2026-11-24T16:02:00' }] }),
  info_requested: () => base({
    character: filled(), status: 'info_requested', submittedAt: sub.at,
    statusHistory: [sub, { status: 'pending_review', at: '2026-11-24T16:02:00' }, { status: 'info_requested', at: '2026-11-25T11:30:00' }],
    reviewerMessage: 'demo.reviewerInfo', // i18n key — demo message text lives in the locales
  }),
  approved: () => base({
    character: filled(), status: 'approved', submittedAt: '2026-09-28T19:20:00', createdAt: '2026-09-27T21:00:00',
    statusHistory: [{ status: 'submitted', at: '2026-09-28T19:20:00' }, { status: 'pending_review', at: '2026-10-02T14:10:00' }, { status: 'approved', at: '2026-10-10T17:30:00' }],
    assignment: { ...demoRecord.assignment }, personnelId: demoRecord.personnelId, welcomeMessage: 'demo.welcome',
  }),
  not_selected: () => base({
    character: filled(), status: 'not_selected', submittedAt: '2026-11-02T12:00:00', createdAt: '2026-11-01T20:00:00',
    statusHistory: [{ status: 'submitted', at: '2026-11-02T12:00:00' }, { status: 'pending_review', at: '2026-11-06T10:00:00' }, { status: 'not_selected', at: '2026-11-12T15:00:00' }],
    reviewerMessage: 'demo.reviewerNotSelected',
  }),
};
