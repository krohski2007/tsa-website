/**
 * Local TSA API for development: the shared app (server/app.js) on Node's http server and
 * node:sqlite. Production runs the same app on Cloudflare (worker/index.js).
 *   npm run dev:api     (reads .env)
 */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createApi } from './app.js';

const env = process.env;
const siteUrl = env.TSA_SITE_URL || 'http://127.0.0.1:5173';
const sqlite = new DatabaseSync(env.TSA_DB_PATH || 'tsa-admin.sqlite');
sqlite.exec('PRAGMA journal_mode = WAL;');
sqlite.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
sqlite.exec('CREATE TABLE IF NOT EXISTS models (owner TEXT PRIMARY KEY, data BLOB NOT NULL);'); // local stand-in for KV

const prepared = new Map();
const stmt = (sql) => { if (!prepared.has(sql)) prepared.set(sql, sqlite.prepare(sql)); return prepared.get(sql); };
const db = {
  first: async (sql, ...args) => stmt(sql).get(...args) ?? null,
  all: async (sql, ...args) => stmt(sql).all(...args),
  run: async (sql, ...args) => ({ changes: Number(stmt(sql).run(...args).changes) }),
  atomic: async (statements) => {
    sqlite.exec('BEGIN IMMEDIATE');
    try { for (const [sql, ...args] of statements) stmt(sql).run(...args); sqlite.exec('COMMIT'); }
    catch (error) { sqlite.exec('ROLLBACK'); throw error; }
  },
};
const blobs = {
  get: async (key) => { const row = stmt('SELECT data FROM models WHERE owner = ?').get(key); return row ? new Uint8Array(row.data) : null; },
  put: async (key, bytes) => { stmt('INSERT INTO models VALUES (?, ?) ON CONFLICT(owner) DO UPDATE SET data = excluded.data').run(key, bytes); },
  delete: async (key) => { stmt('DELETE FROM models WHERE owner = ?').run(key); },
};

const handle = createApi({ db, blobs, config: {
  clientId: env.TSA_DISCORD_CLIENT_ID, clientSecret: env.TSA_DISCORD_CLIENT_SECRET, owner: env.TSA_OWNER_DISCORD_ID, siteUrl,
} });

createServer(async (req, res) => {
  try {
    const hasBody = !['GET', 'HEAD'].includes(req.method);
    const request = new Request(new URL(req.url, siteUrl), {
      method: req.method,
      headers: Object.entries(req.headers).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, v]])),
      body: hasBody ? req : undefined,
      duplex: hasBody ? 'half' : undefined,
    });
    const response = await handle(request, { address: req.socket.remoteAddress });
    const headers = {};
    response.headers.forEach((value, key) => { if (key !== 'set-cookie') headers[key] = value; });
    const cookies = response.headers.getSetCookie();
    if (cookies.length) headers['set-cookie'] = cookies;
    res.writeHead(response.status, headers);
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end('{"error":"Server error"}');
  }
}).listen(Number(env.TSA_API_PORT || 8787), '127.0.0.1');
