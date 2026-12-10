/**
 * Static file paths. Under Vite (dev and build) everything in public/ is served from the
 * site root. Opened without Vite — e.g. VS Code Live Server serving the project folder —
 * the same files live under public/. `import.meta.env` only exists under Vite, so it
 * tells the two apart. Always reference public files through asset().
 */
const env = import.meta.env;
export const ASSET_BASE = env ? '' : 'public/';
export const asset = (p) => (!p || /^(data:|blob:|https?:|\/\/)/.test(p) ? p : ASSET_BASE + String(p).replace(/^\.?\//, ''));
