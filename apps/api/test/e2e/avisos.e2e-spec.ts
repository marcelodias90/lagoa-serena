import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { hojeSaoPaulo, type Aviso, type Avisos } from '@lagoa/shared';
import { AppModule } from '../../src/app.module.js';
import { configurarApp } from '../../src/app.setup.js';
import { somarDias } from '../../src/modules/prazos/datas.js';
import { PrismaService } from '../../src/modules/prisma/prisma.service.js';

const EMAILS = {
  saude: 'saude@lagoa.test',
  obras: 'obras@lagoa.test',
  editor: 'editora@secom.test',
  ana: 'ana@secom.test',
  bruno: 'bruno@secom.test',
} as const;
type Quem = keyof typeof EMAILS;

describe('Avisos (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let pautaId: string;
  const cookie = {} as Record<Quem, string>;
  const id = {} as Record<Quem, string>;
  // O teste mexe em "até onde viu"; devolve como estava no fim.
  const vistosAntes = new Map<string, Date | null>();

  const http = () => request(app.getHttpServer());
  const como = (quem: Quem) => ({
    get: (url: string) => http().get(url).set('Cookie', cookie[quem]),
    post: (url: string, body: object = {}) =>
      http().post(url).set('Cookie', cookie[quem]).send(body),
  });

  async function avisos(quem: Quem): Promise<Avisos> {
    return (await como(quem).get('/avisos').expect(200)).body;
  }
  // Só os avisos da pauta deste teste (o banco pode ter os da demo).
  const daPauta = async (quem: Quem): Promise<Aviso[]> =>
    (await avisos(quem)).itens.filter((a) => a.pauta.id === pautaId);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = configurarApp(moduleRef.createNestApplication());
    await app.init();
    prisma = app.get(PrismaService);

    for (const [quem, email] of Object.entries(EMAILS) as [Quem, string][]) {
      const res = await http()
        .post('/auth/login')
        .send({ email, senha: 'senha123' })
        .expect(200);
      cookie[quem] = ([] as string[]).concat(res.headers['set-cookie'])[0];
      const u = await prisma.usuario.findUniqueOrThrow({
        where: { email },
        select: { id: true, avisosVistosEm: true },
      });
      id[quem] = u.id;
      vistosAntes.set(u.id, u.avisosVistosEm);
    }

    const res = await como('saude')
      .post('/pautas', {
        tipo: 'EVENTO',
        titulo: 'Mutirão de vacinação no fim de semana',
        descricao: 'Postos abertos no sábado para atualizar a caderneta.',
        dataEvento: somarDias(hojeSaoPaulo(), 60),
        horaEvento: '08:00',
        local: 'Postos de saúde',
        portaVozNome: 'Dra. Helena Souza',
        portaVozTelefone: '(31) 98888-7777',
      })
      .expect(201);
    pautaId = res.body.id;
  });

  afterAll(async () => {
    await prisma.pauta.deleteMany({ where: { id: pautaId } });
    for (const [usuarioId, valor] of vistosAntes) {
      await prisma.usuario.update({
        where: { id: usuarioId },
        data: { avisosVistosEm: valor },
      });
    }
    await app.close();
  });

  it('exige login', async () => {
    await http().get('/avisos').expect(401);
  });

  it('editor é avisado da pauta nova; quem enviou, não', async () => {
    const doEditor = await daPauta('editor');
    expect(doEditor).toHaveLength(1);
    expect(doEditor[0]).toMatchObject({
      tipo: 'CRIADA',
      texto: 'Nova pauta enviada por Saúde.',
      lido: false,
    });
    expect(await daPauta('saude')).toEqual([]);
  });

  it('devolução avisa a Saúde com a pergunta, e Obras não vê nada', async () => {
    await como('editor').post(`/pautas/${pautaId}/iniciar-analise`).expect(200);
    await como('editor')
      .post(`/pautas/${pautaId}/devolver`, {
        pergunta: 'Quais postos vão abrir no sábado?',
      })
      .expect(200);

    const daSaude = await daPauta('saude');
    expect(daSaude.map((a) => a.tipo)).toEqual([
      'DEVOLVIDA',
      'ANALISE_INICIADA',
    ]);
    expect(daSaude[0].observacao).toBe('Quais postos vão abrir no sábado?');

    // A regra que não pode quebrar: pauta da Saúde nunca chega a Obras.
    expect(await daPauta('obras')).toEqual([]);
  });

  it('jornalista só é avisado enquanto a pauta for dele', async () => {
    await como('saude')
      .post(`/pautas/${pautaId}/responder`, { resposta: 'Todos os 12 postos.' })
      .expect(200);
    expect((await daPauta('editor')).map((a) => a.tipo)).toEqual([
      'RESPONDIDA',
      'CRIADA',
    ]);

    await como('editor')
      .post(`/pautas/${pautaId}/aceitar`, { jornalistaId: id.ana })
      .expect(200);
    expect((await daPauta('ana')).map((a) => a.tipo)).toEqual(['ACEITA']);

    await como('editor')
      .post(`/pautas/${pautaId}/reatribuir`, { jornalistaId: id.bruno })
      .expect(200);
    expect(await daPauta('ana')).toEqual([]);
    // Para o Bruno, só a atribuição que de fato foi para ele.
    expect((await daPauta('bruno')).map((a) => a.tipo)).toEqual([
      'REATRIBUIDA',
    ]);
  });

  it('marcar como visto zera o aviso, mas não esconde os seguintes', async () => {
    // Data no futuro: o servidor limita a "agora".
    await como('saude')
      .post('/avisos/vistos', { ate: '2100-01-01T00:00:00.000Z' })
      .expect(204);
    expect((await daPauta('saude')).every((a) => a.lido)).toBe(true);

    await como('editor')
      .post(`/pautas/${pautaId}/publicar`, {
        linkPublicado: 'https://lagoaserena.example/noticias/mutirao',
      })
      .expect(200);

    const [maisRecente] = await daPauta('saude');
    expect(maisRecente).toMatchObject({ tipo: 'PUBLICADA', lido: false });
  });

  it('data inválida é 400 em português', async () => {
    const res = await como('saude')
      .post('/avisos/vistos', { ate: 'ontem' })
      .expect(400);
    expect(JSON.stringify(res.body.message)).toContain('Data inválida');
  });
});
