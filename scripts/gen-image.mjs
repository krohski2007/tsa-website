// Generate an image with Cloudflare Workers AI (FLUX.1 schnell, free daily allowance).
//
//   npm run gen-image -- "a glowing time rift over a stone castle, night"
//   npm run gen-image -- "..." --name rift-hero --steps 8 --seed 42
//
// Needs CF_ACCOUNT_ID and CF_API_TOKEN in .env (see .env.example).
// Saves a 1024x1024 JPEG to art-source/generated/.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MODEL = '@cf/black-forest-labs/flux-1-schnell';
const OUT_DIR = join(import.meta.dirname, '..', 'art-source', 'generated');

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const name = opt('name');
const steps = Number(opt('steps') ?? 6);
const seed = opt('seed');
const prompt = args.join(' ').trim();

const { CF_ACCOUNT_ID, CF_API_TOKEN } = process.env;
if (!CF_ACCOUNT_ID || !CF_API_TOKEN) {
  console.error('Missing CF_ACCOUNT_ID or CF_API_TOKEN. Copy .env.example to .env and fill both in.');
  process.exit(1);
}
if (!prompt) {
  console.error('Usage: npm run gen-image -- "your prompt" [--name file-name] [--steps 1-8] [--seed n]');
  process.exit(1);
}
if (!(steps >= 1 && steps <= 8)) {
  console.error('--steps must be between 1 and 8.');
  process.exit(1);
}

const body = { prompt, steps };
if (seed !== undefined) body.seed = Number(seed);

const res = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/ai/run/${MODEL}`,
  {
    method: 'POST',
    headers: { Authorization: `Bearer ${CF_API_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  },
);
const data = await res.json().catch(() => null);
if (!res.ok || !data?.success || !data.result?.image) {
  const why = data?.errors?.map((e) => e.message).join('; ') || `HTTP ${res.status}`;
  console.error(`Cloudflare refused the request: ${why}`);
  if (res.status === 401 || res.status === 403) console.error('Check the token has the "Workers AI" permission and the account ID is right.');
  if (res.status === 429) console.error('Daily free allowance used up; try again tomorrow.');
  process.exit(1);
}

const slug = (name || prompt)
  .toLowerCase()
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  .slice(0, 48) || 'image';
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
mkdirSync(OUT_DIR, { recursive: true });
const file = join(OUT_DIR, `${slug}-${stamp}.jpg`);
writeFileSync(file, Buffer.from(data.result.image, 'base64'));
console.log(file);
