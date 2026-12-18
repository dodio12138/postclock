import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// base './' so the build works under a GitHub Pages sub-path. Two pages: the app and the docs page.
export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: { main: resolve(import.meta.dirname, 'index.html'), about: resolve(import.meta.dirname, 'about.html') },
    },
  },
});
