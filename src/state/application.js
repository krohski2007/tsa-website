import { createStore } from './store.js';
import { migrateStorage, KEYS } from './migrate.js';

/** Must run before the store reads localStorage. */
export const migrationResult = migrateStorage();

/** The user's character application (schema v3), persisted locally only. */
export const applicationStore = createStore(KEYS.v3, null);
export const getApplication = () => applicationStore.get();

/** Admin decisions can update a record without changing its status. */
export function hasUnread() {
  const a = applicationStore.get();
  return !!a && a.status !== 'draft' && (a.seenStatus !== a.status || a.seenReviewVersion !== a.reviewNotice?.version);
}
export function markSeen() {
  const a = applicationStore.get();
  if (hasUnread()) applicationStore.set({ ...a, seenStatus: a.status, seenReviewVersion: a.reviewNotice?.version });
}
