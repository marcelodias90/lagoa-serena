import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// Testes e2e (API HTTP + banco): test/e2e/*.e2e-spec.ts.
// Usam o banco local com o seed aplicado (docker compose up -d; prisma db seed).
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/e2e/**/*.e2e-spec.ts'],
    env: loadEnv('test', process.cwd(), ''), // lê apps/api/.env
    fileParallelism: false,
  },
});
