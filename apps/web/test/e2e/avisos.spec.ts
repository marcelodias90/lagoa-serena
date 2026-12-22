import { expect, test } from '@playwright/test';
import {
  USUARIO,
  criarPauta,
  semRolagemLateral,
  sessao,
  titulo,
} from './apoio';

// A secretaria é avisada no sino quando a Secom devolve a pauta; outra
// secretaria não recebe nada; o editor tem o botão do WhatsApp.
test('sino de avisos e botão do WhatsApp', async ({ browser }) => {
  const nome = titulo('Mutirão de vacinação');
  const pergunta = 'Quais postos vão abrir no sábado?';

  const saude = await sessao(browser, USUARIO.saude);
  const id = await criarPauta(saude, { titulo: nome });
  // Quem envia não ganha o botão do WhatsApp (é ferramenta da Secom).
  await expect(
    saude.getByRole('link', { name: 'Avisar pelo WhatsApp' }),
  ).toHaveCount(0);

  const editora = await sessao(browser, USUARIO.editora);
  await editora.goto(`/pautas/${id}`);
  await editora.getByRole('button', { name: 'Iniciar análise' }).click();
  await editora.getByRole('button', { name: 'Devolver com pergunta' }).click();
  await editora.getByLabel('O que falta saber?').fill(pergunta);
  await editora.getByRole('button', { name: 'Devolver à secretaria' }).click();
  await expect(
    editora.getByText('Aguardando resposta da secretaria'),
  ).toBeVisible();

  // O link do WhatsApp leva o status, a pergunta e o endereço da pauta.
  const href = await editora
    .getByRole('link', { name: 'Avisar pelo WhatsApp' })
    .getAttribute('href');
  expect(href).toMatch(/^https:\/\/wa\.me\/\?text=/);
  const mensagem = decodeURIComponent(href!.split('text=')[1]);
  expect(mensagem).toContain(`sobre a pauta "${nome}": ${pergunta}`);
  expect(mensagem).toContain(`/pautas/${id}`);

  // A secretaria vê o contador no sino e na aba do navegador.
  await saude.goto('/pautas');
  const sino = saude.getByRole('button', { name: /^Avisos: \d+ novos?$/ });
  await expect(sino).toBeVisible();
  await expect(saude).toHaveTitle(/^\(\d+\) /);

  await sino.click();
  const painel = saude.getByRole('region', { name: 'Avisos' });
  const daPauta = painel.getByRole('link').filter({ hasText: nome });
  // Dois avisos: a análise começou, e depois a devolução (mais recente no topo).
  await expect(daPauta).toHaveCount(2);
  const aviso = daPauta.first();
  await expect(aviso).toContainText(
    'A Secom devolveu sua pauta com uma pergunta.',
  );
  await expect(aviso).toContainText(pergunta);
  await expect(daPauta.last()).toContainText(
    'A Secom começou a analisar sua pauta.',
  );
  await semRolagemLateral(saude);

  // Abrir o painel marca como visto: o contador some.
  await expect(saude.getByRole('button', { name: 'Avisos' })).toBeVisible();
  await expect(saude).not.toHaveTitle(/^\(/);

  await aviso.click();
  await expect(saude).toHaveURL(new RegExp(`/pautas/${id}$`));
  await expect(painel).toHaveCount(0);

  // Obras não recebe aviso de pauta da Saúde.
  const obras = await sessao(browser, USUARIO.obras);
  await obras.getByRole('button', { name: /^Avisos/ }).click();
  await expect(obras.getByRole('region', { name: 'Avisos' })).toBeVisible();
  await expect(obras.getByText(nome)).toHaveCount(0);
});
