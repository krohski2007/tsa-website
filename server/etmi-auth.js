import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const cost = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const windowMs = 10 * 60 * 1000;
const dummySalt = randomBytes(16);
const dummyHash = randomBytes(64);

function reject(status, code) { throw Object.assign(new Error(code), { status, code }); }

export function etmiAuth(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS etmi_accounts (id TEXT PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE UNIQUE, salt BLOB NOT NULL, password_hash BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS etmi_rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);`);
  const lookup = db.prepare('SELECT * FROM etmi_accounts WHERE username = ?');
  const insert = db.prepare('INSERT OR IGNORE INTO etmi_accounts VALUES (?, ?, ?, ?)');
  const count = db.prepare(`INSERT INTO etmi_rate_limits VALUES (?, 1, ?)
    ON CONFLICT(key) DO UPDATE SET count = count + 1 RETURNING count`);
  const expire = db.prepare('DELETE FROM etmi_rate_limits WHERE expires <= ?');
  const clear = db.prepare('DELETE FROM etmi_rate_limits WHERE key = ?');
  let active = 0;

  return async (input, { register, address }) => {
    const username = typeof input.username === 'string' ? input.username.trim() : '';
    const password = input.password;
    if (!/^[A-Za-z0-9_.-]{3,24}$/.test(username)) reject(400, 'username');
    if (typeof password !== 'string' || !password || password.length > 256 || Buffer.byteLength(password) > 512 || (register && [...password].length < 15)) reject(400, 'password');

    const now = Date.now();
    const key = `account:${username.toLowerCase()}`;
    expire.run(now);
    if (active >= 4 || count.get(`source:${address}`, now + windowMs).count > 100 || count.get(key, now + windowMs).count > 8) reject(429, 'rateLimit');

    const account = lookup.get(username);
    const salt = register ? randomBytes(16) : (account?.salt || dummySalt);
    active++;
    let hash;
    try { hash = await derive(password, salt, 64, cost); }
    finally { active--; }

    if (register) {
      const id = `etmi-${randomUUID()}`;
      if (!insert.run(id, username, salt, hash).changes) reject(409, 'register');
      clear.run(key);
      return { id, username, displayName: username, avatar: '', provider: 'etmi' };
    }

    if (!timingSafeEqual(hash, account?.password_hash || dummyHash) || !account) reject(401, 'credentials');
    clear.run(key);
    return { id: account.id, username: account.username, displayName: account.username, avatar: '', provider: 'etmi' };
  };
}
