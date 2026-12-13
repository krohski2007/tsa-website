import { sessionStore } from '../state/session.js';
import { applicationStore } from '../state/application.js';

export const live = import.meta.env?.VITE_TSA_LIVE === 'true';

export async function request(path, method = 'GET', data) {
  const response = await fetch(`/api/tsa${path}`, {
    method, credentials: 'same-origin', signal: AbortSignal.timeout(20000),
    ...(data === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  });
  // an API that is down (or a proxy error page) may answer with no JSON at all
  const body = await response.text();
  let result = null;
  try { result = body ? JSON.parse(body) : null; } catch { /* not JSON */ }
  if (!response.ok) throw Object.assign(new Error(result?.error || `HTTP ${response.status}`), { code: result?.code, status: response.status });
  return result;
}

function applyRemote(application) {
  const previous = applicationStore.get();
  const same = application && previous?.id === application.id;
  if (same && previous.version > application.version) return;
  applicationStore.set(application ? { ...application, seenStatus: same ? previous.seenStatus : null, seenReviewVersion: same ? previous.seenReviewVersion : undefined } : null);
}

export async function restoreLiveSession() {
  if (!live) return;
  const previousUser = sessionStore.get();
  try {
    const { user, application } = await request('/session');
    const keepDraft = user && previousUser?.id === user.id && !application && applicationStore.get()?.status === 'draft';
    if (!keepDraft) applyRemote(application);
    sessionStore.set(user);
  } catch (error) {
    sessionStore.set(null);
    applicationStore.set(null);
    console.warn('TSA API unavailable:', error.message);
  }
}

export async function syncLiveApplication(method = 'GET', data) {
  const userId = sessionStore.get()?.id;
  const application = await request('/application', method, data);
  if (sessionStore.get()?.id === userId) applyRemote(application);
  return application;
}

/**
 * Notices a role change made by the owner while the page is open (an applicant granted admin,
 * or an admin revoked), so the Admin Hub link and the online signal follow without a reload.
 */
export function watchLiveRole() {
  if (!live) return;
  let last = 0;
  const check = async () => {
    const user = sessionStore.get();
    if (!user || document.hidden || Date.now() - last < 20000) return;
    last = Date.now();
    try {
      const { user: fresh } = await request('/session');
      if (fresh?.id === sessionStore.get()?.id && fresh.role !== sessionStore.get()?.role) sessionStore.set(fresh);
    } catch { /* the next check retries */ }
  };
  setInterval(check, 60000);
  document.addEventListener('visibilitychange', check);
  window.addEventListener('focus', check);
}

export function watchLiveReviews(onReview) {
  if (!live) return;
  let checking = false;
  const check = async () => {
    const user = sessionStore.get();
    const before = applicationStore.get();
    if (!user || user.role !== 'applicant' || checking || document.hidden || before?.status === 'draft') return;
    checking = true;
    try {
      const revision = await request('/application?revision');
      if (!revision || (revision.id === before?.id && revision.version <= before.version) || sessionStore.get()?.id !== user.id) return;
      await syncLiveApplication();
      const next = applicationStore.get();
      if (sessionStore.get()?.id === user.id && next?.reviewNotice && (next.id !== before?.id || next.reviewNotice.version > (before?.reviewNotice?.version || 0))) onReview(next.reviewNotice);
    } catch { /* A later poll or return to the status page can retry. */ }
    finally { checking = false; }
  };
  setInterval(check, 15000);
  document.addEventListener('visibilitychange', check);
  window.addEventListener('focus', check);
}
