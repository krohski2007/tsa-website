/**
 * TSA API: one implementation for both hosts.
 *   - server/api.js     runs it on Node for local development (node:sqlite)
 *   - worker/index.js   runs it on Cloudflare Workers (D1 + KV)
 * It speaks Web-standard Request/Response and reaches storage only through two adapters:
 *   db:    first(sql, ...args) · all(sql, ...args) · run(sql, ...args) → { changes } · atomic([[sql, ...args], ...])
 *   blobs: get(key) → Uint8Array | null · put(key, bytes) · delete(key)      (3D models, up to 10 MB)
 */
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { limits, policy } from '../src/data/content.js';
import { REQUIRED } from '../src/pages/recruitment/validation.js';
import { getTeamByNumber, isTeamSealed, publishedRosterEntry, publicAgentFile, ROLE_MAX } from '../src/data/organization.js';
import { etmiAuth } from './etmi-auth.js';

const token = () => randomBytes(32).toString('base64url');
const digest = (value) => createHash('sha256').update(value).digest('base64url');
const stamp = () => new Date().toISOString();
const discordId = (value) => typeof value === 'string' && /^\d{17,20}$/.test(value);
const fields = Object.fromEntries(['name', 'callsign', 'description', 'weapon', 'power'].map((key) => [key, limits[key]]));
const reviewStates = ['pending_review', 'info_requested', 'approved', 'not_selected'];
const milestoneStates = ['done', 'live', 'next'];
const ONLINE_MS = 75_000;
const GUEST_KEEP_MS = 600_000; // guests' presence rows are pruned after 10 minutes; accounts keep theirs for "last seen"
const BOARD_MAX = 24;
const PINS_MAX = 30;
/** The public handle of an account on the network board: stable, but not its Discord or ET:MI id. */
/** Signature frames for named admins, by Discord username; they only count while the account is an admin. */
const FRAMES = { ender00102: 'flame' };
const frameOf = (username, isAdmin) => (isAdmin && FRAMES[String(username || '').toLowerCase()]) || undefined;
const publicRef = (id) => digest(`person:${id}`).slice(0, 16);
const APP_MAX_CHARS = 1_900_000; // one application row; D1 rows stop at 2 MB

function fail(status, message) { throw Object.assign(new Error(message), { status }); }
function text(value, max) {
  if (typeof value !== 'string' || value.length > max) fail(400, 'Invalid text field');
  return value.trim();
}
function lore(input) {
  const result = Object.fromEntries(Object.entries(fields).map(([key, max]) => [key, text(input?.[key] ?? '', max)]));
  if (REQUIRED.some((key) => !result[key])) fail(400, 'All required character fields must be filled');
  return result;
}
function teamRole(value) {
  const role = text(value ?? 'agent', ROLE_MAX).replace(/\s+/g, ' ') || 'agent';
  return role;
}
function image(value, max) {
  return typeof value === 'string' && value.length <= Math.ceil(max * 4 / 3) + 32 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value) ? value : null;
}
function character(input) {
  const result = lore(input);
  for (const key of ['avatar', 'skin']) result[key] = image(input?.[key], limits[`${key}Bytes`]);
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

const headers = (extra = {}) => ({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra });
function json(value, status = 200, cookies = []) {
  const h = new Headers(headers());
  cookies.forEach((c) => h.append('Set-Cookie', c));
  return new Response(status === 204 ? null : JSON.stringify(value), { status, headers: h });
}
function redirect(location, cookies = []) {
  const h = new Headers({ Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  cookies.forEach((c) => h.append('Set-Cookie', c));
  return new Response(null, { status: 303, headers: h });
}
async function body(request, maxBytes = 20_000_000) {
  if (Number(request.headers.get('content-length')) > maxBytes) fail(413, 'Request too large');
  const raw = await request.arrayBuffer();
  if (raw.byteLength > maxBytes) fail(413, 'Request too large');
  try {
    const input = JSON.parse(new TextDecoder().decode(raw));
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error();
    return input;
  } catch { fail(400, 'Invalid JSON'); }
}

/**
 * config: { clientId, clientSecret, owner, siteUrl?, passwordIterations? }
 * Returns handle(request, { address }) → Response. Paths may start with /api/tsa.
 */
export function createApi({ db, blobs, config }) {
  const { clientId, clientSecret, owner } = config;
  if (!clientId || !clientSecret || !/^\d{17,20}$/.test(owner || '')) throw new Error('Configure TSA_DISCORD_CLIENT_ID, TSA_DISCORD_CLIENT_SECRET and TSA_OWNER_DISCORD_ID.');
  const authenticateEtmi = etmiAuth(db, { iterations: config.passwordIterations });

  const readApp = async (id) => JSON.parse((await db.first('SELECT data FROM applications WHERE owner = ?', id))?.data || 'null');
  const storeApp = (id, app) => {
    const data = JSON.stringify(app);
    if (data.length > APP_MAX_CHARS) fail(413, 'Application images are too large');
    return ['INSERT INTO applications VALUES (?, ?) ON CONFLICT(owner) DO UPDATE SET data = excluded.data', id, data];
  };
  /** Runs the statements and one audit row as a single transaction. */
  const change = (actor, action, target, snapshot, statements) => db.atomic([...statements,
    ['INSERT INTO audit(actor, action, target, snapshot, at) VALUES (?, ?, ?, ?, ?)', actor, action, target, JSON.stringify(snapshot), stamp()]]);
  /** Everyone on a team: published applications and lore members, each with its role. */
  const rosterRows = async () => {
    const rows = await db.all("SELECT data FROM applications WHERE json_extract(data, '$.rosterPublished') = 1");
    const loreMembers = (await db.all('SELECT id, teamNumber, name, avatar FROM lore_members ORDER BY rowid')).filter(({ teamNumber }) => {
      const team = getTeamByNumber(teamNumber);
      return team && !isTeamSealed(team);
    });
    const roles = Object.fromEntries((await db.all('SELECT id, role FROM roster_roles')).map((r) => [r.id, r.role]));
    return [...rows.map(({ data }) => publishedRosterEntry(JSON.parse(data))).filter(Boolean), ...loreMembers.map((member) => ({ ...member, kind: 'lore' }))]
      .map((member) => ({ ...member, role: roles[member.id] || 'agent' }));
  };
  /** An agent's public file, for anyone: only agents an admin has put on an open team. */
  const publicAgent = async (id) => {
    if (!/^[\w-]{1,64}$/.test(id)) fail(404, 'Not found');
    const row = await db.first("SELECT data FROM applications WHERE json_extract(data, '$.rosterPublished') = 1 AND (json_extract(data, '$.personnelId') = ? OR json_extract(data, '$.id') = ?)", id, id);
    const app = row ? JSON.parse(row.data) : null;
    const entry = app ? publishedRosterEntry(app) : null;
    if (!entry) fail(404, 'Not found');
    const role = (await db.first('SELECT role FROM roster_roles WHERE id = ?', entry.id))?.role || 'agent';
    return publicAgentFile(app, role);
  };
  /** One roster member by its public id, with what it takes to change it. */
  const rosterMember = async (id) => {
    const lore = await db.first('SELECT id, teamNumber, name FROM lore_members WHERE id = ?', id);
    if (lore) return { kind: 'lore', id, name: lore.name, teamNumber: lore.teamNumber };
    const row = await db.first("SELECT owner, data FROM applications WHERE json_extract(data, '$.rosterPublished') = 1 AND (json_extract(data, '$.personnelId') = ? OR json_extract(data, '$.id') = ?)", id, id);
    if (!row) fail(404, 'Team member not found');
    const app = JSON.parse(row.data);
    return { kind: 'agent', id, owner: row.owner, app, name: app.character.name, teamNumber: app.assignment?.teamNumber };
  };
  const roleStatement = (id, role) => ['INSERT INTO roster_roles VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET role = excluded.role', id, role];
  const readMilestones = async () => JSON.parse((await db.first("SELECT data FROM site WHERE key = 'milestones'"))?.data || 'null');
  const readNotices = async (all) => (await db.all(`SELECT data, active FROM notices ${all ? '' : 'WHERE active = 1'} ORDER BY at DESC LIMIT 30`))
    .map(({ data, active }) => ({ ...JSON.parse(data), active: !!active }));
  /** Remembers who signed in: name, avatar, first and latest sign-in. */
  const remember = (person) => db.run(`INSERT INTO people VALUES (?, ?, ?, ?, ?, ?, ?, '')
    ON CONFLICT(id) DO UPDATE SET provider = excluded.provider, username = excluded.username, displayName = excluded.displayName, avatar = excluded.avatar, lastLogin = excluded.lastLogin`,
    person.id, person.provider || 'discord', person.username, person.displayName || person.username, person.avatar || '', stamp(), stamp());

  /**
   * Everyone the site knows, by id: people (signed in since accounts were tracked), then older
   * sign-ins still in sessions, Discord identities and ET:MI accounts for anyone not seen again.
   */
  async function directory() {
    const map = {};
    for (const row of await db.all('SELECT id, provider, username, displayName, avatar, firstSeen, lastLogin, note FROM people')) map[row.id] = { ...row };
    const tracked = new Set(Object.keys(map));
    for (const row of await db.all('SELECT user, expires FROM sessions ORDER BY expires')) { // oldest first: the latest sign-in wins
      const person = JSON.parse(row.user);
      if (tracked.has(person.id)) continue;
      const at = new Date(row.expires - 604800000).toISOString();
      map[person.id] = { id: person.id, provider: person.provider || 'discord', username: person.username, displayName: person.displayName || person.username,
        avatar: person.avatar || '', firstSeen: map[person.id]?.firstSeen || at, lastLogin: at, note: '' };
    }
    for (const row of await db.all('SELECT id, username FROM identities')) map[row.id] ||= { id: row.id, provider: 'discord', username: row.username, displayName: row.username, avatar: '', firstSeen: null, lastLogin: null, note: '' };
    for (const row of await db.all('SELECT id, username FROM etmi_accounts')) map[row.id] ||= { id: row.id, provider: 'etmi', username: row.username, displayName: row.username, avatar: '', firstSeen: null, lastLogin: null, note: '' };
    return map;
  }
  async function presenceMap() {
    const now = Date.now();
    return Object.fromEntries((await db.all('SELECT id, person, section, seen FROM presence')).map((row) => [row.id,
      { person: JSON.parse(row.person), section: row.section, lastSeen: new Date(row.seen).toISOString(), online: now - row.seen < ONLINE_MS }]));
  }
  /** Who is on the site right now, for the public board: accounts by name (unless they hide), everyone else as a count. */
  /**
   * Who is on the site right now, for the public board: accounts by name (unless they hide), everyone
   * else as a count. `pins` are public refs the caller pinned: they come back too, online or not
   * (a hidden account reads as offline, with no last-seen time).
   */
  async function onlineBoard(me, pins = []) {
    const now = Date.now();
    const rows = await db.all("SELECT id, person, section, seen FROM presence WHERE seen > ? OR id NOT LIKE 'g:%'", now - ONLINE_MS);
    const admins = new Set((await db.all('SELECT id FROM admins')).map((row) => row.id));
    const roleOf = (id) => (id === owner ? 'owner' : admins.has(id) ? 'admin' : 'member');
    const wanted = new Set(pins);
    const people = [];
    const pinned = [];
    let guests = 0;
    for (const row of rows) {
      const online = now - row.seen < ONLINE_MS;
      const person = JSON.parse(row.person);
      if (person.guest) { if (online) guests += 1; continue; }
      const ref = publicRef(row.id);
      const entry = { ref, name: person.displayName || person.username || '', avatar: person.avatar || '', role: roleOf(row.id), frame: frameOf(person.username, admins.has(row.id)), me: row.id === me };
      const shown = !person.hidden || row.id === me;
      if (wanted.has(ref)) pinned.push(shown ? { ...entry, online, section: online ? row.section : '', seen: new Date(row.seen).toISOString() } : { ...entry, online: false, section: '', seen: null });
      if (!online) continue;
      if (person.hidden) { guests += 1; continue; }
      people.push({ ...entry, online: true, section: row.section });
    }
    const rank = { owner: 0, admin: 1, member: 2 };
    const order = (a, b) => rank[a.role] - rank[b.role] || a.name.localeCompare(b.name);
    people.sort(order);
    pinned.sort((a, b) => b.online - a.online || order(a, b));
    return { total: people.length + guests, guests, people: people.slice(0, BOARD_MAX), more: Math.max(0, people.length - BOARD_MAX),
      pinned, self: me ? publicRef(me) : null };
  }
  /** An account's public profile on the network: who they are, whether they are on, and their agent if one is on a team. */
  async function publicProfile(ref, me) {
    if (!/^[\w-]{16}$/.test(ref)) fail(404, 'Not found');
    const row = (await db.all("SELECT id, person, section, seen FROM presence WHERE id NOT LIKE 'g:%'")).find((r) => publicRef(r.id) === ref);
    if (!row) fail(404, 'Not found');
    const person = JSON.parse(row.person);
    if (person.hidden && row.id !== me) fail(404, 'Not found');
    const online = Date.now() - row.seen < ONLINE_MS;
    const known = await db.first('SELECT firstSeen FROM people WHERE id = ?', row.id);
    const app = await readApp(row.id);
    const entry = publishedRosterEntry(app);
    const teamRole = entry ? (await db.first('SELECT role FROM roster_roles WHERE id = ?', entry.id))?.role || 'agent' : null;
    const admin = await db.first('SELECT id FROM admins WHERE id = ?', row.id);
    return {
      ref, name: person.displayName || person.username || '', avatar: person.avatar || '',
      role: row.id === owner ? 'owner' : admin ? 'admin' : 'member', frame: frameOf(person.username, !!admin), me: row.id === me,
      online, section: online ? row.section : '', seen: new Date(row.seen).toISOString(), firstSeen: known?.firstSeen || null,
      agent: entry ? { id: entry.id, name: entry.name, callsign: entry.callsign, portrait: entry.avatar, teamNumber: entry.teamNumber, teamRole } : null,
    };
  }
  async function adminRoster() {
    const ids = [owner, ...(await db.all('SELECT id FROM admins ORDER BY id')).map((row) => row.id)];
    const [people, seen] = await Promise.all([directory(), presenceMap()]);
    return ids.map((id) => {
      const s = seen[id];
      const person = s?.person || people[id] || null;
      const username = person?.username || '';
      return { id, username, displayName: person?.displayName || username, avatar: person?.avatar || people[id]?.avatar || '', role: id === owner ? 'owner' : 'admin', frame: frameOf(username, id !== owner),
        section: s?.section || '', lastSeen: s?.lastSeen || null, online: !!s?.online };
    });
  }
  /** Every account with its role, application and team, for the hub's accounts list. */
  async function accountList() {
    const [people, seen] = await Promise.all([directory(), presenceMap()]);
    const admins = new Set((await db.all('SELECT id FROM admins')).map((row) => row.id));
    const apps = Object.fromEntries((await db.all(`SELECT owner, json_extract(data, '$.id') AS appId, json_extract(data, '$.status') AS status,
      json_extract(data, '$.character.name') AS name, json_extract(data, '$.assignment.teamNumber') AS teamNumber,
      json_extract(data, '$.assignment.divisionId') AS divisionId, json_extract(data, '$.rosterPublished') AS published,
      json_extract(data, '$.personnelId') AS personnelId, json_extract(data, '$.submittedAt') AS submittedAt, json_extract(data, '$.updatedAt') AS updatedAt
      FROM applications`)).map((row) => [row.owner, row]));
    if (!people[owner]) people[owner] = { id: owner, provider: 'discord', username: '', displayName: '', avatar: '', firstSeen: null, lastLogin: null, note: '' };
    return Object.values(people).map((p) => {
      const app = apps[p.id];
      return { ...p, role: p.id === owner ? 'owner' : admins.has(p.id) ? 'admin' : 'applicant', lastSeen: seen[p.id]?.lastSeen || null, online: !!seen[p.id]?.online,
        application: app ? { id: app.appId, status: app.status, name: app.name, teamNumber: app.teamNumber ?? null, divisionId: app.divisionId ?? null,
          published: !!app.published, personnelId: app.personnelId || null, submittedAt: app.submittedAt, updatedAt: app.updatedAt } : null };
    }).sort((a, b) => String(b.lastLogin || '').localeCompare(String(a.lastLogin || '')));
  }

  async function route(request, { address }) {
    const url = new URL(request.url);
    const origin = config.siteUrl ? new URL(config.siteUrl).origin : url.origin;
    const callback = `${origin}/api/tsa/callback`;
    const cookie = (key, value, age) => `${key}=${value}; Path=/api/tsa; HttpOnly; SameSite=Lax; Max-Age=${age}${origin.startsWith('https:') ? '; Secure' : ''}`;
    const startSession = async (person, previousToken) => {
      const id = token();
      await db.run('DELETE FROM sessions WHERE expires <= ? OR id = ?', Date.now(), digest(previousToken || ''));
      await db.run('INSERT INTO sessions VALUES (?, ?, ?)', digest(id), JSON.stringify(person), Date.now() + 604800000);
      return cookie('tsa_session', id, 604800);
    };

    const path = url.pathname.replace(/^\/api\/tsa(?=\/)/, '');
    const method = request.method;
    const cookies = Object.fromEntries((request.headers.get('cookie') || '').split(/;\s*/).filter(Boolean).map((value) => value.split('=')));
    const session = cookies.tsa_session ? await db.first('SELECT user FROM sessions WHERE id = ? AND expires > ?', digest(cookies.tsa_session), Date.now()) : null;
    const user = session ? { ...JSON.parse(session.user) } : null;
    if (user) user.role = user.id === owner ? 'owner' : (await db.first('SELECT id FROM admins WHERE id = ?', user.id)) ? 'admin' : 'applicant';
    if (method !== 'GET' && request.headers.get('origin') !== origin) fail(403, 'Invalid origin');

    if (method === 'GET' && path === '/login') {
      const state = token();
      const verifier = token();
      const requested = url.searchParams.get('next');
      const back = ['admin', 'apply', 'status', 'profile'].includes(requested) ? requested : 'apply';
      await db.run('DELETE FROM oauth_attempts WHERE expires <= ? OR id = ?', Date.now(), digest(cookies.tsa_oauth || ''));
      await db.run('INSERT INTO oauth_attempts VALUES (?, ?, ?, ?)', digest(state), verifier, back, Date.now() + 600000);
      const params = new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: callback, scope: 'identify', state,
        code_challenge: digest(verifier), code_challenge_method: 'S256' });
      return redirect(`https://discord.com/oauth2/authorize?${params}`, [cookie('tsa_oauth', state, 600)]);
    }
    if (method === 'GET' && path === '/callback') {
      const state = url.searchParams.get('state');
      const attempt = state && state === cookies.tsa_oauth
        ? await db.first('DELETE FROM oauth_attempts WHERE id = ? AND expires > ? RETURNING verifier, destination', digest(state), Date.now())
        : null;
      const clear = cookie('tsa_oauth', '', 0);
      if (!attempt) return redirect('/#/status?oauth=expired', [clear]);
      const { verifier, destination } = attempt;
      const code = url.searchParams.get('code');
      const back = `/#/${destination}`;
      if (url.searchParams.get('error') === 'access_denied') return redirect(`${back}?oauth=cancelled`, [clear]);
      if (!code || (url.searchParams.has('iss') && url.searchParams.get('iss') !== 'https://discord.com')) return redirect(`${back}?oauth=failed`, [clear]);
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
      } catch { return redirect(`${back}?oauth=failed`, [clear]); }
      const person = { id: profile.id, username: profile.username, displayName: profile.global_name || profile.username, avatar: profile.avatar ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png` : '', provider: 'discord' };
      await db.run('INSERT INTO identities VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET username = excluded.username', person.id, person.username);
      await remember(person);
      return redirect(back, [await startSession(person, cookies.tsa_session), clear]);
    }
    if (method === 'POST' && (path === '/etmi/register' || path === '/etmi/login')) {
      const person = await authenticateEtmi(await body(request, 4096), { register: path === '/etmi/register', address });
      await remember(person);
      return json(null, path === '/etmi/register' ? 201 : 200, [await startSession(person, cookies.tsa_session)]);
    }
    if (method === 'GET' && path === '/session') return json({ user, application: user ? await readApp(user.id) : null });
    if (method === 'GET' && path === '/roster') {
      return json(await rosterRows());
    }
    if (method === 'POST' && path === '/presence') {
      // Everyone with the site open says so about every 45 s and gets the board back. Guests are a hash of
      // address and browser, never stored raw; an account can ask to be counted as a guest instead.
      const input = await body(request, 2048);
      const section = typeof input.section === 'string' && /^[a-z-]{0,24}$/.test(input.section) ? input.section : '';
      const pins = Array.isArray(input.pins) ? input.pins.filter((ref) => typeof ref === 'string' && /^[\w-]{16}$/.test(ref)).slice(0, PINS_MAX) : [];
      const now = Date.now();
      const id = user ? user.id : `g:${digest(`${address}|${request.headers.get('user-agent') || ''}`).slice(0, 22)}`;
      const person = user ? { username: user.username, displayName: user.displayName, avatar: user.avatar || '', hidden: input.hidden === true } : { guest: true };
      await db.run('INSERT INTO presence VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET person = excluded.person, section = excluded.section, seen = excluded.seen',
        id, JSON.stringify(person), section, now);
      if (Math.random() < 0.05) await db.run("DELETE FROM presence WHERE id LIKE 'g:%' AND seen < ?", now - GUEST_KEEP_MS);
      return json(await onlineBoard(user?.id, pins));
    }
    if (method === 'GET' && path.startsWith('/agents/')) return json(await publicAgent(decodeURIComponent(path.split('/')[2] || '')));
    if (method === 'GET' && path.startsWith('/people/')) return json(await publicProfile(decodeURIComponent(path.split('/')[2] || ''), user?.id));
    if (method === 'GET' && path === '/progress') return json({ milestones: await readMilestones() });
    if (method === 'GET' && path === '/notices') return json(await readNotices(false));
    if (!user) fail(401, 'Sign in to TSA');
    if (method === 'POST' && path === '/logout') {
      await db.run('DELETE FROM sessions WHERE id = ?', digest(cookies.tsa_session));
      return json(null, 200, [cookie('tsa_session', '', 0)]);
    }
    if (path === '/application') {
      if (method === 'GET') {
        const application = await readApp(user.id);
        if (url.searchParams.has('revision')) return json(application ? { id: application.id, version: application.version } : null);
        return json(application);
      }
      const input = method === 'DELETE' ? {} : await body(request);
      const current = await readApp(user.id);
      if (method === 'POST') {
        if (current && !policy.editableStatuses.includes(current.status)) fail(409, 'Application cannot be edited');
        const submitted = character(input.character);
        const model = input.model ? readModel(input.model) : null;
        if (model) submitted.model = { name: text(input.character.model?.name || 'model.glb', 120), size: model.length, stored: false };
        else if (input.character.model && current?.character.model) submitted.model = current.character.model;
        const at = stamp();
        const initial = current || { schemaVersion: 3, id: `APP-${randomUUID().slice(0, 8).toUpperCase()}`, createdAt: at, submittedAt: at, statusHistory: [], replies: [] };
        const app = setStatus({ ...initial, username: user.username, character: submitted, originalCharacter: initial.originalCharacter || submitted, managed: true }, 'submitted');
        await change(user.id, 'submit', user.id, submitted, [storeApp(user.id, app)]);
        if (model) await blobs.put(`model:${user.id}`, model);
        else if (!submitted.model) await blobs.delete(`model:${user.id}`);
        return json(app);
      }
      if (method === 'PATCH') {
        if (current?.status !== 'info_requested') fail(409, 'A reply was not requested');
        const message = text(input.text, 4000);
        if (!message) fail(400, 'Reply is required');
        const app = setStatus({ ...current, replies: [...current.replies, { at: stamp(), text: message }] }, 'pending_review');
        await change(user.id, 'reply', user.id, message, [storeApp(user.id, app)]);
        return json(app);
      }
      if (method === 'DELETE') {
        if (!current || !policy.canWithdraw.includes(current.status)) fail(409, 'Application cannot be withdrawn');
        await change(user.id, 'withdraw', user.id, current, [['DELETE FROM applications WHERE owner = ?', user.id]]);
        await blobs.delete(`model:${user.id}`);
        return json(null);
      }
    }
    if (!path.startsWith('/admin/')) fail(404, 'Unknown endpoint');
    if (user.role === 'applicant') fail(403, 'Admin access required');

    /* ---------- Admin Hub: presence, progress, notices ---------- */
    const markSeen = (where) => db.run('INSERT INTO presence VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET section = excluded.section, seen = excluded.seen',
      user.id, JSON.stringify({ username: user.username, displayName: user.displayName, avatar: user.avatar || '' }), where, Date.now());
    if (path === '/admin/presence' && method === 'POST') {
      const { section } = await body(request, 2048);
      await markSeen(typeof section === 'string' && /^[a-z-]{0,24}$/.test(section) ? section : '');
      return json(null);
    }
    if (path === '/admin/online' && method === 'GET') { await markSeen('admin'); return json(await adminRoster()); } // whoever asks is looking at the hub
    if (path === '/admin/progress' && method === 'PUT') {
      const { milestones } = await body(request, 64_000);
      const list = milestonesFrom(milestones);
      await change(user.id, 'update_progress', 'milestones', list, [["INSERT INTO site VALUES ('milestones', ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data", JSON.stringify(list)]]);
      return json({ milestones: list });
    }
    if (path === '/admin/notices') {
      if (method === 'GET') return json(await readNotices(true));
      if (method !== 'POST') fail(405, 'Method not allowed');
      const input = await body(request, 8192);
      const notice = { id: randomUUID(), text: pair(input.text, 280, true), tone: input.tone === 'alert' ? 'alert' : 'info', author: user.displayName || user.username, at: stamp() };
      await change(user.id, 'post_notice', notice.id, notice, [['INSERT INTO notices VALUES (?, ?, 1, ?)', notice.id, JSON.stringify(notice), notice.at]]);
      return json({ ...notice, active: true }, 201);
    }
    if (path.startsWith('/admin/notices/')) {
      const id = path.split('/')[3];
      if (!(await db.first('SELECT id FROM notices WHERE id = ?', id))) fail(404, 'Notice not found');
      if (method === 'PATCH') {
        const { active } = await body(request, 1024);
        await change(user.id, active ? 'show_notice' : 'hide_notice', id, null, [['UPDATE notices SET active = ? WHERE id = ?', active ? 1 : 0, id]]);
        return json(null);
      }
      if (method === 'DELETE') { await change(user.id, 'delete_notice', id, null, [['DELETE FROM notices WHERE id = ?', id]]); return json(null); }
      fail(405, 'Method not allowed');
    }

    /* ---------- accounts and activity ---------- */
    if (path === '/admin/accounts' && method === 'GET') return json(await accountList());
    if (path.startsWith('/admin/accounts/') && method === 'PATCH') {
      const id = decodeURIComponent(path.split('/')[3] || '');
      const people = await directory();
      const person = people[id];
      if (!person) fail(404, 'Account not found');
      const note = text((await body(request, 4096)).note ?? '', 1000);
      await change(user.id, 'note_account', id, { note }, [[`INSERT INTO people VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET note = excluded.note`,
        id, person.provider, person.username, person.displayName, person.avatar, person.firstSeen || stamp(), person.lastLogin || stamp(), note]]);
      return json({ note });
    }
    if (path === '/admin/audit' && method === 'GET') {
      const before = Number(url.searchParams.get('before')) || Number.MAX_SAFE_INTEGER;
      const actor = url.searchParams.get('actor') || '';
      const kind = url.searchParams.get('kind') || '';
      const groups = {
        review: ['pending_review', 'info_requested', 'approved', 'not_selected', 'update', 'publish_roster', 'add_lore_member', 'set_role', 'remove_member'],
        content: ['update_progress', 'post_notice', 'hide_notice', 'show_notice', 'delete_notice'],
        access: ['grant_admin', 'revoke_admin', 'note_account'],
        applicant: ['submit', 'reply', 'withdraw'],
      };
      const actions = groups[kind] || [...groups.review, ...groups.content, ...groups.access];
      const rows = await db.all(`SELECT id, actor, action, target, at, CASE
          WHEN action IN ('pending_review', 'info_requested', 'approved', 'not_selected', 'update') THEN json_extract(snapshot, '$.after.character.name')
          WHEN action = 'publish_roster' THEN json_extract(snapshot, '$.after.teamNumber')
          WHEN action IN ('add_lore_member', 'submit', 'remove_member') THEN json_extract(snapshot, '$.name')
          WHEN action = 'set_role' THEN json_extract(snapshot, '$.name') || ' · ' || json_extract(snapshot, '$.role')
          WHEN action = 'post_notice' THEN json_extract(snapshot, '$.text.vi')
          WHEN action = 'note_account' THEN json_extract(snapshot, '$.note')
          WHEN action = 'update_progress' THEN json_array_length(snapshot)
          ELSE NULL END AS detail
        FROM audit WHERE id < ? AND action IN (${actions.map(() => '?').join(', ')})${actor ? ' AND actor = ?' : ''} ORDER BY id DESC LIMIT 41`,
        before, ...actions, ...(actor ? [actor] : []));
      const people = await directory();
      const who = {};
      for (const r of rows) for (const id of [r.actor, r.target]) if (people[id]) who[id] = { name: people[id].displayName || people[id].username, username: people[id].username, avatar: people[id].avatar };
      return json({ entries: rows.slice(0, 40), more: rows.length > 40, people: who });
    }

    /* ---------- review ---------- */
    if (method === 'POST' && path === '/admin/lore-members') {
      const input = await body(request);
      const team = getTeamByNumber(input.teamNumber);
      const name = text(input.name, limits.name);
      const avatar = image(input.avatar, limits.avatarBytes);
      if (!team || isTeamSealed(team) || !name || !avatar) fail(400, 'An open team, name and valid image are required');
      const role = teamRole(input.role);
      const id = randomUUID();
      await change(user.id, 'add_lore_member', id, { teamNumber: team.number, name, role }, [['INSERT INTO lore_members VALUES (?, ?, ?, ?)', id, team.number, name, avatar], roleStatement(id, role)]);
      return json({ id, teamNumber: team.number, name, avatar, kind: 'lore', role }, 201);
    }
    if (path.startsWith('/admin/roster/')) {
      const member = await rosterMember(decodeURIComponent(path.split('/')[3] || ''));
      if (method === 'PATCH') {
        const role = teamRole((await body(request, 4096)).role);
        await change(user.id, 'set_role', member.id, { name: member.name, teamNumber: member.teamNumber, role }, [roleStatement(member.id, role)]);
        return json({ id: member.id, role });
      }
      if (method === 'DELETE') {
        const statements = [['DELETE FROM roster_roles WHERE id = ?', member.id]];
        if (member.kind === 'lore') statements.push(['DELETE FROM lore_members WHERE id = ?', member.id]);
        else statements.push(storeApp(member.owner, setStatus({ ...member.app, rosterPublished: false }, member.app.status)));
        await change(user.id, 'remove_member', member.id, { name: member.name, teamNumber: member.teamNumber }, statements);
        return json(null, 204);
      }
    }
    if (path === '/admin/applications' && method === 'GET') {
      const rows = await db.all('SELECT owner, data FROM applications');
      return json(rows.map((row) => {
        const { id, username, status, character: { name }, updatedAt, assignment, rosterPublished } = JSON.parse(row.data);
        return { owner: row.owner, id, username, status, name, updatedAt, assignment, rosterPublished: !!rosterPublished };
      }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
    }
    if (path.startsWith('/admin/applications/')) {
      const [, , , subject, attachment] = path.split('/');
      if (attachment === 'roster' && method === 'PATCH') {
        const input = await body(request);
        const app = await readApp(subject);
        const team = getTeamByNumber(input.teamNumber);
        if (!app || app.status !== 'approved') fail(409, 'Only approved applications can join a team roster');
        if (!team || isTeamSealed(team)) fail(400, 'Select an open team');
        const role = teamRole(input.role);
        if (app.rosterPublished && app.assignment?.teamNumber === team.number) {
          const entry = publishedRosterEntry(app);
          await change(user.id, 'set_role', entry.id, { name: entry.name, teamNumber: team.number, role }, [roleStatement(entry.id, role)]);
          return json({ ...entry, role });
        }
        const next = setStatus({ ...app, assignment: { divisionId: team.divisionId, teamNumber: team.number }, rosterPublished: true }, app.status);
        next.reviewNotice = { version: next.version, status: next.status, at: next.updatedAt };
        const entry = publishedRosterEntry(next);
        await change(user.id, 'publish_roster', subject, { before: app.assignment, after: next.assignment, role }, [storeApp(subject, next), roleStatement(entry.id, role)]);
        return json({ ...entry, role });
      }
      if (attachment === 'model' && method === 'GET') {
        const model = await blobs.get(`model:${subject}`);
        if (!model) fail(404, 'Model not found');
        return new Response(model, { headers: { 'Content-Type': 'model/gltf-binary', 'Content-Disposition': 'attachment; filename="character.glb"', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
      }
      if (method === 'GET') {
        const app = await readApp(subject);
        if (!app) fail(404, 'Application not found');
        const history = await db.all('SELECT actor, action, at FROM audit WHERE target = ? AND at >= ? ORDER BY id DESC', subject, app.createdAt);
        return json({ ...app, history });
      }
      if (method === 'PATCH') {
        const input = await body(request);
        const app = await readApp(subject);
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
        await change(user.id, input.status === app.status ? 'update' : input.status, subject, { before: app, after: next }, [storeApp(subject, next)]);
        return json(next);
      }
    }

    /* ---------- admin access: everyone sees it, only the owner changes it ---------- */
    if (path === '/admin/access') {
      if (method === 'GET') return json({
        people: await adminRoster(),
        history: await db.all("SELECT actor, action, target, at FROM audit WHERE action IN ('grant_admin', 'revoke_admin') ORDER BY id DESC LIMIT 50"),
      });
      if (user.role !== 'owner') fail(403, 'Owner access required');
      const { id } = await body(request);
      if (!discordId(id) || id === owner) fail(400, 'Invalid Discord user ID');
      if (method === 'POST') await change(user.id, 'grant_admin', id, null, [['INSERT OR IGNORE INTO admins VALUES (?)', id]]);
      else if (method === 'DELETE') await change(user.id, 'revoke_admin', id, null, [['DELETE FROM admins WHERE id = ?', id], ['DELETE FROM presence WHERE id = ?', id]]);
      else fail(405, 'Method not allowed');
      return json(null);
    }
    fail(404, 'Unknown endpoint');
  }

  return async function handle(request, meta = {}) {
    try { return await route(request, meta); }
    catch (error) {
      if (!error.status) console.error(error);
      return json({ error: error.status ? error.message : 'Server error', code: error.status ? error.code : undefined }, error.status || 500);
    }
  };
}
