import { createStore } from './store.js';
import { migrateStorage, KEYS } from './migrate.js';

/** Must run before the store reads localStorage. */
export const migrationResult = migrateStorage();

/** The user's character application (schema v3), persisted locally only. */
export const applicationStore = createStore(KEYS.v3, null);
export const getApplication = () => applicationStore.get();

/** Unread = the status changed since the user last opened the status page. */
export function hasUnread() {
  const a = applicationStore.get();
  return !!a && a.status !== 'draft' && a.seenStatus !== a.status;
}
export function markSeen() {
  const a = applicationStore.get();
  if (a && a.seenStatus !== a.status) applicationStore.set({ ...a, seenStatus: a.status });
}
