import { expect, test } from '@playwright/test';
import { USUARIO, criarPauta, diaSP, entrar, sessao, titulo } from './apoio';

test.describe('formulário de nova pauta', () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, USUARIO.saude);
    await page.goto('/pautas/nova');
  });

  test('enviar vazio mostra os erros e foca o primeiro campo', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Enviar pauta' }).click();
    await expect(page).toHaveURL(/\/pautas\/nova$/);
    await expect(
      page.getByText('Título é obrigatório (mínimo 5 caracteres)'),
    ).toBeVisible();
    await expect(page.getByText('Informe a data do evento')).toBeVisible();
    await expect(page.getByLabel('Título')).toBeFocused();
  });

  test('erro aparece ao sair do campo, não enquanto digita', async ({
    page,
  }) => {
    const local = page.getByLabel('Local', { exact: true });
    await local.fill('[local do evento]');
    await expect(page.getByText(/texto de modelo/)).not.toBeVisible();
    await local.blur();
    await expect(
      page.getByText('Local parece ter texto de modelo sem preencher'),
    ).toBeVisible();
  });

  test('telefone inválido é recusado', async ({ page }) => {
    await page.getByLabel('Telefone do porta-voz').fill('(31) 99999-9999');
    await page.getByLabel('Telefone do porta-voz').blur();
    await expect(page.getByText(/Telefone inválido/)).toBeVisible();
  });

  test('informativo não pede data', async ({ page }) => {
    await expect(page.getByLabel('Data do evento')).toBeVisible();
    await page.getByText('Informativo', { exact: true }).click();
    await expect(page.getByLabel('Data do evento')).not.toBeVisible();
  });

  test('evento em cima da hora avisa, pede justificativa e não bloqueia', async ({
    page,
  }) => {
    const nome = titulo('Mutirão urgente');
    await page.getByLabel('Data do evento').fill(diaSP(1));
    // O aviso vem da API (dias úteis + feriados), não de uma conta no front.
    await expect(
      page.getByText('Menos de 5 dias úteis de antecedência'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Enviar pauta' }).click();
    await expect(page.getByText(/Explique a urgência/)).toBeVisible();

    await criarPauta(page, {
      titulo: nome,
      dataEvento: diaSP(1),
      justificativa: 'Surto de gripe exige ação imediata.',
    });
    await expect(page.getByText('Pauta enviada à Secom')).toBeVisible();
    await expect(
      page.getByText('Menos de 5 dias úteis de antecedência'),
    ).toBeVisible();
    await expect(
      page.getByText('Surto de gripe exige ação imediata.'),
    ).toBeVisible();
  });

  test('editor registra em nome da secretaria, que passa a ver a pauta', async ({
    browser,
  }) => {
    const nome = titulo('Recebida por WhatsApp');
    const editora = await sessao(browser, USUARIO.editora);
    await criarPauta(editora, {
      titulo: nome,
      tipo: 'Informativo',
      secretaria: 'Cultura',
    });
    await expect(editora.getByText('Secretaria de Cultura')).toBeVisible();
    await expect(
      editora.getByText('Registrada pela Secom em nome da secretaria.'),
    ).toBeVisible();

    const cultura = await sessao(browser, USUARIO.cultura);
    await expect(cultura.getByText(nome)).toBeVisible();
  });
});
