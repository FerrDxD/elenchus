import { defineConfig } from 'vitest/config';

// Unit tests cover the pure engine, catalog and store-logic modules.
// They run in `node` because none of them touch the DOM; Svelte component
// behaviour is verified by `svelte-check` plus the build.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    reporters: ['default'],
  },
});
