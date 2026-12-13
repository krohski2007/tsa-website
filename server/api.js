import { createServer } from 'node:http';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { limits, policy } from '../src/data/content.js';
import { REQUIRED } from '../src/pages/recruitment/validation.js';
import { getTeamByNumber, isTeamSealed, publishedRosterEntry } from '../src/data/organization.js';
import { etmiAuth } from './etmi-auth.js';

const { TSA_DISCORD_CLIENT_ID: clientId, TSA_DISCORD_CLIENT_SECRET: clientSecret, TSA_OWNER_DISCORD_ID: owner } = process.env;
const origin = new URL(process.env.TSA_SITE_URL || 'http://127.0.0.1:5173').origin;
if (!clientId || !clientSecret || !/^\d{17,20}$/.test(owner || '')) throw new Error('Configure TSA_DISCORD_CLIENT_ID, TSA_DISCORD_CLIENT_SECRET and TSA_OWNER_DISCORD_ID.');
const callback = `${origin}/api/tsa/callback`;
const db = new DatabaseSync(process.env.TSA_DB_PATH || 'tsa-admin.sqlite');
db.exec(`PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user TEXT NOT NULL, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS oauth_attempts (id TEXT PRIMARY KEY, verifier TEXT NOT NULL, destination TEXT NOT NULL, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS identities (id TEXT PRIMARY KEY, username TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS admins (id TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS applications (owner TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS models (owner TEXT PRIMARY KEY, data BLOB NOT NULL);
  CREATE TABLE IF NOT EXISTS lore_members (id TEXT PRIMARY KEY, teamNumber INTEGER NOT NULL, name TEXT NOT NULL, avatar TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, snapshot TEXT, at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS site (key TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS notices (id TEXT PRIMARY KEY, data TEXT NOT NULL, active INTEGER NOT NULL, at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS presence (id TEXT PRIMARY KEY, person TEXT NOT NULL, section TEXT NOT NULL, seen INTEGER NOT NULL);`);
const authenticateEtmi = etmiAuth(db);

const token = () => randomBytes(32).toString('base64url');
const digest = (value) => createHash('sha256').update(value).digest('base64url');
const stamp = () => new Date().toISOString();
const cookie = (key, value, age) => `${key}=${value}; Path=/api/tsa; HttpOnly; SameSite=Lax; Max-Age=${age}${origin.startsWith('https:') ? '; Secure' : ''}`;
const discordId = (value) => typeof value === 'string' && /^\d{17,20}$/.test(value);
const fields = Object.fromEntries(['name', 'callsign', 'description', 'weapon', 'power'].map((key) => [key, limits[key]]));
const reviewStates = ['pending_review', 'info_requested', 'approved', 'not_selected'];
const selectApp = db.prepare('SELECT data FROM applications WHERE owner = ?');
const updateApp = db.prepare('INSERT INTO applications VALUES (?, ?) ON CONFLICT(owner) DO UPDATE SET data = excluded.data');
const audit = db.prepare('INSERT INTO audit(actor, action, target, snapshot, at) VALUES (?, ?, ?, ?, ?)');

function fail(status, message) { throw Object.assign(new Error(message), { status }); }
function readApp(id) { return JSON.parse(selectApp.get(id)?.data || 'null'); }
function storeApp(id, app) { updateApp.run(id, JSON.stringify(app)); }
function change(actor, action, target, snapshot, save) {
  db.exec('BEGIN IMMEDIATE');
  try { save(); audit.run(actor, action, target, JSON.stringify(snapshot), stamp()); db.exec('COMMIT'); }
  catch (error) { db.exec('ROLLBACK'); throw error; }
}
function json(res, value, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}
function redirect(res, location, cookies = []) {
  res.writeHead(303, { Location: location, 'Set-Cookie': cookies, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  res.end();
}
async function body(req, maxBytes = 20_000_000) {
  if (Number(req.headers['content-length']) > maxBytes) fail(413, 'Request too large');
  let bytes = 0;
  const chunks = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > maxBytes) fail(413, 'Request too large');
    chunks.push(chunk);
  }
  try {
    const input = JSON.parse(Buffer.concat(chunks).toString());
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error();
    return input;
  } catch { fail(400, 'Invalid JSON'); }
}

function startSession(person, previousToken) {
  const id = token();
  db.prepare('DELETE FROM sessions WHERE expires <= ? OR id = ?').run(Date.now(), digest(previousToken || ''));
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(id), JSON.stringify(person), Date.now() + 604800000);
  return cookie('tsa_session', id, 604800);
}
function text(value, max) {
  if (typeof value !== 'string' || value.length > max) fail(400, 'Invalid text field');
  return value.trim();
}
function lore(input) {
  const result = Object.fromEntries(Object.entries(fields).map(([key, max]) => [key, text(input?.[key] ?? '', max)]));
  if (REQUIRED.some((key) => !result[key])) fail(400, 'All required character fields must be filled');
  return result;
}
function image(value, max) {
  return typeof value === 'string' && value.length <= Math.ceil(max * 4 / 3) + 32 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value) ? value : null;
}
function character(input) {
  const result = lore(input);
  for (const key of ['avatar', 'skin']) {
    const value = input?.[key];
    result[key] = image(value, limits[`${key}Bytes`]);
  }
  return { ...result, accent: /^#[0-9a-f]{6}$/i.test(input?.accent) ? input.accent : '#8fb4ff', skinName: text(input?.skinName ?? '', 255), model: null };
}
function readModel(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(value)) fail(400, 'Invalid model');
  const file = Buffer.from(value, 'base64');
  if (file.length < 12 || file.length > limits.modelBytes || file.toString('ascii', 0, 4) !== 'glTF' || file.readUInt32LE(4) !== 2 || file.readUInt32LE(8) !== file.length) fail(400, 'Invalid GLB model');
  return file;
}
function setStatus(app, status) {
  const at = stamp();
  return { ...app, status, updatedAt: at, version: (app.version || 0) + 1,
    statusHistory: app.status === status ? app.statusHistory : [...app.statusHistory, { status, at }] };
}

/* Admin hub: series progress, notices, presence */
const milestoneStates = ['done', 'live', 'next'];
const ONLINE_MS = 75_000;
function pair(value, max, required) {
  const vi = text(value?.vi ?? '', max), en = text(value?.en ?? '', max);
  if (required && !vi) fail(400, 'Vietnamese text is required');
  return { vi, en };
}
function milestonesFrom(input) {
  if (!Array.isArray(input) || !input.length || input.length > 12) fail(400, 'Between 1 and 12 milestones');
  const ids = new Set();
  const list = input.map((m) => {
    const id = typeof m?.id === 'string' && /^[a-z0-9-]{1,32}$/.test(m.id) ? m.id : fail(400, 'Invalid milestone id');
    if (ids.has(id)) fail(400, 'Duplicate milestone id');
    ids.add(id);
    if (!milestoneStates.includes(m.state)) fail(400, 'Invalid milestone state');
    return { id, name: pair(m.name, 40, true), text: pair(m.text, 240, false), state: m.state };
  });
  if (list.filter((m) => m.state === 'live').length > 1) fail(400, 'Only one part can be live');
  return list;
}
const readMilestones = () => JSON.parse(db.prepare("SELECT data FROM site WHERE key = 'milestones'").get()?.data || 'null');
const readNotices = (all) => db.prepare(`SELECT data, active FROM notices ${all ? '' : 'WHERE active = 1'} ORDER BY at DESC LIMIT 30`).all().map(({ data, active }) => ({ ...JSON.parse(data), active: !!active }));
function adminRoster() {
  const now = Date.now();
  const ids = [owner, ...db.prepare('SELECT id FROM admins ORDER BY id').all().map((row) => row.id)];
  return ids.map((id) => {
    const seen = db.prepare('SELECT person, section, seen FROM presence WHERE id = ?').get(id);
    const person = seen ? JSON.parse(seen.person) : null;
    const username = person?.username || db.prepare('SELECT username FROM identities WHERE id = ?').get(id)?.username || '';
    return { id, username, displayName: person?.displayName || username, avatar: person?.avatar || '', role: id === owner ? 'owner' : 'admin',
      section: seen?.section || '', lastSeen: seen ? new Date(seen.seen).toISOString() : null, online: !!seen && now - seen.seen < ONLINE_MS };
  });
}

async function handle(req, res) {
  const url = new URL(req.url, origin);
  const path = url.pathname.replace(/^\/api\/tsa(?=\/)/, '');
  const method = req.method;
  const cookies = Object.fromEntries((req.headers.cookie || '').split('; ').filter(Boolean).map((value) => value.split('=')));
  const session = cookies.tsa_session ? db.prepare('SELECT user FROM sessions WHERE id = ? AND expires > ?').get(digest(cookies.tsa_session), Date.now()) : null;
  const user = session ? { ...JSON.parse(session.user) } : null;
  if (user) user.role = user.id === owner ? 'owner' : db.prepare('SELECT id FROM admins WHERE id = ?').get(user.id) ? 'admin' : 'applicant';
  if (method !== 'GET' && req.headers.origin !== origin) fail(403, 'Invalid origin');

  if (method === 'GET' && path === '/login') {
    const state = token();
    const verifier = token();
    const requested = url.searchParams.get('next');
    const back = ['admin', 'apply', 'status', 'profile'].includes(requested) ? requested : 'apply';
    db.prepare('DELETE FROM oauth_attempts WHERE expires <= ? OR id = ?').run(Date.now(), digest(cookies.tsa_oauth || ''));
    db.prepare('INSERT INTO oauth_attempts VALUES (?, ?, ?, ?)').run(digest(state), verifier, back, Date.now() + 600000);
    const params = new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: callback, scope: 'identify', state,
      code_challenge: digest(verifier), code_challenge_method: 'S256' });
    return redirect(res, `https://discord.com/oauth2/authorize?${params}`, [cookie('tsa_oauth', state, 600)]);
  }
  if (method === 'GET' && path === '/callback') {
    const state = url.searchParams.get('state');
    const attempt = state && state === cookies.tsa_oauth
      ? db.prepare('DELETE FROM oauth_attempts WHERE id = ? AND expires > ? RETURNING verifier, destination').get(digest(state), Date.now())
      : null;
    const clear = cookie('tsa_oauth', '', 0);
    if (!attempt) return redirect(res, '/#/status?oauth=expired', [clear]);
    const { verifier, destination } = attempt;
    const code = url.searchParams.get('code');
    const back = `/#/${destination}`;
    if (url.searchParams.get('error') === 'access_denied') return redirect(res, `${back}?oauth=cancelled`, [clear]);
    if (!code || (url.searchParams.has('iss') && url.searchParams.get('iss') !== 'https://discord.com')) return redirect(res, `${back}?oauth=failed`, [clear]);
    let profile;
    try {
      const exchange = await fetch('https://discord.com/api/v10/oauth2/token', { method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, grant_type: 'authorization_code', redirect_uri: callback, code, code_verifier: verifier }) });
      if (!exchange.ok) throw new Error('Discord token exchange failed');
      const { access_token: accessToken } = await exchange.json();
      if (!accessToken) throw new Error('Discord token unavailable');
      const identity = await fetch('https://discord.com/api/v10/users/@me', { signal: AbortSignal.timeout(10000), headers: { Authorization: `Bearer ${accessToken}` } });
      if (!identity.ok) throw new Error('Discord identity unavailable');
      profile = await identity.json();
      if (!discordId(profile.id) || typeof profile.username !== 'string') throw new Error('Invalid Discord identity');
    } catch { return redirect(res, `${back}?oauth=failed`, [clear]); }
    const person = { id: profile.id, username: profile.username, displayName: profile.global_name || profile.username, avatar: profile.avatar ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png` : '', provider: 'discord' };
    db.prepare('INSERT INTO identities VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET username = excluded.username').run(person.id, person.username);
    return redirect(res, back, [startSession(person, cookies.tsa_session), clear]);
  }
  if (method === 'POST' && (path === '/etmi/register' || path === '/etmi/login')) {
    const person = await authenticateEtmi(await body(req, 4096), { register: path === '/etmi/register', address: req.socket.remoteAddress });
    res.setHeader('Set-Cookie', startSession(person, cookies.tsa_session));
    return json(res, null, path === '/etmi/register' ? 201 : 200);
  }
  if (method === 'GET' && path === '/session') return json(res, { user, application: user ? readApp(user.id) : null });
  if (method === 'GET' && path === '/roster') {
    const rows = db.prepare("SELECT data FROM applications WHERE json_extract(data, '$.rosterPublished') = 1").all();
    const loreMembers = db.prepare('SELECT teamNumber, name, avatar FROM lore_members ORDER BY rowid').all().filter(({ teamNumber }) => {
      const team = getTeamByNumber(teamNumber);
      return team && !isTeamSealed(team);
    });
    return json(res, [...rows.map(({ data }) => publishedRosterEntry(JSON.parse(data))).filter(Boolean), ...loreMembers.map((member) => ({ ...member, kind: 'lore' }))]);
  }
  if (method === 'GET' && path === '/progress') return json(res, { milestones: readMilestones() });
  if (method === 'GET' && path === '/notices') return json(res, readNotices(false));
  if (!user) fail(401, 'Sign in to TSA');
  if (method === 'POST' && path === '/logout') {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(digest(cookies.tsa_session));
    res.setHeader('Set-Cookie', cookie('tsa_session', '', 0));
    return json(res, null);
  }
  if (path === '/application') {
    if (method === 'GET') {
      const application = readApp(user.id);
      if (url.searchParams.has('revision')) return json(res, application ? { id: application.id, version: application.version } : null);
      return json(res, application);
    }
    const input = method === 'DELETE' ? {} : await body(req);
    const current = readApp(user.id);
    if (method === 'POST') {
      if (current && !policy.editableStatuses.includes(current.status)) fail(409, 'Application cannot be edited');
      const submitted = character(input.character);
      const model = input.model ? readModel(input.model) : null;
      if (model) submitted.model = { name: text(input.character.model?.name || 'model.glb', 120), size: model.length, stored: false };
      else if (input.character.model && current?.character.model) submitted.model = current.character.model;
      const at = stamp();
      const initial = current || { schemaVersion: 3, id: `APP-${randomUUID().slice(0, 8).toUpperCase()}`, createdAt: at, submittedAt: at, statusHistory: [], replies: [] };
      const app = setStatus({ ...initial, username: user.username, character: submitted, originalCharacter: initial.originalCharacter || submitted, managed: true }, 'submitted');
      change(user.id, 'submit', user.id, submitted, () => {
        storeApp(user.id, app);
        if (model) db.prepare('INSERT INTO models VALUES (?, ?) ON CONFLICT(owner) DO UPDATE SET data = excluded.data').run(user.id, model);
        else if (!submitted.model) db.prepare('DELETE FROM models WHERE owner = ?').run(user.id);
      });
      return json(res, app);
    }
    if (method === 'PATCH') {
      if (current?.status !== 'info_requested') fail(409, 'A reply was not requested');
      const message = text(input.text, 4000);
      if (!message) fail(400, 'Reply is required');
      const app = setStatus({ ...current, replies: [...current.replies, { at: stamp(), text: message }] }, 'pending_review');
      change(user.id, 'reply', user.id, message, () => storeApp(user.id, app));
      return json(res, app);
    }
    if (method === 'DELETE') {
      if (!current || !policy.canWithdraw.includes(current.status)) fail(409, 'Application cannot be withdrawn');
      change(user.id, 'withdraw', user.id, current, () => {
        db.prepare('DELETE FROM applications WHERE owner = ?').run(user.id);
        db.prepare('DELETE FROM models WHERE owner = ?').run(user.id);
      });
      return json(res, null);
    }
  }
  if (!path.startsWith('/admin/')) fail(404, 'Unknown endpoint');
  if (user.role === 'applicant') fail(403, 'Admin access required');
  if (path === '/admin/presence' && method === 'POST') {
    const { section } = await body(req, 2048);
    const where = typeof section === 'string' && /^[a-z-]{0,24}$/.test(section) ? section : '';
    const person = { username: user.username, displayName: user.displayName, avatar: user.avatar || '' };
    db.prepare('INSERT INTO presence VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET person = excluded.person, section = excluded.section, seen = excluded.seen').run(user.id, JSON.stringify(person), where, Date.now());
    return json(res, null);
  }
  if (path === '/admin/online' && method === 'GET') return json(res, adminRoster());
  if (path === '/admin/progress' && method === 'PUT') {
    const { milestones } = await body(req, 64_000);
    const list = milestonesFrom(milestones);
    change(user.id, 'update_progress', 'milestones', list, () => db.prepare("INSERT INTO site VALUES ('milestones', ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data").run(JSON.stringify(list)));
    return json(res, { milestones: list });
  }
  if (path === '/admin/notices') {
    if (method === 'GET') return json(res, readNotices(true));
    if (method !== 'POST') fail(405, 'Method not allowed');
    const input = await body(req, 8192);
    const notice = { id: randomUUID(), text: pair(input.text, 280, true), tone: input.tone === 'alert' ? 'alert' : 'info', author: user.displayName || user.username, at: stamp() };
    change(user.id, 'post_notice', notice.id, notice, () => db.prepare('INSERT INTO notices VALUES (?, ?, 1, ?)').run(notice.id, JSON.stringify(notice), notice.at));
    return json(res, { ...notice, active: true }, 201);
  }
  if (path.startsWith('/admin/notices/')) {
    const id = path.split('/')[3];
    if (!db.prepare('SELECT id FROM notices WHERE id = ?').get(id)) fail(404, 'Notice not found');
    if (method === 'PATCH') {
      const { active } = await body(req, 1024);
      change(user.id, active ? 'show_notice' : 'hide_notice', id, null, () => db.prepare('UPDATE notices SET active = ? WHERE id = ?').run(active ? 1 : 0, id));
      return json(res, null);
    }
    if (method === 'DELETE') { change(user.id, 'delete_notice', id, null, () => db.prepare('DELETE FROM notices WHERE id = ?').run(id)); return json(res, null); }
    fail(405, 'Method not allowed');
  }
  if (method === 'POST' && path === '/admin/lore-members') {
    const input = await body(req);
    const team = getTeamByNumber(input.teamNumber);
    const name = text(input.name, limits.name);
    const avatar = image(input.avatar, limits.avatarBytes);
    if (!team || isTeamSealed(team) || !name || !avatar) fail(400, 'An open team, name and valid image are required');
    const id = randomUUID();
    const member = { teamNumber: team.number, name, avatar, kind: 'lore' };
    change(user.id, 'add_lore_member', id, { teamNumber: team.number, name }, () => db.prepare('INSERT INTO lore_members VALUES (?, ?, ?, ?)').run(id, team.number, name, avatar));
    return json(res, member, 201);
  }
  if (path === '/admin/applications' && method === 'GET') {
    const rows = db.prepare('SELECT owner, data FROM applications').all();
    return json(res, rows.map((row) => {
      const { id, username, status, character: { name }, updatedAt, assignment, rosterPublished } = JSON.parse(row.data);
      return { owner: row.owner, id, username, status, name, updatedAt, assignment, rosterPublished: !!rosterPublished };
    }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  }
  if (path.startsWith('/admin/applications/')) {
    const [, , , subject, attachment] = path.split('/');
    if (attachment === 'roster' && method === 'PATCH') {
      const input = await body(req);
      const app = readApp(subject);
      const team = getTeamByNumber(input.teamNumber);
      if (!app || app.status !== 'approved') fail(409, 'Only approved applications can join a team roster');
      if (!team || isTeamSealed(team)) fail(400, 'Select an open team');
      if (app.rosterPublished && app.assignment?.teamNumber === team.number) return json(res, publishedRosterEntry(app));
      const next = setStatus({ ...app, assignment: { divisionId: team.divisionId, teamNumber: team.number }, rosterPublished: true }, app.status);
      next.reviewNotice = { version: next.version, status: next.status, at: next.updatedAt };
      change(user.id, 'publish_roster', subject, { before: app.assignment, after: next.assignment }, () => storeApp(subject, next));
      return json(res, publishedRosterEntry(next));
    }
    if (attachment === 'model' && method === 'GET') {
      const model = db.prepare('SELECT data FROM models WHERE owner = ?').get(subject);
      if (!model) fail(404, 'Model not found');
      res.writeHead(200, { 'Content-Type': 'model/gltf-binary', 'Content-Disposition': 'attachment; filename="character.glb"', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      return res.end(Buffer.from(model.data));
    }
    if (method === 'GET') {
      const app = readApp(subject);
      if (!app) fail(404, 'Application not found');
      const history = db.prepare('SELECT actor, action, at FROM audit WHERE target = ? AND at >= ? ORDER BY id DESC').all(subject, app.createdAt);
      return json(res, { ...app, history });
    }
    if (method === 'PATCH') {
      const input = await body(req);
      const app = readApp(subject);
      if (!app) fail(404, 'Application not found');
      if (app.version !== input.version) fail(409, 'Application changed. Refresh before saving.');
      if (!reviewStates.includes(input.status) || (app.status === 'approved' && input.status !== 'approved')) fail(400, 'Invalid review decision');
      const team = input.teamNumber ? getTeamByNumber(input.teamNumber) : null;
      if ((input.teamNumber && !team) || (team && input.status !== 'approved')) fail(400, 'Invalid team assignment');
      const reviewerMessage = text(input.reviewerMessage ?? '', 4000);
      if (input.status === 'info_requested' && !reviewerMessage) fail(400, 'A message is required');
      const officialCharacter = input.status === 'approved' ? { ...app.character, ...lore(input.character) } : null;
      if (officialCharacter && input.character?.avatar !== undefined) {
        const avatar = image(input.character.avatar, limits.avatarBytes);
        if (!avatar && input.character.avatar !== '') fail(400, 'Invalid profile avatar');
        officialCharacter.avatar = avatar || '';
      }
      const assignment = team ? { divisionId: team.divisionId, teamNumber: team.number } : null;
      const personnelId = officialCharacter ? (app.personnelId || app.id.replace(/^APP-/, 'TSA-')) : null;
      const rosterPublished = !!(app.rosterPublished && team && app.assignment?.teamNumber === team.number);
      const next = setStatus({ ...app, character: officialCharacter || app.character, officialCharacter, assignment, rosterPublished, personnelId, reviewerMessage, loreNote: text(input.loreNote ?? '', 4000) }, input.status);
      next.reviewNotice = { version: next.version, status: next.status, at: next.updatedAt };
      change(user.id, input.status === app.status ? 'update' : input.status, subject, { before: app, after: next }, () => storeApp(subject, next));
      return json(res, next);
    }
  }
  if (path === '/admin/access') {
    if (method === 'GET') return json(res, {
      people: adminRoster(),
      history: db.prepare("SELECT actor, action, target, at FROM audit WHERE action IN ('grant_admin', 'revoke_admin') ORDER BY id DESC LIMIT 50").all(),
    });
    if (user.role !== 'owner') fail(403, 'Owner access required');
    const { id } = await body(req);
    if (!discordId(id) || id === owner) fail(400, 'Invalid Discord user ID');
    if (method === 'POST') change(user.id, 'grant_admin', id, null, () => db.prepare('INSERT OR IGNORE INTO admins VALUES (?)').run(id));
    else if (method === 'DELETE') change(user.id, 'revoke_admin', id, null, () => { db.prepare('DELETE FROM admins WHERE id = ?').run(id); db.prepare('DELETE FROM presence WHERE id = ?').run(id); });
    else fail(405, 'Method not allowed');
    return json(res, null);
  }
  fail(404, 'Unknown endpoint');
}

createServer((req, res) => handle(req, res).catch((error) => {
  if (!error.status) console.error(error);
  if (!res.headersSent) json(res, { error: error.status ? error.message : 'Server error', code: error.status ? error.code : undefined }, error.status || 500);
  else res.end();
})).listen(Number(process.env.TSA_API_PORT || 8787), '127.0.0.1');
