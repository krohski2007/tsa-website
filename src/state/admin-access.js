import { live } from '../services/live.js';
import { getUser } from './session.js';

let demoAdmin = false;

export function setDemoAdmin(enabled) { if (!live) demoAdmin = enabled; }

export function canReviewApplications() {
  return live ? ['owner', 'admin'].includes(getUser()?.role) : demoAdmin;
}
