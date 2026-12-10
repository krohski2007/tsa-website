/**
 * PERSONNEL — one referential store for every person on the site (Key Personnel,
 * commanders, captains, members). Teams reference people by id; nothing is copied.
 *
 * Every record below is a SEALED SAMPLE: it contains no name, biography or stats —
 * only length hints for redaction bars. Real records look like:
 *   { id, name, callsign, position: { vi, en }, status, classification, description: { vi, en },
 *     portrait, skins: [], model, weapon, power, essence, keyPersonnel: true, sealed: false }
 * Any single field may be withheld with sealedField(len) from ./sealed.js.
 * Field names match the application → personnel mapping in
 * src/pages/recruitment/mapping.js (name, callsign, description, weapon, power, accent, skin, portrait).
 */
const sealed = (id, extra = {}) => ({
  id, sealed: true, classification: 'restricted', sample: true,
  hint: { name: 10 + ((id.charCodeAt(id.length - 1) * 7) % 9), callsign: 7, position: 12, description: 160 },
  ...extra,
});

const ids = Array.from({ length: 24 }, (_, i) => `s-${String(i + 1).padStart(3, '0')}`);

export const personnel = [
  sealed('s-c01', { keyPersonnel: true, classification: 'classified', role: 'commander' }),
  sealed('s-c02', { keyPersonnel: true, classification: 'classified', role: 'commander' }),
  ...ids.map((id, i) => sealed(id, { keyPersonnel: [0, 11, 14, 19].includes(i) })),
];

const byId = new Map(personnel.map((p) => [p.id, p]));
export const getPerson = (id) => (id ? byId.get(id) ?? null : null);

/** Key Personnel page configuration. Set sealed: false when the archive opens. */
export const keyPersonnel = { sealed: true, sample: true }; // whole archive sealed — set false to open
export const keyPersonnelList = () => personnel.filter((p) => p.keyPersonnel);
