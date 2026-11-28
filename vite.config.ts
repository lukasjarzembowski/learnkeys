import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

export default defineConfig({
  // Relative paths so the app works from any sub-folder (GitHub Pages serves it under /learnkeys/).
  base: './',
  plugins: [preact()],
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
