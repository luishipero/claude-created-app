// vitest.config.js
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Use happy-dom for browser-like APIs (localStorage, window, etc.)
    // kanban-lib.test.js uses pure Node — happy-dom is a superset so it still works.
    environment: 'happy-dom',

    // Discover all test files automatically
    include: ['tests/**/*.test.{js,jsx,ts,tsx}'],
  },
});
