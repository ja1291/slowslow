import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// GitHub Pages serves the site from /slowslow/
// index.html = the game, viewer.html = the character viewer
export default defineConfig({
  base: '/slowslow/',
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        viewer: resolve(import.meta.dirname, 'viewer.html'),
      },
    },
  },
});
