import { defineConfig } from 'vite';

// Relative base so the build runs from GitHub Pages sub-paths, static hosts,
// and inside the OpenGame Studio play route without rewriting.
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: { three: ['three'] },
      },
    },
  },
  server: { host: true },
});
