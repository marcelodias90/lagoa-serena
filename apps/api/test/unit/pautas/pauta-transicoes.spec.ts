import { ConflictException, ForbiddenException } from '@nestjs/common';
import {
  ACOES_PAUTA,
  PERFIS,
  STATUS_PAUTA,
  type AcaoPauta,
  type Perfil,
  type StatusPauta,
} from '@lagoa/shared';
import {
  acoesDisponiveis,
  resolverTransicao,
} from '../../../src/modules/pautas/pauta-transicoes.js';

// Tabela esperada, escrita à parte do mapa, para o teste não repetir o código.
// [ação, status de origem, perfil] → status de destino
const PERMITIDAS: [AcaoPauta, StatusPauta, Perfil, StatusPauta][] = [
  ['INICIAR_ANALISE', 'ENVIADA', 'EDITOR', 'EM_ANALISE'],
  ['DEVOLVER', 'EM_ANALISE', 'EDITOR', 'DEVOLVIDA'],
  ['RESPONDER', 'DEVOLVIDA', 'SECRETARIA', 'EM_ANALISE'],
  ['ACEITAR', 'EM_ANALISE', 'EDITOR', 'ACEITA'],
  ['REATRIBUIR', 'ACEITA', 'EDITOR', 'ACEITA'],
  ['PUBLICAR', 'ACEITA', 'JORNALISTA', 'PUBLICADA'],
  ['PUBLICAR', 'ACEITA', 'EDITOR', 'PUBLICADA'],
  ['ARQUIVAR', 'ENVIADA', 'EDITOR', 'ARQUIVADA'],
  ['ARQUIVAR', 'EM_ANALISE', 'EDITOR', 'ARQUIVADA'],
  ['ARQUIVAR', 'DEVOLVIDA', 'EDITOR', 'ARQUIVADA'],
];

const permitida = (a: AcaoPauta, s: StatusPauta, p: Perfil) =>
  PERMITIDAS.some(([pa, ps, pp]) => pa === a && ps === s && pp === p);

describe('mapa de transições', () => {
  it.each(PERMITIDAS)('%s de %s por %s leva a %s', (acao, de, perfil, para) => {
    expect(resolverTransicao(acao, de, perfil).para).toBe(para);
  });

  // Varre todas as 7 × 6 × 3 combinações: tudo fora da tabela é negado.
  it('nega todas as outras combinações', () => {
    let negadas = 0;
    for (const acao of ACOES_PAUTA)
      for (const status of STATUS_PAUTA)
        for (const perfil of PERFIS) {
          if (permitida(acao, status, perfil)) continue;
          expect(() => resolverTransicao(acao, status, perfil)).toThrow();
          negadas++;
        }
    expect(negadas).toBe(7 * 6 * 3 - PERMITIDAS.length);
  });

  it('perfil sem permissão é 403; status errado é 409', () => {
    expect(() =>
      resolverTransicao('INICIAR_ANALISE', 'ENVIADA', 'SECRETARIA'),
    ).toThrow(ForbiddenException);
    expect(() =>
      resolverTransicao('PUBLICAR', 'EM_ANALISE', 'JORNALISTA'),
    ).toThrow(ConflictException);
  });

  it('pauta publicada ou arquivada não aceita mais nenhuma ação', () => {
    for (const status of ['PUBLICADA', 'ARQUIVADA'] as const)
      for (const perfil of PERFIS)
        expect(acoesDisponiveis(status, perfil)).toEqual([]);
  });

  it('mensagem de status errado é legível', () => {
    expect(() => resolverTransicao('ACEITAR', 'ARQUIVADA', 'EDITOR')).toThrow(
      'Não é possível aceitar uma pauta com status "Arquivada".',
    );
  });

  it('ações disponíveis por perfil', () => {
    expect(acoesDisponiveis('EM_ANALISE', 'EDITOR')).toEqual([
      'DEVOLVER',
      'ACEITAR',
      'ARQUIVAR',
    ]);
    expect(acoesDisponiveis('DEVOLVIDA', 'SECRETARIA')).toEqual(['RESPONDER']);
    expect(acoesDisponiveis('ACEITA', 'JORNALISTA')).toEqual(['PUBLICAR']);
  });
});
