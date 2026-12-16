import { defineConfig } from 'vite';

// base './' so the build works from any path (GitHub Pages included)
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1500, target: 'esnext' },
});
