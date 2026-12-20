import { devices, expect, type Browser, type Page } from '@playwright/test';

// Usuários do seed base (senha de todos: senha123).
export const USUARIO = {
  saude: 'saude@lagoa.test',
  obras: 'obras@lagoa.test',
  cultura: 'cultura@lagoa.test',
  editora: 'editora@secom.test',
  ana: 'ana@secom.test',
  bruno: 'bruno@secom.test',
} as const;

// Toda pauta criada nos testes começa com este prefixo: é por ele que o
// script de limpeza (apps/api/prisma/limpar-e2e.ts) as encontra.
export const titulo = (texto: string) =>
  `E2E · ${texto} ${Date.now() % 100000}`;

// Data em São Paulo daqui a N dias corridos, como 'AAAA-MM-DD'.
export function diaSP(daqui: number): string {
  const hoje = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(new Date());
  const d = new Date(`${hoje}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + daqui);
  return d.toISOString().slice(0, 10);
}

export async function entrar(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill('senha123');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/pautas$/);
}

// Cada pessoa num contexto separado (cookies próprios), no mesmo celular
// do projeto.
export async function sessao(browser: Browser, email: string) {
  const ctx = await browser.newContext({
    ...devices['Pixel 7'],
    baseURL: process.env.E2E_URL ?? 'http://localhost:5173',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  });
  const page = await ctx.newPage();
  await entrar(page, email);
  return page;
}

export interface DadosPauta {
  titulo: string;
  tipo?: 'Evento' | 'Informativo';
  dataEvento?: string;
  justificativa?: string;
  secretaria?: string; // só para o editor
}

// Preenche e envia o formulário pela tela. Devolve o id da pauta criada.
export async function criarPauta(page: Page, d: DadosPauta): Promise<string> {
  await page.goto('/pautas/nova');
  if (d.secretaria) {
    await page
      .getByLabel('Em nome de qual secretaria?')
      .selectOption({ label: d.secretaria });
  }
  if (d.tipo === 'Informativo') {
    await page.getByText('Informativo', { exact: true }).click();
  }
  await page.getByLabel('Título').fill(d.titulo);
  await page
    .getByLabel('Descrição')
    .fill('Atendimentos gratuitos de pressão, glicemia e vacinação.');
  if (d.tipo !== 'Informativo') {
    await page.getByLabel('Data do evento').fill(d.dataEvento ?? diaSP(40));
    await page.getByLabel(/^Horário/).fill('08:30');
  }
  if (d.justificativa) {
    await page.getByLabel('Por que é urgente?').fill(d.justificativa);
  }
  await page.getByLabel(/^Local/).fill('Praça do Bairro Primavera');
  await page.getByLabel('Porta-voz', { exact: true }).fill('Dra. Helena Souza');
  await page.getByLabel('Telefone do porta-voz').fill('31 98888-7777');
  await page.getByRole('button', { name: 'Enviar pauta' }).click();
  await expect(page).toHaveURL(/\/pautas\/(?!nova)[\w-]+$/);
  return page.url().split('/').pop()!;
}

// Garante que nada estoura a largura da tela (rolagem lateral no celular).
export async function semRolagemLateral(page: Page) {
  const { rolagem, tela } = await page.evaluate(() => ({
    rolagem: document.documentElement.scrollWidth,
    tela: document.documentElement.clientWidth,
  }));
  expect(
    rolagem,
    `conteúdo mais largo que a tela em ${page.url()}`,
  ).toBeLessThanOrEqual(tela);
}
