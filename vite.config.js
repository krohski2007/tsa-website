import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['VITE_TSA_LIVE', 'TSA_SITE_URL', 'TSA_API_PORT']);
  return {
    base: './',
    server: {
      port: 5173,
      open: env.VITE_TSA_LIVE === 'true' ? (env.TSA_SITE_URL || 'http://127.0.0.1:5173') : true,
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
