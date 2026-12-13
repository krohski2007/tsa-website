/**
 * AUTH SERVICE — mock adapter.
 *
 * Login verifies identity only. It does not create an application and never grants
 * access to the Agent Profile.
 *
 * To plug in real Discord OAuth2 later:
 *   1. login(): redirect to your backend's /auth/discord endpoint (authorization code
 *      flow with PKCE). Never put a client secret in the frontend.
 *   2. On the callback route, call your backend for the session and store the
 *      returned public profile with sessionStore.set(profile).
 *   3. getSession(): fetch /api/session instead of reading local state.
 *   4. logout(): POST /api/logout, then sessionStore.set(null).
 * The UI only consumes { id, username, displayName, avatar } and needs no change.
 */
import { sessionStore } from '../state/session.js';
import { demoUser } from '../data/demo-personnel.js';
import { applicationStore } from '../state/application.js';
import { live, request, restoreLiveSession } from './live.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function login() {
  await wait(650); // simulated round-trip
  const user = { ...demoUser, verifiedAt: new Date().toISOString(), simulated: true };
  sessionStore.set(user);
  return user;
}

export async function loginEtmi(mode, username, password) {
  await request(mode === 'register' ? '/etmi/register' : '/etmi/login', 'POST', { username, password });
  await restoreLiveSession();
  if (!sessionStore.get()) throw new Error('ET:MI session unavailable');
}

export async function logout() {
  if (live) {
    await request('/logout', 'POST');
    applicationStore.set(null);
  } else await wait(150);
  sessionStore.set(null);
}

export function getSession() {
  return sessionStore.get();
}
