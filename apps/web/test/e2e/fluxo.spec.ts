import { expect, test } from '@playwright/test';
import { USUARIO, criarPauta, sessao, titulo } from './apoio';

// O caminho completo de uma pauta, com quatro pessoas em quatro sessões:
// envio → análise → devolução → resposta → aceite → publicação.
test('fluxo completo pela tela, com visibilidade por perfil', async ({
  browser,
}) => {
  const nome = titulo('Feira de saúde no bairro Primavera');

  const saude = await sessao(browser, USUARIO.saude);
  const id = await criarPauta(saude, { titulo: nome });
  await expect(saude.getByText('Pauta enviada à Secom')).toBeVisible();

  // Outra secretaria não enxerga: a tela mostra "não encontrada" (404).
  const obras = await sessao(browser, USUARIO.obras);
  await obras.goto(`/pautas/${id}`);
  await expect(obras.getByText('Pauta não encontrada')).toBeVisible();
  await obras.goto('/pautas?aba=todas');
  await expect(obras.getByText(nome)).not.toBeVisible();

  const editora = await sessao(browser, USUARIO.editora);
  await editora.goto(`/pautas/${id}`);
  await editora.getByRole('button', { name: 'Iniciar análise' }).click();
  await editora.getByRole('button', { name: 'Devolver com pergunta' }).click();
  await editora.getByRole('button', { name: 'Devolver à secretaria' }).click();
  await expect(editora.getByText('Pergunta é obrigatório')).toBeVisible();
  await editora
    .getByLabel('O que falta saber?')
    .fill('Vai ter atendimento odontológico também?');
  await editora.getByRole('button', { name: 'Devolver à secretaria' }).click();
  await expect(
    editora.getByText('Aguardando resposta da secretaria'),
  ).toBeVisible();
  await expect(editora.getByText(/Prazo pausado/)).toBeVisible();

  // A secretaria é avisada e responde; o formulário já vem aberto.
  await saude.goto('/pautas');
  await expect(saude.getByText(/aguardam? sua resposta/)).toBeVisible();
  await saude.getByText(nome).click();
  await expect(
    saude.getByText('A Secom precisa de mais informações'),
  ).toBeVisible();
  await saude.getByLabel('Sua resposta').fill('Sim, com duas cadeiras móveis.');
  await saude.getByRole('button', { name: 'Enviar resposta' }).click();
  await expect(saude.getByText('Secretaria respondeu')).toBeVisible();

  await editora.reload();
  await editora.getByRole('button', { name: 'Aceitar e atribuir' }).click();
  await editora
    .getByLabel('Jornalista')
    .selectOption({ label: 'Ana Jornalista' });
  await editora.getByRole('button', { name: 'Aceitar pauta' }).click();
  await expect(
    editora.getByText('Jornalista responsável: Ana Jornalista.'),
  ).toBeVisible();

  // Só a jornalista atribuída vê a pauta.
  const bruno = await sessao(browser, USUARIO.bruno);
  await expect(bruno.getByText(nome)).not.toBeVisible();

  const ana = await sessao(browser, USUARIO.ana);
  await ana.getByText(nome).click();
  await expect(
    ana.getByRole('link', { name: '(31) 98888-7777' }),
  ).toHaveAttribute('href', 'tel:+5531988887777');
  await ana.getByLabel('Link da matéria').fill('lagoaserena.gov.br/feira');
  await ana.getByRole('button', { name: 'Registrar publicação' }).click();
  await expect(ana.getByText('Link inválido')).toBeVisible();
  const link = 'https://lagoaserena.gov.br/noticias/feira-de-saude';
  await ana.getByLabel('Link da matéria').fill(link);
  await ana.getByRole('button', { name: 'Registrar publicação' }).click();
  await expect(ana.getByText('Matéria publicada')).toBeVisible();

  // A secretaria vê o link e o histórico inteiro.
  await saude.reload();
  await expect(saude.getByRole('link', { name: link })).toBeVisible();
  const historico = saude.locator('section', { hasText: 'Histórico' });
  for (const passo of [
    'Pauta enviada',
    'Análise iniciada',
    'Devolvida com pergunta',
    'Secretaria respondeu',
    'Aceita e atribuída',
    'Publicada',
  ]) {
    await expect(historico.getByText(passo, { exact: true })).toBeVisible();
  }
});
