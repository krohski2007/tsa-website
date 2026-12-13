/**
 * SAMPLE ORGANIZATION — structure demonstration only, NOT lore.
 * Division I–IV are the v2 placeholders. Only I and II are open; III and IV are sealed. Team numbers below are arbitrary sample
 * numbers chosen to show that numbering is global (a Division owns e.g. 02, 05, 14).
 * Teams start empty: members and their roles (captain, vice captain, agent or any title) are added by admins
 * from the Division page and stored on the server. Delete this file's contents when official data exists.
 */
const P = (vi, en) => ({ vi, en });

export const divisions = [
  { id: 'division-i', number: 1, placeholder: true, name: 'Division I', specialization: P('Ứng phó Rift', 'Rift response'), description: null, mission: null, dimension: null, commanderId: null, sealed: false, accent: '#5fb0ff', glyph: 'blade', art: null },
  { id: 'division-ii', number: 2, placeholder: true, name: 'Division II', specialization: P('Tình báo thời gian', 'Temporal intelligence'), description: null, mission: null, dimension: null, commanderId: null, sealed: false, accent: '#a78bff', glyph: 'eye', art: null },
  { id: 'division-iii', number: 3, placeholder: true, name: 'Division III', specialization: P('Hỗ trợ & hậu cần', 'Support & logistics'), description: null, mission: null, dimension: null, commanderId: null, sealed: true, accent: '#4fd9a8', glyph: 'ring', art: null },
  { id: 'division-iv', number: 4, placeholder: true, name: 'Division IV', specialization: null, description: null, mission: null, dimension: null, commanderId: null, sealed: true, accent: '#ffb35f', glyph: 'star', art: null },
];

const team = (number, divisionId, status = 'active') => ({
  id: `team-${String(number).padStart(2, '0')}`, number, name: null, specialization: null, description: null,
  divisionId, captainId: null, viceCaptainId: null, memberIds: [], insignia: null, status, sample: true,
});

export const teams = [
  team(2, 'division-i'),
  team(5, 'division-i'),
  team(14, 'division-i'),
  team(1, 'division-ii'),
  team(3, 'division-ii'),
  team(11, 'division-ii', 'sealed'),
  team(6, 'division-iii'),
  team(9, 'division-iii'),
  team(12, 'division-iv', 'sealed'),
];
