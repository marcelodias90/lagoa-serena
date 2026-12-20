import { defineConfig, devices } from '@playwright/test';

// E2E_URL aponta para um ambiente já no ar (ex.: o Docker em
// http://localhost:8080). Sem ela, sobe a API e o Vite locais.
const URL_E2E = process.env.E2E_URL ?? 'http://localhost:5173';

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
    baseURL: URL_E2E,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Mobile-first: o assessor envia pelo celular.
    { name: 'celular', use: { ...devices['Pixel 7'] } },
  ],
  webServer: process.env.E2E_URL
    ? undefined
    : [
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
