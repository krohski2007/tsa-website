/**
 * ET:MI accounts: username + password, beside Discord sign-in.
 * Passwords are hashed with PBKDF2-SHA256 and stored as "pbkdf2$<iterations>$<salt>$<hash>"
 * (base64url), so the cost can be raised later without breaking old accounts.
 * PBKDF2 because Cloudflare Workers cap the CPU time of a request; accounts made by the
 * earlier local server (scrypt, binary salt) still sign in on Node.
 */
import { pbkdf2, scrypt, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { promisify } from 'node:util';

const derivePbkdf2 = promisify(pbkdf2);
const deriveScrypt = promisify(scrypt);
const windowMs = 10 * 60 * 1000;

function reject(status, code) { throw Object.assign(new Error(code), { status, code }); }
const b64 = (bytes) => Buffer.from(bytes).toString('base64url');

async function hashPassword(password, iterations) {
  const salt = randomBytes(16);
  const hash = await derivePbkdf2(password, salt, iterations, 32, 'sha256');
  return `pbkdf2$${iterations}$${b64(salt)}$${b64(hash)}`;
}

async function verify(password, account, iterations) {
  if (!account) { await derivePbkdf2(password, 'tsa-dummy-salt', iterations, 32, 'sha256'); return false; } // same cost either way
  const stored = account.password_hash;
  if (typeof stored === 'string' && stored.startsWith('pbkdf2$')) {
    const [, rounds, salt, hash] = stored.split('$');
    const expected = Buffer.from(hash, 'base64url');
    const actual = await derivePbkdf2(password, Buffer.from(salt, 'base64url'), Number(rounds), expected.length, 'sha256');
    return timingSafeEqual(actual, expected);
  }
  // legacy local accounts: scrypt with a binary salt and hash
  const expected = Buffer.from(stored);
  const actual = await deriveScrypt(password, Buffer.from(account.salt), expected.length, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
  return timingSafeEqual(actual, expected);
}

/** db: the async adapter from app.js. Returns authenticate(input, { register, address }). */
export function etmiAuth(db, { iterations = 100_000 } = {}) {
  let active = 0;
  const count = async (key, expires) => (await db.first(`INSERT INTO etmi_rate_limits VALUES (?, 1, ?)
    ON CONFLICT(key) DO UPDATE SET count = count + 1 RETURNING count`, key, expires)).count;

  return async (input, { register, address }) => {
    const username = typeof input.username === 'string' ? input.username.trim() : '';
    const password = input.password;
    if (!/^[A-Za-z0-9_.-]{3,24}$/.test(username)) reject(400, 'username');
    if (typeof password !== 'string' || !password || password.length > 256 || Buffer.byteLength(password) > 512 || (register && [...password].length < 15)) reject(400, 'password');

    const now = Date.now();
    const key = `account:${username.toLowerCase()}`;
    await db.run('DELETE FROM etmi_rate_limits WHERE expires <= ?', now);
    if (active >= 4 || await count(`source:${address}`, now + windowMs) > 100 || await count(key, now + windowMs) > 8) reject(429, 'rateLimit');

    active++;
    try {
      if (register) {
        const id = `etmi-${randomUUID()}`;
        const hash = await hashPassword(password, iterations);
        const { changes } = await db.run('INSERT OR IGNORE INTO etmi_accounts VALUES (?, ?, ?, ?)', id, username, '', hash);
        if (!changes) reject(409, 'register');
        await db.run('DELETE FROM etmi_rate_limits WHERE key = ?', key);
        return { id, username, displayName: username, avatar: '', provider: 'etmi' };
      }
      const account = await db.first('SELECT * FROM etmi_accounts WHERE username = ?', username);
      if (!(await verify(password, account, iterations)) || !account) reject(401, 'credentials');
      await db.run('DELETE FROM etmi_rate_limits WHERE key = ?', key);
      return { id: account.id, username: account.username, displayName: account.username, avatar: '', provider: 'etmi' };
    } finally { active--; }
  };
}
