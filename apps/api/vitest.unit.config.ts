import { defineConfig } from 'vitest/config';

/** Pure unit tests only: no Postgres required (the full suite in vitest.config.ts migrates a test database). */
export default defineConfig({
  test: {
    environment: 'node',
    include: [
      'test/valuation.test.ts',
      'test/price-advice.test.ts',
      'test/deals-providers.test.ts',
      'test/deals-importer.test.ts',
      'test/gov-streets.test.ts',
      'test/scoring.test.ts',
    ],
    setupFiles: ['test/setup.ts'],
    testTimeout: 20000,
  },
});
