import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['VITE_TSA_LIVE', 'TSA_SITE_URL', 'TSA_API_PORT']);
  const live = env.VITE_TSA_LIVE === 'true';
  const siteUrl = new URL(env.TSA_SITE_URL || 'http://127.0.0.1:5173');
  return {
    base: './',
    server: {
      port: 5173,
      // live sign-in only works on the exact origin the API and Discord expect, so serve and open that host
      host: live ? siteUrl.hostname : undefined,
      strictPort: live,
      open: live ? siteUrl.origin : true,
      proxy: { '/api/tsa': `http://127.0.0.1:${Number(env.TSA_API_PORT || 8787)}` },
    },
    build: {
      target: 'es2020',
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: { manualChunks: { three: ['three'] } },
      },
    },
  };
});
