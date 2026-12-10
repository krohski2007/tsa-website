/**
 * APPLICATIONS SERVICE — local mock adapter. NOTHING is sent to a server.
 * "Submitting" only marks the locally stored application as submitted so the UI
 * can show the flow. Swap each body for fetch() when a real API exists; the UI only
 * depends on the returned application object (schema v3, see src/state/migrate.js).
 */
import { applicationStore } from '../state/application.js';
import { emptyCharacter } from '../data/demo-application.js';
import { policy } from '../data/content.js';
import { deleteFile } from './local-files.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Local wall-clock timestamp (no zone), matching the stored format. */
const now = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19); };
const newId = () => `APP-${String(Math.floor(1000 + Math.random() * 8999))}`;

export const blankCharacter = () => emptyCharacter();
export const canEdit = (app) => !!app && (app.status === 'draft' || policy.editableStatuses.includes(app.status));
export const canWithdraw = (app) => !!app && policy.canWithdraw.includes(app.status);

/** Saves the draft. Throws a QuotaExceeded-style error the UI can show. */
export function saveDraft(character) {
  const cur = applicationStore.get();
  if (cur && !canEdit(cur)) throw new Error('locked');
  const next = cur
    ? { ...cur, character, updatedAt: now() }
    : {
      schemaVersion: 3, id: newId(), status: 'draft', statusHistory: [], character, legacy: null,
      reviewerMessage: '', replies: [], welcomeMessage: '', assignment: null, personnelId: null,
      submittedAt: null, createdAt: now(), updatedAt: now(), seenStatus: 'draft', profileNotes: '',
    };
  applicationStore.set(next);
  return next;
}

/** Simulated submission: local status change only. */
export async function submitLocal() {
  await wait(500);
  const cur = applicationStore.get();
  if (!cur) throw new Error('none');
  const at = now();
  const again = cur.status === 'submitted';
  const next = {
    ...cur, status: 'submitted', submittedAt: again ? cur.submittedAt : at,
    statusHistory: again ? cur.statusHistory : [...cur.statusHistory, { status: 'submitted', at }],
    updatedAt: at, seenStatus: 'submitted',
  };
  applicationStore.set(next);
  return next;
}

export async function withdraw() {
  await wait(200);
  const cur = applicationStore.get();
  if (cur?.character?.model?.stored) await deleteFile(`model:${cur.id}`).catch(() => {});
  applicationStore.set(null);
}

export async function reply(text) {
  await wait(200);
  const cur = applicationStore.get();
  applicationStore.set({ ...cur, replies: [...(cur.replies || []), { at: now(), text }] });
  return applicationStore.get();
}
