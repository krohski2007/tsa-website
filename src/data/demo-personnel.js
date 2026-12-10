/**
 * DEMO — simulated identity and demo record values. Never a real person.
 * auth.js returns demoUser; there is no Discord OAuth in this frontend.
 */
export const demoUser = {
  id: 'discord-demo-0001',
  username: 'demo.agent',
  displayName: 'Demo Agent',
  avatar: null,
};

/** Values staff would set on approval. Shown only in the demo "approved" state. */
export const demoRecord = {
  personnelId: 'DEMO-0001',
  assignment: { divisionId: 'division-i', teamNumber: 14 }, // sample organization
};
