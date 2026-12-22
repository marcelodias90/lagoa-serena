// Pautas de demonstração em todos os estados, com datas no passado para o SLA
// e o relatório terem o que mostrar. Rode depois do seed base:
//   pnpm seed:demo
// Só mexe nas pautas com id "demo-*": pode rodar de novo sem apagar mais nada.
import { PrismaClient, type TipoEventoPauta } from '@prisma/client';
import type { AcaoPauta, StatusPauta } from '@lagoa/shared';
import {
  adicionarDiasUteis,
  dataDoBanco,
  dataSaoPaulo,
  ehDiaUtil,
  somarDias,
  type DataISO,
  type Feriados,
} from '../src/modules/prazos/datas.js';
import { estaForaDaAntecedencia } from '../src/modules/prazos/regras.js';
import { resolverTransicao } from '../src/modules/pautas/pauta-transicoes.js';

const prisma = new PrismaClient();

// Quem faz cada ação. "sec" = assessor da secretaria (ou o editor, se a
// pauta foi registrada em nome dela).
type Quem = 'sec' | 'editora' | 'editor' | 'ana' | 'bruno' | 'carla';

interface PassoDemo {
  acao: AcaoPauta;
  dia: number; // dias úteis em relação ao último dia útil (negativo = passado)
  hora: string;
  quem: Quem;
  observacao?: string;
  jornalista?: 'ana' | 'bruno' | 'carla';
  link?: string;
}

interface PautaDemo {
  id: string;
  secretaria: string;
  tipo: 'EVENTO' | 'INFORMATIVO';
  titulo: string;
  descricao: string;
  local: string;
  portaVoz: [string, string];
  enviada: number; // dia útil relativo, como em PassoDemo
  evento?: number; // dia útil relativo do evento
  justificativa?: string;
  passos: PassoDemo[];
}

const PAUTAS: PautaDemo[] = [
  {
    id: 'demo-01',
    secretaria: 'Saúde',
    tipo: 'EVENTO',
    titulo: 'Mutirão de vacinação contra a gripe no Centro',
    descricao:
      'Unidades móveis vacinam a população acima de 6 meses, sem agendamento.',
    local: 'Praça da Matriz',
    portaVoz: ['Dra. Helena Souza', '31988887777'],
    enviada: 0,
    evento: 12,
    passos: [],
  },
  {
    id: 'demo-02',
    secretaria: 'Obras',
    tipo: 'INFORMATIVO',
    titulo: 'Interdição parcial da Avenida das Garças',
    descricao:
      'Obra de drenagem interdita uma faixa da avenida por três semanas.',
    local: 'Avenida das Garças, entre os números 200 e 800',
    portaVoz: ['Eng. Roberto Lima', '31977776666'],
    enviada: -3, // prazo de resposta já estourado: aparece em destaque na fila
    passos: [],
  },
  {
    id: 'demo-03',
    secretaria: 'Cultura',
    tipo: 'EVENTO',
    titulo: 'Festival de Inverno da Lagoa: programação',
    descricao:
      'Três dias de shows gratuitos com artistas locais na orla da lagoa.',
    local: 'Orla da Lagoa Serena',
    portaVoz: ['Marta Andrade', '31966665555'],
    enviada: -2,
    evento: 15,
    passos: [
      {
        acao: 'INICIAR_ANALISE',
        dia: -2,
        hora: '14:00',
        quem: 'editora',
      },
    ],
  },
  {
    id: 'demo-04',
    secretaria: 'Saúde',
    tipo: 'EVENTO',
    titulo: 'Inauguração da UBS do bairro Jardim das Águas',
    descricao:
      'Nova unidade básica com consultórios, sala de vacina e farmácia.',
    local: 'Rua das Acácias, 150, Jardim das Águas',
    portaVoz: ['Dra. Helena Souza', '31988887777'],
    enviada: -4,
    evento: 10,
    passos: [
      { acao: 'INICIAR_ANALISE', dia: -4, hora: '11:00', quem: 'editora' },
      {
        acao: 'DEVOLVER',
        dia: -3,
        hora: '10:00',
        quem: 'editora',
        observacao:
          'O prefeito confirmou presença? Precisamos saber para a cobertura.',
      },
    ],
  },
  {
    id: 'demo-05',
    secretaria: 'Cultura',
    tipo: 'INFORMATIVO',
    titulo: 'Biblioteca municipal amplia horário aos sábados',
    descricao:
      'A partir do mês que vem a biblioteca abre das 8h às 17h aos sábados.',
    local: 'Biblioteca Municipal Cecília Meireles',
    portaVoz: ['Marta Andrade', '31966665555'],
    enviada: -10,
    passos: [
      { acao: 'INICIAR_ANALISE', dia: -10, hora: '15:00', quem: 'editor' },
      {
        acao: 'DEVOLVER',
        dia: -9,
        hora: '09:30',
        quem: 'editor',
        observacao: 'A mudança vale também para os feriados?',
      },
      {
        acao: 'RESPONDER',
        dia: -6,
        hora: '16:00',
        quem: 'sec',
        observacao: 'Não. Em feriados a biblioteca continua fechada.',
      },
      {
        acao: 'ACEITAR',
        dia: -5,
        hora: '10:00',
        quem: 'editor',
        jornalista: 'ana',
      },
    ],
  },
  {
    id: 'demo-06',
    secretaria: 'Saúde',
    tipo: 'EVENTO',
    titulo: 'Campanha Dezembro Vermelho: testagem rápida de HIV',
    descricao: 'Testagem gratuita e sigilosa nas UBS e no terminal rodoviário.',
    local: 'Terminal Rodoviário',
    portaVoz: ['Dr. Felipe Costa', '31955554444'],
    enviada: -6,
    evento: 8,
    passos: [
      { acao: 'INICIAR_ANALISE', dia: -6, hora: '13:00', quem: 'editora' },
      {
        acao: 'ACEITAR',
        dia: -5,
        hora: '09:00',
        quem: 'editora',
        jornalista: 'ana',
      },
    ],
  },
  {
    id: 'demo-07',
    secretaria: 'Obras',
    tipo: 'EVENTO',
    titulo: 'Entrega da ponte sobre o Córrego Fundo',
    descricao:
      'Ponte de concreto liga os bairros Vila Nova e São José; fim da balsa.',
    local: 'Córrego Fundo, acesso pela Rua Sete',
    portaVoz: ['Eng. Roberto Lima', '31977776666'],
    enviada: -8,
    evento: 7,
    passos: [
      { acao: 'INICIAR_ANALISE', dia: -7, hora: '09:00', quem: 'editor' },
      {
        acao: 'ACEITAR',
        dia: -7,
        hora: '11:00',
        quem: 'editor',
        jornalista: 'bruno',
      },
      {
        acao: 'REATRIBUIR',
        dia: -5,
        hora: '14:00',
        quem: 'editor',
        jornalista: 'carla',
      },
    ],
  },
  {
    id: 'demo-08',
    secretaria: 'Saúde',
    tipo: 'EVENTO',
    titulo: 'Novo centro de fisioterapia começa a atender',
    descricao:
      'Centro atende pacientes encaminhados pelas UBS, com 12 fisioterapeutas.',
    local: 'Avenida Brasil, 1200',
    portaVoz: ['Dr. Felipe Costa', '31955554444'],
    enviada: -15,
    evento: -8,
    passos: [
      { acao: 'INICIAR_ANALISE', dia: -15, hora: '10:00', quem: 'editora' },
      {
        acao: 'ACEITAR',
        dia: -14,
        hora: '09:00',
        quem: 'editora',
        jornalista: 'ana',
      },
      {
        acao: 'PUBLICAR',
        dia: -8,
        hora: '18:00',
        quem: 'ana',
        link: 'https://lagoaserena.gov.br/noticias/centro-de-fisioterapia',
      },
    ],
  },
  {
    id: 'demo-09',
    secretaria: 'Cultura',
    tipo: 'EVENTO',
    titulo: 'Sarau na praça com o prefeito',
    descricao:
      'Sarau de poesia com escolas municipais, confirmado de última hora.',
    local: 'Praça dos Poetas',
    portaVoz: ['Marta Andrade', '31966665555'],
    enviada: -12,
    evento: -10, // 2 dias úteis de antecedência: fora do prazo de 5
    justificativa:
      'Agenda do prefeito confirmada ontem; o evento não podia esperar.',
    passos: [
      { acao: 'INICIAR_ANALISE', dia: -12, hora: '10:30', quem: 'editora' },
      {
        acao: 'ACEITAR',
        dia: -12,
        hora: '11:00',
        quem: 'editora',
        jornalista: 'carla',
      },
      {
        acao: 'PUBLICAR',
        dia: -10,
        hora: '20:00',
        quem: 'carla',
        link: 'https://lagoaserena.gov.br/noticias/sarau-na-praca',
      },
    ],
  },
  {
    id: 'demo-10',
    secretaria: 'Meio Ambiente',
    tipo: 'INFORMATIVO',
    titulo: 'Coleta seletiva muda de dia no bairro Centro',
    descricao:
      'A coleta seletiva passa de terça para quinta-feira a partir do dia 1º.',
    local: 'Bairro Centro',
    portaVoz: ['Luísa Prado', '31944443333'],
    enviada: -9,
    passos: [
      {
        acao: 'ARQUIVAR',
        dia: -8,
        hora: '15:00',
        quem: 'editora',
        observacao:
          'Já divulgado no informativo de serviços desta semana. Vamos reforçar nas redes.',
      },
    ],
  },
  {
    id: 'demo-11',
    secretaria: 'Obras',
    tipo: 'INFORMATIVO',
    titulo: 'Operação tapa-buraco na região norte',
    descricao:
      'Equipes percorrem 40 ruas da região norte nas próximas duas semanas.',
    local: 'Região norte',
    portaVoz: ['Eng. Roberto Lima', '31977776666'],
    enviada: -20,
    passos: [
      { acao: 'INICIAR_ANALISE', dia: -18, hora: '10:00', quem: 'editor' },
      {
        acao: 'ARQUIVAR',
        dia: -15,
        hora: '11:00',
        quem: 'editor',
        observacao: 'Ação de rotina, sem fato novo para matéria.',
      },
    ],
  },
  {
    id: 'demo-12',
    secretaria: 'Turismo',
    tipo: 'EVENTO',
    titulo: 'Rota gastronômica da Lagoa ganha 15 novos restaurantes',
    descricao:
      'Lançamento da nova edição do guia com degustação aberta ao público.',
    local: 'Mercado Municipal',
    portaVoz: ['Sérgio Matos', '31933332222'],
    enviada: -25,
    evento: -15,
    passos: [
      { acao: 'INICIAR_ANALISE', dia: -22, hora: '09:00', quem: 'editora' },
      {
        acao: 'ACEITAR',
        dia: -21,
        hora: '16:00',
        quem: 'editora',
        jornalista: 'bruno',
      },
      {
        acao: 'PUBLICAR',
        dia: -15,
        hora: '19:00',
        quem: 'bruno',
        link: 'https://lagoaserena.gov.br/noticias/rota-gastronomica',
      },
    ],
  },
  {
    id: 'demo-13',
    secretaria: 'Esporte e Lazer',
    tipo: 'EVENTO',
    titulo: 'Corrida Lagoa Serena 10 km: inscrições abertas',
    descricao:
      'Inscrições gratuitas para a corrida de rua do aniversário da cidade.',
    local: 'Largada na Orla da Lagoa',
    portaVoz: ['Carlos Nunes', '31922221111'],
    enviada: -3,
    evento: 20,
    passos: [
      { acao: 'INICIAR_ANALISE', dia: -2, hora: '09:00', quem: 'editora' },
      {
        acao: 'ACEITAR',
        dia: -2,
        hora: '10:00',
        quem: 'editora',
        jornalista: 'carla',
      },
    ],
  },
  {
    id: 'demo-14',
    secretaria: 'Saúde',
    tipo: 'INFORMATIVO',
    titulo: 'Farmácia popular passa a abrir aos domingos',
    descricao:
      'A farmácia do Centro abre aos domingos das 8h às 12h para retirada.',
    local: 'Farmácia Popular do Centro',
    portaVoz: ['Dr. Felipe Costa', '31955554444'],
    enviada: -22,
    passos: [
      { acao: 'INICIAR_ANALISE', dia: -22, hora: '14:00', quem: 'editora' },
      {
        acao: 'ACEITAR',
        dia: -21,
        hora: '10:00',
        quem: 'editora',
        jornalista: 'ana',
      },
      {
        acao: 'PUBLICAR',
        dia: -19,
        hora: '17:00',
        quem: 'ana',
        link: 'https://lagoaserena.gov.br/noticias/farmacia-aos-domingos',
      },
    ],
  },
  {
    id: 'demo-15',
    secretaria: 'Educação',
    tipo: 'EVENTO',
    titulo: 'Formatura do EJA na Escola Municipal Rio Claro',
    descricao:
      'Cerimônia de formatura de 80 alunos da educação de jovens e adultos.',
    local: 'Escola Municipal Rio Claro',
    portaVoz: ['Joana Ribeiro', '31911110000'],
    enviada: -2,
    evento: -1,
    justificativa: 'A escola só avisou a assessoria na véspera da formatura.',
    passos: [
      {
        acao: 'ARQUIVAR',
        dia: -1,
        hora: '17:00',
        quem: 'editor',
        observacao:
          'Sem tempo hábil para cobertura. Sugerimos enviar fotos para as redes.',
      },
    ],
  },
];

// Secretarias sem assessor cadastrado ainda mandam pauta por WhatsApp: o
// editor registra em nome delas (criadoPor = editor).
const REGISTRADA_POR_EDITOR = 'Registrada pela Secom em nome da secretaria.';

const PARA_EVENTO: Record<AcaoPauta, TipoEventoPauta> = {
  INICIAR_ANALISE: 'ANALISE_INICIADA',
  DEVOLVER: 'DEVOLVIDA',
  RESPONDER: 'RESPONDIDA',
  ACEITAR: 'ACEITA',
  REATRIBUIR: 'REATRIBUIDA',
  PUBLICAR: 'PUBLICADA',
  ARQUIVAR: 'ARQUIVADA',
};

function diaUtilRelativo(base: DataISO, n: number, feriados: Feriados) {
  if (n >= 0) return adicionarDiasUteis(base, n, feriados);
  let d = base;
  for (let i = 0; i < -n; i++) {
    do d = somarDias(d, -1);
    while (!ehDiaUtil(d, feriados));
  }
  return d;
}

// Horário de São Paulo (UTC-3 o ano todo).
const instante = (data: DataISO, hora: string) =>
  new Date(`${data}T${hora}:00-03:00`);

async function main() {
  const feriados: Feriados = new Set(
    (await prisma.feriado.findMany()).map((f) => dataDoBanco(f.data)),
  );
  // Âncora: último dia útil até hoje (em São Paulo).
  let base = dataSaoPaulo(new Date());
  while (!ehDiaUtil(base, feriados)) base = somarDias(base, -1);
  const dia = (n: number) => diaUtilRelativo(base, n, feriados);

  const usuarios = await prisma.usuario.findMany({
    include: { secretaria: true },
  });
  const porEmail = (email: string) => {
    const u = usuarios.find((x) => x.email === email);
    if (!u) throw new Error(`Rode o seed base antes (falta ${email}).`);
    return u;
  };
  const equipe = {
    editora: porEmail('editora@secom.test'),
    editor: porEmail('editor@secom.test'),
    ana: porEmail('ana@secom.test'),
    bruno: porEmail('bruno@secom.test'),
    carla: porEmail('carla@secom.test'),
  };
  const secretarias = await prisma.secretaria.findMany();

  const removidas = await prisma.pauta.deleteMany({
    where: { id: { startsWith: 'demo-' } },
  });
  // A demo começa com o sino cheio: ninguém "viu" os avisos ainda.
  await prisma.usuario.updateMany({ data: { avisosVistosEm: null } });

  for (const p of PAUTAS) {
    const secretaria = secretarias.find((s) => s.nome === p.secretaria);
    if (!secretaria) throw new Error(`Secretaria ${p.secretaria} não existe.`);
    const assessor = usuarios.find(
      (u) => u.perfil === 'SECRETARIA' && u.secretariaId === secretaria.id,
    );
    const autorCriacao = assessor ?? equipe.editor;
    const ator = (q: Quem) => (q === 'sec' ? autorCriacao : equipe[q]);

    const enviadaEm = instante(dia(p.enviada), '09:00');
    const dataEvento = p.evento !== undefined ? dia(p.evento) : null;
    const foraAntecedencia = estaForaDaAntecedencia(
      p.tipo,
      enviadaEm,
      dataEvento,
      feriados,
    );
    if (foraAntecedencia && !p.justificativa) {
      throw new Error(`${p.id}: fora da antecedência sem justificativa.`);
    }

    // Percorre o fluxo pelo mesmo mapa de transições da API: se um passo
    // fosse inválido, o seed falharia em vez de gravar um estado impossível.
    let status: StatusPauta = 'ENVIADA';
    let jornalistaId: string | null = null;
    let linkPublicado: string | null = null;
    let motivoArquivamento: string | null = null;
    const eventos = [
      {
        tipo: 'CRIADA' as TipoEventoPauta,
        deStatus: null as StatusPauta | null,
        paraStatus: 'ENVIADA' as StatusPauta,
        autorId: autorCriacao.id,
        observacao: assessor ? null : REGISTRADA_POR_EDITOR,
        createdAt: enviadaEm,
      },
    ];
    for (const passo of p.passos) {
      const autor = ator(passo.quem);
      const t = resolverTransicao(passo.acao, status, autor.perfil);
      if (passo.jornalista) jornalistaId = equipe[passo.jornalista].id;
      if (passo.link) linkPublicado = passo.link;
      if (passo.acao === 'ARQUIVAR') motivoArquivamento = passo.observacao!;
      eventos.push({
        tipo: PARA_EVENTO[passo.acao],
        deStatus: status,
        paraStatus: t.para,
        autorId: autor.id,
        observacao: passo.observacao ?? null,
        createdAt: instante(dia(passo.dia), passo.hora),
      });
      status = t.para;
    }

    await prisma.pauta.create({
      data: {
        id: p.id,
        secretariaId: secretaria.id,
        criadoPorId: autorCriacao.id,
        tipo: p.tipo,
        titulo: p.titulo,
        descricao: p.descricao,
        dataEvento: dataEvento ? new Date(`${dataEvento}T00:00:00Z`) : null,
        horaEvento: dataEvento ? '10:00' : null,
        local: p.local,
        portaVozNome: p.portaVoz[0],
        portaVozTelefone: p.portaVoz[1],
        status,
        jornalistaId,
        linkPublicado,
        motivoArquivamento,
        foraAntecedencia,
        justificativaUrgencia: foraAntecedencia ? p.justificativa : null,
        enviadaEm,
        createdAt: enviadaEm,
        eventos: { create: eventos },
      },
    });
  }

  console.log(
    `Demo: ${removidas.count} pautas antigas removidas, ${PAUTAS.length} criadas (âncora ${base}).`,
  );
}

main().finally(() => prisma.$disconnect());
