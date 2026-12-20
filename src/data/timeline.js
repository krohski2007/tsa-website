/**
 * SAMPLE TIMELINE — placeholder parts until the ETERNAL MISSION team publishes the real ones.
 * state: 'done' (released) | 'live' (in progress) | 'next' (announced, not out yet)
 */
export const TIMELINE_IS_SAMPLE = true;
const P = (vi, en) => ({ vi, en });
export const milestones = [
  { id: 'prologue', name: P('Mở đầu', 'Prologue'), state: 'done', text: P('TSA lần đầu xuất hiện. Những vết nứt đầu tiên được ghi nhận.', 'TSA first appears. The first rifts are recorded.') },
  { id: 'part-1', name: P('Phần I', 'Part I'), state: 'live', text: P('Các Division đầu tiên được thành lập và nhận đặc viên mới.', 'The first Divisions are formed and take in new agents.') },
  { id: 'part-2', name: P('Phần II', 'Part II'), state: 'next', text: P('Chưa công bố.', 'Not announced.') },
  { id: 'part-3', name: P('Phần III', 'Part III'), state: 'next', text: P('Chưa công bố.', 'Not announced.') },
];
