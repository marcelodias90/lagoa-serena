import { defineConfig } from 'vitest/config';

// Testes e2e (API HTTP + banco): test/e2e/*.e2e-spec.ts.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/e2e/**/*.e2e-spec.ts'],
  },
});
