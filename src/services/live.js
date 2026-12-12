import { sessionStore } from '../state/session.js';
import { applicationStore } from '../state/application.js';

export const live = import.meta.env?.VITE_TSA_LIVE === 'true';

export async function request(path, method = 'GET', data) {
  const response = await fetch(`/api/tsa${path}`, {
    method, credentials: 'same-origin', signal: AbortSignal.timeout(20000),
    ...(data === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result?.error || `HTTP ${response.status}`);
  return result;
}

function applyRemote(application) {
  const previous = applicationStore.get();
  applicationStore.set(application ? { ...application, seenStatus: previous?.id === application.id ? previous.seenStatus : null } : null);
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
    console.error(error);
  }
}

export async function syncLiveApplication(method = 'GET', data) {
  const application = await request('/application', method, data);
  applyRemote(application);
  return application;
}
