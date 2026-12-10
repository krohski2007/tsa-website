/**
 * STORAGE MIGRATION v2 → v3 (runs once, before any store is created).
 *
 * v2 key  tsa.application.v2  — five-step HR-style application (identity, experience,
 *                                skills, motivation, Minecraft username, division prefs…)
 * v3 key  tsa.application.v3  — character application (name, callsign, description,
 *                                weapon, power, accent, avatar, skin, model)
 *
 * Rules: never delete v2 data (the v2 key is left untouched as a backup); only run when
 * v3 is absent, so it can never overwrite newer data or run destructively twice; map
 * only meaningful fields; keep everything else readable under `legacy` so the user can
 * copy it; tolerate malformed JSON.
 */
export const KEYS = { v2: 'tsa.application.v2', v3: 'tsa.application.v3', log: 'tsa.migration.v3' };

const STATUS_MAP = {
  draft: 'draft', submitted: 'submitted', under_review: 'pending_review', waitlisted: 'pending_review',
  info_requested: 'info_requested', approved: 'approved', not_selected: 'not_selected',
};
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const hex = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : '#8fb4ff');

export function fromV2(old) {
  const a = (old && typeof old.answers === 'object' && old.answers) || {};
  const id = a.identity || {}, pe = a.personnel || {}, ap = a.appearance || {};
  const legacy = {
    fullName: str(id.fullName, 200), dob: str(id.dob, 20), nationality: str(id.nationality, 200),
    role: str(pe.role, 100), experience: str(pe.experience, 4000), motivation: str(pe.motivation, 4000),
    minecraft: str(pe.minecraft, 40),
    divisionPreferences: Array.isArray(a.divisions?.prefs) ? a.divisions.prefs.map((p) => ({ id: str(p?.id, 40), reason: str(p?.reason, 1000) })) : [],
  };
  const hasLegacy = Object.values(legacy).some((v) => (Array.isArray(v) ? v.length : v));
  const status = STATUS_MAP[old?.status] || 'draft';
  return {
    schemaVersion: 3,
    id: str(old?.id, 40) || `APP-${Math.floor(1000 + Math.random() * 8999)}`,
    status,
    statusHistory: Array.isArray(old?.statusHistory)
      ? old.statusHistory.filter((h) => h && STATUS_MAP[h.status]).map((h) => ({ status: STATUS_MAP[h.status], at: str(h.at, 30) }))
      : [],
    character: {
      name: '',                                  // v2 asked for the applicant's real name — kept in legacy, not reused
      callsign: str(id.callsign, 24),
      description: '',
      weapon: '',
      power: str(pe.skills, 600),                // "skills and abilities" ≈ ability description
      accent: hex(ap.accent), accentPreset: str(ap.accentPreset, 20) || 'steel',
      avatar: str(id.avatar, 3_000_000), skin: typeof ap.skin === 'string' ? ap.skin : null, skinName: str(ap.skinName, 120),
      model: null,
    },
    legacy: hasLegacy ? legacy : null,
    reviewerMessage: str(old?.reviewerMessage, 4000),
    replies: Array.isArray(old?.replies) ? old.replies : [],
    welcomeMessage: str(old?.welcomeMessage, 4000),
    assignment: old?.assignedDivision ? { divisionId: str(old.assignedDivision, 40), teamNumber: null } : null,
    personnelId: old?.personnelId ?? null,
    submittedAt: old?.submittedAt ?? null,
    createdAt: old?.createdAt ?? new Date().toISOString(),
    updatedAt: old?.updatedAt ?? new Date().toISOString(),
    seenStatus: old?.seenStatus ? STATUS_MAP[old.seenStatus] ?? null : null,
    profileNotes: str(old?.profileNotes, 600),
    migratedFrom: 'v2',
  };
}

export function migrateStorage() {
  try {
    if (localStorage.getItem(KEYS.v3) !== null) return 'current';
    const raw = localStorage.getItem(KEYS.v2);
    if (raw === null || raw === 'null') return 'none';
    let old;
    try { old = JSON.parse(raw); } catch {
      localStorage.setItem(KEYS.log, JSON.stringify({ at: new Date().toISOString(), result: 'unreadable-v2-kept' }));
      return 'unreadable';
    }
    if (!old || typeof old !== 'object') return 'none';
    localStorage.setItem(KEYS.v3, JSON.stringify(fromV2(old)));
    localStorage.setItem(KEYS.log, JSON.stringify({ at: new Date().toISOString(), result: 'migrated', from: 'v2' }));
    return 'migrated';
  } catch {
    return 'unavailable';
  }
}
