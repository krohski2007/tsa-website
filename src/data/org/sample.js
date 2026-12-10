/**
 * SAMPLE ORGANIZATION — structure demonstration only, NOT lore.
 * Division I–IV are the v2 placeholders. Only I and II are open; III and IV are sealed. Team numbers below are arbitrary sample
 * numbers chosen to show that numbering is global (a Division owns e.g. 02, 05, 14).
 * Every person referenced here is a sealed sample record in src/data/personnel.js:
 * no names, no biographies. Delete this file's contents when official data exists.
 */
const P = (vi, en) => ({ vi, en });

export const divisions = [
  { id: 'division-i', number: 1, placeholder: true, name: 'Division I', specialization: P('Ứng phó Rift', 'Rift response'), description: null, mission: null, dimension: null, commanderId: 's-c01', sealed: false, accent: '#5fb0ff', glyph: 'blade', art: null },
  { id: 'division-ii', number: 2, placeholder: true, name: 'Division II', specialization: P('Tình báo thời gian', 'Temporal intelligence'), description: null, mission: null, dimension: null, commanderId: 's-c02', sealed: false, accent: '#a78bff', glyph: 'eye', art: null },
  { id: 'division-iii', number: 3, placeholder: true, name: 'Division III', specialization: P('Hỗ trợ & hậu cần', 'Support & logistics'), description: null, mission: null, dimension: null, commanderId: null, sealed: true, accent: '#4fd9a8', glyph: 'ring', art: null },
  { id: 'division-iv', number: 4, placeholder: true, name: 'Division IV', specialization: null, description: null, mission: null, dimension: null, commanderId: null, sealed: true, accent: '#ffb35f', glyph: 'star', art: null },
];

const team = (number, divisionId, captainId, viceCaptainId, memberIds, status = 'active') => ({
  id: `team-${String(number).padStart(2, '0')}`, number, name: null, specialization: null, description: null,
  divisionId, captainId, viceCaptainId, memberIds, insignia: null, status, sample: true,
});

export const teams = [
  team(2, 'division-i', 's-001', 's-002', ['s-003', 's-004']),
  team(5, 'division-i', 's-005', null, ['s-006', 's-007', 's-008']),
  team(14, 'division-i', 's-009', 's-010', ['s-011']),
  team(1, 'division-ii', 's-012', null, ['s-013', 's-014']),
  team(3, 'division-ii', 's-015', 's-016', ['s-017', 's-018', 's-019']),
  team(11, 'division-ii', null, null, [], 'sealed'),
  team(6, 'division-iii', 's-020', null, ['s-021', 's-022']),
  team(9, 'division-iii', 's-023', null, ['s-024']),
  team(12, 'division-iv', null, null, [], 'sealed'),
];
