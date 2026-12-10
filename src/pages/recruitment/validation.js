/**
 * Character application validation. Messages are i18n keys.
 * Required: name, description, weapon, power. Optional: callsign, avatar, skin, model, accent.
 */
import { limits } from '../../data/content.js';

export const REQUIRED = ['name', 'description', 'weapon', 'power'];

export function validate(c) {
  const e = {};
  const req = (k) => { if (!String(c[k] ?? '').trim()) e[k] = `apply.errors.${k}Required`; };
  REQUIRED.forEach(req);
  [['name', limits.name], ['callsign', limits.callsign], ['weapon', limits.weapon], ['description', limits.description], ['power', limits.power]]
    .forEach(([k, max]) => { if (String(c[k] ?? '').length > max) e[k] = 'apply.errors.tooLong'; });
  return e;
}
