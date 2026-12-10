/**
 * WIKI / WORLD ARCHIVE — structure only. No lore is written here.
 * Categories are structural placeholders. Every entry is sealed and carries only
 * length hints (title/summary characters, number of sections) for the redacted layout.
 *
 * Publishing an entry later:
 *   { id, sealed: false, title: { vi, en }, summary: { vi, en }, image,
 *     sections: [{ id, heading: { vi, en }, body: [{ vi, en }], sealed?: true }] }
 * A single section can stay sealed with sealed: true (+ hint: { heading, lines }).
 */
export const wiki = { sealed: true, sample: true }; // whole archive sealed — set false to open

const P = (vi, en) => ({ vi, en });
const stub = (id, t, s, n) => ({ id, sealed: true, hint: { title: t, summary: s, sections: n } });

export const categories = [
  { id: 'agency-history', name: P('Lịch sử Agency', 'Agency history'), sealed: false, entries: [stub('ah-1', 22, 120, 4), stub('ah-2', 16, 90, 3)] },
  { id: 'temporal-incidents', name: P('Sự cố thời gian', 'Temporal incidents'), sealed: false, entries: [stub('ti-1', 18, 110, 3), stub('ti-2', 26, 100, 2), stub('ti-3', 14, 80, 2)] },
  { id: 'dimensions', name: P('Chiều không gian', 'Dimensions'), sealed: false, entries: [stub('dm-1', 20, 120, 3)] },
  { id: 'rift', name: 'Rift', sealed: false, entries: [stub('rf-1', 12, 100, 4), stub('rf-2', 24, 90, 2)] },
  { id: 'terminology', name: P('Thuật ngữ', 'Terminology'), sealed: false, entries: [stub('tm-1', 14, 60, 1), stub('tm-2', 10, 70, 1)] },
  { id: 'archives', name: P('Lưu trữ', 'Archives'), sealed: true, entries: [] },
];

export const allEntries = () => categories.filter((c) => !c.sealed).flatMap((c) => c.entries.map((e) => ({ ...e, category: c.id })));
export const getEntry = (id) => allEntries().find((e) => e.id === id) ?? null;
export const getCategory = (id) => categories.find((c) => c.id === id) ?? null;
