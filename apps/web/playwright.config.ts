import { defineConfig, devices } from '@playwright/test';

// Testes e2e do front: navegador de verdade contra a API e o banco locais
// (precisam do Postgres no ar e do seed base). Rodam em série porque
// compartilham o banco. Detalhes em test/e2e/apoio.ts.
export default defineConfig({
  testDir: './test/e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  globalSetup: './test/e2e/limpeza.ts',
  use: {
    baseURL: 'http://localhost:5173',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Mobile-first: o assessor envia pelo celular.
    { name: 'celular', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'pnpm --dir ../api start',
      url: 'http://localhost:3000/auth/me', // 401 já conta como "no ar"
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'pnpm dev --port 5173 --strictPort',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
