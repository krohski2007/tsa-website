/**
 * TSA on Cloudflare Workers: the site (dist/, served as static assets) and the API on one origin.
 * /api/tsa/* runs the shared app (server/app.js) on D1 (env.DB) and KV (env.BLOBS, 3D models);
 * everything else is a static file.
 * Secrets: TSA_DISCORD_CLIENT_ID, TSA_DISCORD_CLIENT_SECRET, TSA_OWNER_DISCORD_ID (wrangler secret put).
 */
import { createApi } from '../server/app.js';

let api = null;
function getApi(env) {
  if (api) return api;
  const db = {
    first: (sql, ...args) => env.DB.prepare(sql).bind(...args).first(),
    all: async (sql, ...args) => (await env.DB.prepare(sql).bind(...args).all()).results,
    run: async (sql, ...args) => ({ changes: (await env.DB.prepare(sql).bind(...args).run()).meta.changes }),
    atomic: (statements) => env.DB.batch(statements.map(([sql, ...args]) => env.DB.prepare(sql).bind(...args))), // a batch is one transaction
  };
  const blobs = {
    get: async (key) => { const value = await env.BLOBS.get(key, 'arrayBuffer'); return value ? new Uint8Array(value) : null; },
    put: (key, bytes) => env.BLOBS.put(key, bytes),
    delete: (key) => env.BLOBS.delete(key),
  };
  api = createApi({ db, blobs, config: {
    clientId: env.TSA_DISCORD_CLIENT_ID, clientSecret: env.TSA_DISCORD_CLIENT_SECRET, owner: env.TSA_OWNER_DISCORD_ID,
    siteUrl: env.TSA_SITE_URL || undefined, passwordIterations: Number(env.TSA_PASSWORD_ITERATIONS) || undefined,
  } });
  return api;
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/tsa/')) {
      try { return await getApi(env)(request, { address: request.headers.get('cf-connecting-ip') || '' }); }
      catch (error) { console.error(error); return Response.json({ error: 'Server not configured' }, { status: 500 }); }
    }
    return env.ASSETS.fetch(request);
  },
};
