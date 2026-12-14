/**
 * Site configuration. User-facing text lives in src/locales/*; this file holds
 * names, settings and open product decisions only.
 */
import { G } from '../locales/glossary.js';

export const site = {
  name: G.tsa,
  fullName: G.tsaFull,
  universe: G.universe,
  version: 'Frontend v9.1',
  discordInviteUrl: null, // owner supplies the community invite — links stay hidden until set
  staffContactUrl: null,  // owner supplies the staff contact channel
};

/** Navigation (v8): the eight sections agreed for the rebuild. Order = board number in the menu. */
/** code: a Latin sector name, shown only as decoration (aria-hidden) beside the real label. */
export const nav = [
  { id: 'home', num: '01', code: 'ATRIUM', key: 'nav.home', descKey: 'nav.homeDesc', href: '#/' },
  { id: 'world', num: '02', code: 'MUNDUS', key: 'nav.world', descKey: 'nav.worldDesc', href: '#/world', sealed: true },
  { id: 'organization', num: '03', code: 'ORDO', key: 'nav.organization', descKey: 'nav.organizationDesc', href: '#/organization' },
  { id: 'divisions', num: '04', code: 'LEGIONES', key: 'nav.divisions', descKey: 'nav.divisionsDesc', href: '#/divisions' },
  { id: 'timeline', num: '05', code: 'CHRONICA', key: 'nav.timeline', descKey: 'nav.timelineDesc', href: '#/timeline', sealed: true },
  { id: 'devlog', num: '06', code: 'ANNALES', key: 'nav.devlog', descKey: 'nav.devlogDesc', href: '#/devlog' },
  { id: 'status', num: '07', code: 'STATUS', key: 'nav.status', descKey: 'nav.statusDesc', href: '#/status' },
  { id: 'profile', num: '08', code: 'DOSSIER', key: 'nav.agentProfile', descKey: 'nav.agentProfileDesc', href: '#/profile', gated: true },
];

/**
 * Application statuses (v3). Only draft → submitted happens in this frontend
 * (saved locally, simulated). The others exist so the demo switcher can preview
 * future staff decisions; they are always labelled as demo.
 */
export const STATUSES = ['draft', 'submitted', 'pending_review', 'info_requested', 'approved', 'not_selected'];
export const LOCAL_STATUSES = ['draft', 'submitted'];

/** Open product decisions, kept as configuration. */
export const policy = {
  editableStatuses: ['submitted'],
  canWithdraw: ['submitted', 'pending_review', 'info_requested'],
};

/** Application field limits (section 07). */
export const limits = {
  name: 40, callsign: 24, weapon: 120, description: 500, power: 600,
  avatarBytes: 2 * 1024 * 1024, skinBytes: 2 * 1024 * 1024, modelBytes: 10 * 1024 * 1024,
};

export const accentPresets = [
  { id: 'steel', hex: '#8fb4ff' },
  { id: 'dusk', hex: '#a898ff' },
  { id: 'sage', hex: '#6fd6ae' },
  { id: 'brass', hex: '#eeb56c' },
  { id: 'wine', hex: '#f58fab' },
  { id: 'night', hex: '#62c4ee' },
];
