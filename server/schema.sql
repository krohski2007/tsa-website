-- TSA API schema. Used by the local Node server (server/api.js) and by Cloudflare D1
-- (npm run db:init). Every statement is safe to run again.
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS oauth_attempts (id TEXT PRIMARY KEY, verifier TEXT NOT NULL, destination TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS identities (id TEXT PRIMARY KEY, username TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS admins (id TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS applications (owner TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS lore_members (id TEXT PRIMARY KEY, teamNumber INTEGER NOT NULL, name TEXT NOT NULL, avatar TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, snapshot TEXT, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS site (key TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS notices (id TEXT PRIMARY KEY, data TEXT NOT NULL, active INTEGER NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS presence (id TEXT PRIMARY KEY, person TEXT NOT NULL, section TEXT NOT NULL, seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS etmi_accounts (id TEXT PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE UNIQUE, salt BLOB NOT NULL, password_hash BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS etmi_rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS audit_target ON audit(target);
-- a team member's role: captain, vice, agent or any title an admin writes; keyed by roster id (personnel id or lore id)
CREATE TABLE IF NOT EXISTS roster_roles (id TEXT PRIMARY KEY, role TEXT NOT NULL);
-- every account that has signed in (Discord or ET:MI), with an admin's private note
CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, provider TEXT NOT NULL, username TEXT NOT NULL, displayName TEXT NOT NULL, avatar TEXT NOT NULL, firstSeen TEXT NOT NULL, lastLogin TEXT NOT NULL, note TEXT NOT NULL DEFAULT '');
