import { expect, test } from '@playwright/test';
import { USUARIO, entrar } from './apoio';

test.describe('sessão', () => {
  test('sem login, qualquer tela leva ao login', async ({ page }) => {
    await page.goto('/pautas');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('valida no navegador antes de chamar a API', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('Informe um e-mail válido')).toBeVisible();
    await expect(page.getByText('Informe a senha')).toBeVisible();
  });

  test('senha errada mostra a mensagem da API em português', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByLabel('E-mail').fill(USUARIO.saude);
    await page.getByLabel('Senha').fill('errada');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('alert')).toHaveText(
      'E-mail ou senha inválidos.',
    );
  });

  test('entrar e sair', async ({ page }) => {
    await entrar(page, USUARIO.saude);
    await expect(page.getByText('Assessora de Saúde')).toBeVisible();
    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/pautas');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('secretaria não abre o relatório', async ({ page }) => {
    await entrar(page, USUARIO.saude);
    await page.goto('/relatorio');
    await expect(page).toHaveURL(/\/pautas$/);
    await expect(
      page.getByRole('link', { name: 'Relatório' }),
    ).not.toBeVisible();
  });
});
