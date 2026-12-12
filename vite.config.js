import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { port: 5173, open: true, proxy: { '/api/tsa': 'http://127.0.0.1:8787' } },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: { manualChunks: { three: ['three'] } },
    },
  },
});
