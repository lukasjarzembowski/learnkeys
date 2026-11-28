import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { pwaPlugin } from './pwa';

export default defineConfig({
  // Relative paths so the app works from any sub-folder (GitHub Pages serves it under /learnkeys/).
  base: './',
  plugins: [preact(), pwaPlugin()],
  // The music-font chunk (VexFlow + Bravura) is large but only loaded when a staff is shown.
  build: { chunkSizeWarningLimit: 800 },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
