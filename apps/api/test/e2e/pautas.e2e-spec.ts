import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { hojeSaoPaulo } from '@lagoa/shared';
import { AppModule } from '../../src/app.module.js';
import { configurarApp } from '../../src/app.setup.js';
import { somarDias } from '../../src/modules/prazos/datas.js';
import { PrismaService } from '../../src/modules/prisma/prisma.service.js';

describe('Pautas (e2e)', () => {
  let app: INestApplication<App>;
  const criadas: string[] = [];
  const cookie: Record<string, string> = {};

  const http = () => request(app.getHttpServer());

  async function entrar(email: string) {
    const res = await http()
      .post('/auth/login')
      .send({ email, senha: 'senha123' })
      .expect(200);
    return ([] as string[]).concat(res.headers['set-cookie'])[0];
  }

  const como = (quem: string) => ({
    get: (url: string) => http().get(url).set('Cookie', cookie[quem]),
    post: (url: string, body: object = {}) =>
      http().post(url).set('Cookie', cookie[quem]).send(body),
  });

  const pautaValida = (extra: object = {}) => ({
    tipo: 'EVENTO',
    titulo: 'Mutirão de vacinação no Centro',
    descricao: 'Mutirão de vacinação contra a gripe aberto a toda a população.',
    dataEvento: somarDias(hojeSaoPaulo(), 60),
    horaEvento: '09:00',
    local: 'Praça Central',
    portaVozNome: 'Dra. Helena Souza',
    portaVozTelefone: '(31) 98888-7777',
    ...extra,
  });

  async function criarPauta(extra: object = {}) {
    const res = await como('saude')
      .post('/pautas', pautaValida(extra))
      .expect(201);
    criadas.push(res.body.id);
    return res.body;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = configurarApp(moduleRef.createNestApplication());
    await app.init();
    for (const [quem, email] of Object.entries({
      saude: 'saude@lagoa.test',
      obras: 'obras@lagoa.test',
      editor: 'editora@secom.test',
      ana: 'ana@secom.test',
      bruno: 'bruno@secom.test',
    })) {
      cookie[quem] = await entrar(email);
    }
  });

  afterAll(async () => {
    // Remove o que o teste criou (os eventos caem junto, onDelete: Cascade).
    await app
      .get(PrismaService)
      .pauta.deleteMany({ where: { id: { in: criadas } } });
    await app.close();
  });

  describe('criação', () => {
    it('secretaria cria pauta; servidor define secretaria, status e prazo', async () => {
      const pauta = await criarPauta({
        // Campos que o cliente não manda: devem ser ignorados.
        status: 'ACEITA',
        secretariaId: 'outra',
        foraAntecedencia: true,
      });
      expect(pauta).toMatchObject({
        status: 'ENVIADA',
        foraAntecedencia: false,
        secretaria: { nome: 'Saúde' },
        portaVozTelefone: '31988887777', // normalizado
        acoes: [],
      });
      expect(pauta.historico.map((e: { tipo: string }) => e.tipo)).toEqual([
        'CRIADA',
      ]);
    });

    it('evento em menos de 5 dias úteis exige justificativa', async () => {
      const amanha = somarDias(hojeSaoPaulo(), 1);
      const res = await como('saude')
        .post('/pautas', pautaValida({ dataEvento: amanha }))
        .expect(400);
      expect(res.body.foraAntecedencia).toBe(true);

      const pauta = await criarPauta({
        dataEvento: amanha,
        justificativaUrgencia: 'Agenda do prefeito confirmada ontem à noite.',
      });
      expect(pauta.foraAntecedencia).toBe(true);
    });

    it('consulta de antecedência usa a mesma regra da criação', async () => {
      const amanha = somarDias(hojeSaoPaulo(), 1);
      const longe = somarDias(hojeSaoPaulo(), 60);
      const perto = await como('saude')
        .get(`/prazos/antecedencia?dataEvento=${amanha}`)
        .expect(200);
      expect(perto.body).toMatchObject({ minimo: 5, foraAntecedencia: true });
      expect(perto.body.diasUteis).toBeLessThan(5);
      const ok = await como('saude')
        .get(`/prazos/antecedencia?dataEvento=${longe}`)
        .expect(200);
      expect(ok.body.foraAntecedencia).toBe(false);
      await como('saude')
        .get('/prazos/antecedencia?dataEvento=2026-02-30')
        .expect(400);
    });

    it('recusa texto de modelo não preenchido', async () => {
      const res = await como('saude')
        .post('/pautas', pautaValida({ local: '[local do evento]' }))
        .expect(400);
      expect(res.body.message).toContain(
        'local: Local parece ter texto de modelo sem preencher',
      );
    });

    it('jornalista não cria pauta', async () => {
      await como('ana').post('/pautas', pautaValida()).expect(403);
    });

    it('editor registra em nome da secretaria, que passa a enxergá-la', async () => {
      const semSecretaria = await como('editor')
        .post('/pautas', pautaValida())
        .expect(400);
      expect(semSecretaria.body.message).toContain(
        'secretariaId: Escolha a secretaria da pauta.',
      );
      await como('editor')
        .post('/pautas', pautaValida({ secretariaId: 'nao-existe' }))
        .expect(400);

      const secretarias = await como('editor').get('/secretarias').expect(200);
      const obras = secretarias.body.find(
        (s: { nome: string }) => s.nome === 'Obras',
      );
      const res = await como('editor')
        .post('/pautas', pautaValida({ secretariaId: obras.id }))
        .expect(201);
      criadas.push(res.body.id);
      expect(res.body).toMatchObject({
        secretaria: { nome: 'Obras' },
        criadoPor: { nome: 'Marina Editora' },
        status: 'ENVIADA',
      });
      expect(res.body.historico[0].observacao).toBe(
        'Registrada pela Secom em nome da secretaria.',
      );

      await como('obras').get(`/pautas/${res.body.id}`).expect(200);
      await como('saude').get(`/pautas/${res.body.id}`).expect(404);
      await como('saude').get('/secretarias').expect(403);
    });
  });

  describe('visibilidade por secretaria', () => {
    let id: string;
    beforeAll(async () => {
      id = (await criarPauta()).id;
    });

    it('outra secretaria recebe 404 (não 403) e não vê na lista', async () => {
      await como('obras').get(`/pautas/${id}`).expect(404);
      const lista = await como('obras').get('/pautas').expect(200);
      expect(lista.body.map((p: { id: string }) => p.id)).not.toContain(id);
    });

    it('outra secretaria não age sobre a pauta (404)', async () => {
      await como('obras')
        .post(`/pautas/${id}/responder`, { resposta: 'Tentativa indevida' })
        .expect(404);
    });

    it('jornalista não vê pauta que não é dele', async () => {
      await como('ana').get(`/pautas/${id}`).expect(404);
    });

    it('a própria secretaria e o editor veem', async () => {
      await como('saude').get(`/pautas/${id}`).expect(200);
      await como('editor').get(`/pautas/${id}`).expect(200);
    });
  });

  it('fluxo completo: análise, devolução, resposta, aceite e publicação', async () => {
    const { id } = await criarPauta();
    const jornalistas = await como('editor').get('/jornalistas').expect(200);
    const ana = jornalistas.body.find(
      (j: { nome: string }) => j.nome === 'Ana Jornalista',
    );

    await como('editor').post(`/pautas/${id}/iniciar-analise`).expect(200);

    const devolvida = await como('editor')
      .post(`/pautas/${id}/devolver`, {
        pergunta: 'Qual o público estimado do mutirão?',
      })
      .expect(200);
    expect(devolvida.body.status).toBe('DEVOLVIDA');
    expect(devolvida.body.sla.pausada).toBe(true); // relógio parado com a secretaria

    const vistaSecretaria = await como('saude').get(`/pautas/${id}`);
    expect(vistaSecretaria.body.acoes).toEqual(['RESPONDER']);

    await como('saude')
      .post(`/pautas/${id}/responder`, { resposta: 'Cerca de 2 mil pessoas.' })
      .expect(200);

    await como('editor')
      .post(`/pautas/${id}/aceitar`, { jornalistaId: ana.id })
      .expect(200);

    // Agora a Ana enxerga a pauta; o Bruno não.
    const fila = await como('ana').get('/pautas?status=ACEITA').expect(200);
    expect(fila.body.map((p: { id: string }) => p.id)).toContain(id);
    await como('bruno').get(`/pautas/${id}`).expect(404);

    await como('ana')
      .post(`/pautas/${id}/publicar`, {
        linkPublicado: 'https://lagoaserena.gov.br/noticias/mutirao',
      })
      .expect(200);

    // A secretaria vê o link da matéria e o histórico completo.
    const final = await como('saude').get(`/pautas/${id}`).expect(200);
    expect(final.body).toMatchObject({
      status: 'PUBLICADA',
      linkPublicado: 'https://lagoaserena.gov.br/noticias/mutirao',
      jornalista: { nome: 'Ana Jornalista' },
      sla: { encerrada: true, pausada: false, estourou: false },
    });
    expect(final.body.historico.map((e: { tipo: string }) => e.tipo)).toEqual([
      'CRIADA',
      'ANALISE_INICIADA',
      'DEVOLVIDA',
      'RESPONDIDA',
      'ACEITA',
      'PUBLICADA',
    ]);
    expect(final.body.historico[2]).toMatchObject({
      observacao: 'Qual o público estimado do mutirão?',
      autor: { nome: 'Marina Editora', perfil: 'EDITOR' },
    });
  });

  describe('transições proibidas', () => {
    it('perfil errado é 403; status errado é 409', async () => {
      const { id } = await criarPauta();
      await como('saude').post(`/pautas/${id}/iniciar-analise`).expect(403);
      const res = await como('editor')
        .post(`/pautas/${id}/publicar`, {
          linkPublicado: 'https://lagoaserena.gov.br/x',
        })
        .expect(409);
      expect(res.body.message).toBe(
        'Não é possível publicar uma pauta com status "Enviada".',
      );
    });

    it('a mesma ação duas vezes: a segunda é 409', async () => {
      const { id } = await criarPauta();
      await como('editor').post(`/pautas/${id}/iniciar-analise`).expect(200);
      await como('editor').post(`/pautas/${id}/iniciar-analise`).expect(409);
    });

    it('aceitar exige um jornalista de verdade', async () => {
      const { id } = await criarPauta();
      await como('editor').post(`/pautas/${id}/iniciar-analise`).expect(200);
      const editor = await como('editor').get('/auth/me');
      await como('editor')
        .post(`/pautas/${id}/aceitar`, { jornalistaId: editor.body.id })
        .expect(400);
    });

    it('arquivar exige motivo e mostra o motivo à secretaria', async () => {
      const { id } = await criarPauta();
      await como('editor').post(`/pautas/${id}/arquivar`, {}).expect(400);
      await como('editor')
        .post(`/pautas/${id}/arquivar`, {
          motivo: 'Assunto já divulgado na semana passada.',
        })
        .expect(200);
      const vista = await como('saude').get(`/pautas/${id}`);
      expect(vista.body.motivoArquivamento).toBe(
        'Assunto já divulgado na semana passada.',
      );
    });
  });

  it('pauta inexistente é 404 em português', async () => {
    const res = await como('editor').get('/pautas/nao-existe').expect(404);
    expect(res.body.message).toBe('Pauta não encontrada.');
  });
});
