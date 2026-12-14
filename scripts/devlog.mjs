/**
 * Writes public/devlog.json from the git history, for the Devlog page (#/devlog).
 * Runs before `dev` and every build, so a deploy carries the log up to the deployed commit.
 *
 * A commit's entries come from "Devlog:" lines in its message (see CLAUDE.md → Commits):
 *   Devlog(new): …   Devlog(improve): …   Devlog(fix): …   Devlog: …   (type guessed from the subject)
 *   Devlog: -        keeps the commit off the devlog
 * Older commits use src/data/devlog-notes.js; anything else shows its subject, except tooling commits.
 * Only the short hash, date and these texts are published: no author names or e-mails.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { notes, HIDE } from '../src/data/devlog-notes.js';

const OUT = new URL('../public/devlog.json', import.meta.url);
const TYPES = ['new', 'improve', 'fix'];
const LINE = /^Devlog(?:\((new|improve|fix)\))?:\s*(.+)$/;
const TOOLING = /^(CI|Test|Docs|Dev)\b|\[skip ci\]/i;
const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' });

function guess(subject) {
  if (/\b(fix|fixes|fixed|restore|repair|bug)\b/i.test(subject)) return 'fix';
  if (/^(add|new|introduce|launch|create|publish|let|show|run)\b/i.test(subject)) return 'new';
  return 'improve';
}

function entriesOf({ short, subject, body }) {
  const lines = body.split('\n').map((line) => line.trim().match(LINE)).filter(Boolean);
  if (lines.length) {
    return lines
      .filter(([, , text]) => text !== '-' && text.toLowerCase() !== 'skip')
      .map(([, type, text]) => ({ type: type || guess(subject), text: text.trim() }));
  }
  const note = notes[short];
  if (note === HIDE) return [];
  if (note) return note.map(([type, text]) => ({ type: TYPES.includes(type) ? type : 'improve', text }));
  if (TOOLING.test(subject)) return [];
  return [{ type: guess(subject), text: subject }];
}

let log = '';
try {
  // fields: full hash, short hash, ISO date, subject, body; records end with \x1e
  log = execFileSync('git', ['log', '--no-merges', '--format=%H%x1f%h%x1f%cI%x1f%s%x1f%b%x1e'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
} catch {
  // No git here (a copied folder, a shallow CI checkout without history): keep any file that exists.
  if (existsSync(OUT)) process.exit(0);
}

const releases = new Map();
let total = 0;
for (const record of log.split('\x1e')) {
  const [hash, short, at, subject, body = ''] = record.replace(/^\n/, '').split('\x1f');
  if (!hash) continue;
  const items = entriesOf({ short: short.slice(0, 7), subject, body });
  if (!items.length) continue;
  const date = day.format(new Date(at));
  if (!releases.has(date)) releases.set(date, { date, items: [] });
  releases.get(date).items.push(...items.map((item) => ({ ...item, sha: short.slice(0, 7), at })));
  total += items.length;
}

mkdirSync(new URL('../public/', import.meta.url), { recursive: true });
writeFileSync(OUT, `${JSON.stringify({ generated: new Date().toISOString(), total, releases: [...releases.values()] })}\n`);
console.log(`devlog: ${total} entries in ${releases.size} releases`);
