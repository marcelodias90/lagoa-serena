import { expect, test } from '@playwright/test';
import {
  USUARIO,
  criarPauta,
  sessao,
  semRolagemLateral,
  titulo,
} from './apoio';

// No celular nada pode estourar a largura da tela. Pega textos longos sem
// quebra de linha (já aconteceu com o selo de "prazo pausado").
test('telas principais cabem na largura do celular', async ({ browser }) => {
  const saude = await sessao(browser, USUARIO.saude);
  const id = await criarPauta(saude, {
    titulo: titulo('Inauguração da UBS do bairro Jardim das Águas Claras'),
  });

  // Deixa a pauta devolvida: é o estado com os textos mais longos.
  const editora = await sessao(browser, USUARIO.editora);
  await editora.goto(`/pautas/${id}`);
  await editora.getByRole('button', { name: 'Iniciar análise' }).click();
  await editora.getByRole('button', { name: 'Devolver com pergunta' }).click();
  await editora
    .getByLabel('O que falta saber?')
    .fill('O prefeito confirmou presença na inauguração?');
  await editora.getByRole('button', { name: 'Devolver à secretaria' }).click();
  await expect(editora.getByText(/Prazo pausado/)).toBeVisible();

  const telas: [typeof saude, string][] = [
    [saude, '/pautas'],
    [saude, '/pautas/nova'],
    [saude, `/pautas/${id}`],
    [editora, '/pautas'],
    [editora, `/pautas/${id}`],
    [editora, '/pautas/nova'],
    [editora, '/relatorio'],
  ];
  for (const [page, url] of telas) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await semRolagemLateral(page);
  }
});
