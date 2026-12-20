import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { hojeSaoPaulo, type RelatorioMensal } from '@lagoa/shared';
import { AppModule } from '../../src/app.module.js';
import { configurarApp } from '../../src/app.setup.js';
import { somarDias } from '../../src/modules/prazos/datas.js';
import { PrismaService } from '../../src/modules/prisma/prisma.service.js';

describe('Relatório mensal (e2e)', () => {
  let app: INestApplication<App>;
  const criadas: string[] = [];
  const cookie: Record<string, string> = {};

  const http = () => request(app.getHttpServer());
  const como = (quem: string) => ({
    get: (url: string) => http().get(url).set('Cookie', cookie[quem]),
    post: (url: string, body: object = {}) =>
      http().post(url).set('Cookie', cookie[quem]).send(body),
  });

  const pauta = (dataEvento: string, extra: object = {}) => ({
    tipo: 'EVENTO',
    titulo: 'Campanha de vacinação nas escolas',
    descricao: 'Equipes da Saúde visitam as escolas municipais para vacinar.',
    dataEvento,
    horaEvento: '09:00',
    local: 'Escolas municipais',
    portaVozNome: 'Dra. Helena Souza',
    portaVozTelefone: '(31) 98888-7777',
    ...extra,
  });

  async function relatorio(): Promise<RelatorioMensal> {
    const res = await como('editor').get('/relatorios/mensal').expect(200);
    return res.body;
  }
  const linhaSaude = (r: RelatorioMensal) =>
    r.secretarias.find((s) => s.secretaria.nome === 'Saúde')!;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = configurarApp(moduleRef.createNestApplication());
    await app.init();
    for (const [quem, email] of Object.entries({
      saude: 'saude@lagoa.test',
      editor: 'editora@secom.test',
    })) {
      const res = await http()
        .post('/auth/login')
        .send({ email, senha: 'senha123' })
        .expect(200);
      cookie[quem] = ([] as string[]).concat(res.headers['set-cookie'])[0];
    }
  });

  afterAll(async () => {
    await app
      .get(PrismaService)
      .pauta.deleteMany({ where: { id: { in: criadas } } });
    await app.close();
  });

  it('só editor acessa (secretaria recebe 403)', async () => {
    await como('saude').get('/relatorios/mensal').expect(403);
    await http().get('/relatorios/mensal').expect(401);
  });

  it('mês inválido é 400 em português', async () => {
    const res = await como('editor')
      .get('/relatorios/mensal?mes=2026-13')
      .expect(400);
    expect(JSON.stringify(res.body.message)).toContain('AAAA-MM');
  });

  it('mês sem pautas traz as 12 secretarias zeradas', async () => {
    const res = await como('editor')
      .get('/relatorios/mensal?mes=2020-01')
      .expect(200);
    expect(res.body.mes).toBe('2020-01');
    expect(Array.isArray(res.body.avisos)).toBe(true);
    expect(res.body.secretarias).toHaveLength(12);
    expect(res.body.total.total).toBe(0);
  });

  it('conta as pautas novas nos dois prazos', async () => {
    // Compara antes/depois: o banco pode ter outras pautas (seed de demo).
    const antes = linhaSaude(await relatorio());

    const noPrazo = await como('saude')
      .post('/pautas', pauta(somarDias(hojeSaoPaulo(), 60)))
      .expect(201);
    const urgente = await como('saude')
      .post(
        '/pautas',
        pauta(somarDias(hojeSaoPaulo(), 1), {
          justificativaUrgencia: 'Surto de gripe exige ação imediata.',
        }),
      )
      .expect(201);
    criadas.push(noPrazo.body.id, urgente.body.id);
    // Arquivada no mesmo dia: resposta da Secom dentro do prazo.
    await como('editor')
      .post(`/pautas/${urgente.body.id}/arquivar`, {
        motivo: 'Já coberto pela campanha estadual.',
      })
      .expect(200);

    const depois = linhaSaude(await relatorio());
    expect(depois.total - antes.total).toBe(2);
    expect(depois.porStatus.ENVIADA - antes.porStatus.ENVIADA).toBe(1);
    expect(depois.porStatus.ARQUIVADA - antes.porStatus.ARQUIVADA).toBe(1);
    expect(depois.antecedencia.noPrazo - antes.antecedencia.noPrazo).toBe(1);
    expect(
      depois.antecedencia.foraDoPrazo - antes.antecedencia.foraDoPrazo,
    ).toBe(1);
    expect(depois.respostaSecom.cumpridas - antes.respostaSecom.cumpridas).toBe(
      1,
    );
    expect(
      depois.respostaSecom.emAndamento - antes.respostaSecom.emAndamento,
    ).toBe(1);
  });
});
