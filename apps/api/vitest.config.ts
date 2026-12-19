import { defineConfig } from 'vitest/config';

// Testes unitários: test/unit/<módulo>/*.spec.ts (espelha src/modules/<módulo>).
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/unit/**/*.spec.ts'],
  },
});
