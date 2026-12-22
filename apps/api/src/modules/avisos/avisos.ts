import type { Aviso, Avisos, Perfil } from '@lagoa/shared';
import type { TipoEventoPauta } from '@prisma/client';

// Regra de "quem precisa saber de qual evento". Funções puras: o serviço só
// busca os eventos (já filtrados pela visibilidade) e entrega aqui.
// É a mesma regra que um dia vai disparar e-mail e WhatsApp.

export interface EventoParaAviso {
  id: string;
  tipo: TipoEventoPauta;
  autorId: string;
  autorNome: string;
  observacao: string | null;
  createdAt: Date;
  pauta: { id: string; titulo: string; secretaria: string };
}

type Texto = (e: EventoParaAviso) => string;

// Só entra no sino o que muda algo para a pessoa. O que não está aqui não
// gera aviso (ex.: o editor não é avisado de que outro editor iniciou análise).
export const AVISOS_POR_PERFIL: Record<
  Perfil,
  Partial<Record<TipoEventoPauta, Texto>>
> = {
  SECRETARIA: {
    CRIADA: () => 'A Secom registrou uma pauta em nome da sua secretaria.',
    ANALISE_INICIADA: () => 'A Secom começou a analisar sua pauta.',
    DEVOLVIDA: () => 'A Secom devolveu sua pauta com uma pergunta.',
    ACEITA: () => 'Sua pauta foi aceita e vai virar matéria.',
    ARQUIVADA: () => 'Sua pauta foi arquivada.',
    PUBLICADA: () => 'A matéria da sua pauta foi publicada.',
  },
  JORNALISTA: {
    ACEITA: () => 'Uma pauta foi atribuída a você.',
    REATRIBUIDA: () => 'Uma pauta foi atribuída a você.',
    PUBLICADA: (e) => `${e.autorNome} marcou sua pauta como publicada.`,
  },
  EDITOR: {
    CRIADA: (e) => `Nova pauta enviada por ${e.pauta.secretaria}.`,
    RESPONDIDA: (e) => `${e.pauta.secretaria} respondeu à pergunta da Secom.`,
    PUBLICADA: (e) => `${e.autorNome} publicou a matéria.`,
  },
};

// Eventos em que o texto do histórico (pergunta, resposta, motivo) ajuda a
// entender o aviso sem abrir a pauta.
const MOSTRA_OBSERVACAO = new Set<TipoEventoPauta>([
  'DEVOLVIDA',
  'RESPONDIDA',
  'ARQUIVADA',
]);

const ATRIBUICAO = new Set<TipoEventoPauta>(['ACEITA', 'REATRIBUIDA']);

export const tiposDeAviso = (perfil: Perfil) =>
  Object.keys(AVISOS_POR_PERFIL[perfil] ?? {}) as TipoEventoPauta[];

export function montarAvisos(
  eventos: readonly EventoParaAviso[],
  usuario: { id: string; perfil: Perfil },
  vistosEm: Date | null,
  limite = 30,
): Avisos {
  const regras = AVISOS_POR_PERFIL[usuario.perfil] ?? {};
  const ordenados = [...eventos].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  );

  const itens: Aviso[] = [];
  const atribuicaoVista = new Set<string>();
  for (const e of ordenados) {
    const texto = regras[e.tipo];
    // Ninguém é avisado do que ele mesmo fez.
    if (!texto || e.autorId === usuario.id) continue;

    // A visibilidade só garante que a pauta é do jornalista AGORA. Se ela foi
    // aceita para a Ana e depois passada ao Bruno, o "aceita" antigo não foi
    // para o Bruno: vale só a atribuição mais recente de cada pauta.
    if (ATRIBUICAO.has(e.tipo)) {
      if (atribuicaoVista.has(e.pauta.id)) continue;
      atribuicaoVista.add(e.pauta.id);
    }

    itens.push({
      id: e.id,
      tipo: e.tipo,
      texto: texto(e),
      observacao: MOSTRA_OBSERVACAO.has(e.tipo) ? e.observacao : null,
      criadoEm: e.createdAt.toISOString(),
      lido: vistosEm !== null && e.createdAt <= vistosEm,
      pauta: e.pauta,
    });
  }

  return {
    naoLidos: itens.filter((a) => !a.lido).length,
    itens: itens.slice(0, limite),
  };
}
