import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    testTimeout: 30_000,
    // As in the 1.x jest config: every test starts with fresh mocks.
    clearMocks: true,
    mockReset: true,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.d.ts', 'src/**/index.ts'],
      reporter: ['text', 'lcov', 'html', 'json-summary'],
      // Enforced by `npm run test:coverage`; the 1.x jest thresholds.
      thresholds: {
        branches: 58,
        functions: 65,
        lines: 70,
        statements: 70,
      },
    },
  },
});
