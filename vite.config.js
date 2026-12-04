import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// GitHub Pages serves the site from /slowslow/
// index.html = the game, viewer.html = the character viewer
// Every build gets an id; it's baked into the game and written to version.json, so an open game
// can notice a newer deploy and ask the player to reload (James 2026-12-04).
const BUILD = `${Date.now().toString(36)}`;

export default defineConfig({
  base: '/slowslow/',
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [{
    name: 'version-file',
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) }); },
  }],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        viewer: resolve(import.meta.dirname, 'viewer.html'),
      },
    },
  },
});
