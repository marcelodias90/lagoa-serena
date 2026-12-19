import { ConflictException, ForbiddenException } from '@nestjs/common';
import {
  ACOES_PAUTA,
  ROTULO_STATUS,
  type AcaoPauta,
  type Perfil,
  type StatusPauta,
} from '@lagoa/shared';

type TipoEvento =
  | 'ANALISE_INICIADA'
  | 'DEVOLVIDA'
  | 'RESPONDIDA'
  | 'ACEITA'
  | 'REATRIBUIDA'
  | 'PUBLICADA'
  | 'ARQUIVADA';

export interface Transicao {
  de: readonly StatusPauta[];
  para: StatusPauta;
  perfis: readonly Perfil[];
  evento: TipoEvento;
  verbo: string; // para mensagens: "Não é possível <verbo> uma pauta..."
}

// Fonte única da verdade do fluxo. Mudou uma regra? É aqui.
// A visibilidade (PautaScopeService) completa este mapa: a secretaria só
// responde pauta própria e o jornalista só publica pauta atribuída a ele,
// porque as outras nem são encontradas (404).
export const TRANSICOES: Record<AcaoPauta, Transicao> = {
  INICIAR_ANALISE: {
    de: ['ENVIADA'],
    para: 'EM_ANALISE',
    perfis: ['EDITOR'],
    evento: 'ANALISE_INICIADA',
    verbo: 'iniciar a análise de',
  },
  DEVOLVER: {
    de: ['EM_ANALISE'],
    para: 'DEVOLVIDA',
    perfis: ['EDITOR'],
    evento: 'DEVOLVIDA',
    verbo: 'devolver',
  },
  RESPONDER: {
    de: ['DEVOLVIDA'],
    para: 'EM_ANALISE',
    perfis: ['SECRETARIA'],
    evento: 'RESPONDIDA',
    verbo: 'responder',
  },
  ACEITAR: {
    de: ['EM_ANALISE'],
    para: 'ACEITA',
    perfis: ['EDITOR'],
    evento: 'ACEITA',
    verbo: 'aceitar',
  },
  REATRIBUIR: {
    de: ['ACEITA'],
    para: 'ACEITA',
    perfis: ['EDITOR'],
    evento: 'REATRIBUIDA',
    verbo: 'reatribuir',
  },
  PUBLICAR: {
    de: ['ACEITA'],
    para: 'PUBLICADA',
    perfis: ['JORNALISTA', 'EDITOR'],
    evento: 'PUBLICADA',
    verbo: 'publicar',
  },
  ARQUIVAR: {
    de: ['ENVIADA', 'EM_ANALISE', 'DEVOLVIDA'],
    para: 'ARQUIVADA',
    perfis: ['EDITOR'],
    evento: 'ARQUIVADA',
    verbo: 'arquivar',
  },
};

// Devolve a transição ou lança: 403 se o perfil não pode fazer a ação,
// 409 se a pauta não está num status que permita a ação.
export function resolverTransicao(
  acao: AcaoPauta,
  status: StatusPauta,
  perfil: Perfil,
): Transicao {
  const t = TRANSICOES[acao];
  if (!t.perfis.includes(perfil)) {
    throw new ForbiddenException(`Seu perfil não pode ${t.verbo} pautas.`);
  }
  if (!t.de.includes(status)) {
    throw new ConflictException(
      `Não é possível ${t.verbo} uma pauta com status "${ROTULO_STATUS[status]}".`,
    );
  }
  return t;
}

// Ações que o perfil pode fazer agora, para o front mostrar só os botões válidos.
export function acoesDisponiveis(
  status: StatusPauta,
  perfil: Perfil,
): AcaoPauta[] {
  return ACOES_PAUTA.filter((acao) => {
    const t = TRANSICOES[acao];
    return t.perfis.includes(perfil) && t.de.includes(status);
  });
}
