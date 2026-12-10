import { clampAccent } from '../../utils/color.js';

/**
 * APPLICATION → PERSONNEL mapping.
 * An accepted character becomes a personnel record with the same field names used in
 * src/data/personnel.js, so the Agent Profile and the character database read both.
 *
 *   application.character.name         → personnel.name
 *   application.character.callsign     → personnel.callsign
 *   application.character.description  → personnel.description
 *   application.character.weapon       → personnel.weapon
 *   application.character.power        → personnel.power
 *   application.character.accent       → personnel.accent
 *   application.character.avatar       → personnel.portrait
 *   application.character.skin         → personnel.skin
 *   application.character.model        → personnel.model   (local file reference only)
 *   application.assignment             → team membership (set by TSA staff, never by the applicant)
 *   application.personnelId            → personnel.id
 *
 * There is no server-side approval here: this is only the shape a backend would produce.
 */
export function applicationToPersonnel(app) {
  const c = app?.character || {};
  return {
    id: app?.personnelId ?? null,
    sealed: false,
    name: c.name || '',
    callsign: c.callsign || '',
    description: c.description || '',
    weapon: c.weapon || '',
    power: c.power || '',
    accent: clampAccent(c.accent || '#8fb4ff'),
    portrait: c.avatar || null,
    skin: c.skin || null,
    model: c.model || null,
    source: { type: 'application', applicationId: app?.id ?? null },
  };
}
