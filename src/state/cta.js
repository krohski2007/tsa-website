import { getUser } from './session.js';
import { getApplication } from './application.js';

/**
 * The one recruitment action. Returns an i18n key (not text) so every place that
 * shows it re-translates on language change.
 */
export function recruitmentCTA() {
  const user = getUser();
  const app = getApplication();
  if (!user) return { key: 'cta.apply', action: 'login', href: '#/apply' };
  if (!app) return { key: 'cta.create', action: 'go', href: '#/apply' };
  switch (app.status) {
    case 'draft': return { key: 'cta.continue', action: 'go', href: '#/apply' };
    case 'approved': return { key: 'cta.record', action: 'go', href: '#/profile' };
    default: return { key: 'cta.status', action: 'go', href: '#/status' };
  }
}

/** Agent Profile is visibly locked until (demo) approval. */
export function profileAccess() {
  const user = getUser();
  const app = getApplication();
  if (app?.status === 'approved' && user) return { locked: false };
  if (!user) return { locked: true, reason: 'login' };
  return { locked: true, reason: app ? 'pending' : 'none' };
}
