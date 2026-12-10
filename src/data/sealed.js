/**
 * SEALING — data-driven restriction at four levels:
 *   page     wiki.sealed / keyPersonnel.sealed
 *   section  category.sealed
 *   record   record.sealed === true  → the record carries NO content, only length hints
 *   field    record.someField === sealedField(len) → that one field is withheld
 *
 * Unreleased text must never be put in these data files: a sealed record holds only
 * numeric length hints so the UI can draw redaction bars of a plausible size.
 * To publish, replace the sealed value with the real value — no UI change needed.
 */
export const sealedField = (len = 12) => Object.freeze({ sealed: true, len });
export const isSealed = (v) => !!(v && typeof v === 'object' && v.sealed === true);

/** Read a field safely: returns { sealed: true, len } or { value }. */
export function readField(record, key, fallbackLen = 12) {
  if (!record) return { sealed: true, len: fallbackLen };
  if (record.sealed === true) return { sealed: true, len: record.hint?.[key] ?? fallbackLen };
  const v = record[key];
  if (isSealed(v)) return { sealed: true, len: v.len ?? fallbackLen };
  return { value: v };
}
