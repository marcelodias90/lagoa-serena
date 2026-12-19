import {
  STATUS_PAUTA,
  type LinhaRelatorio,
  type StatusPauta,
  type TipoPauta,
} from '@lagoa/shared';
import type { ResultadoSla } from '../prazos/regras.js';

// O que o relatório precisa saber de cada pauta (o SLA já calculado).
export interface PautaDoRelatorio {
  secretariaId: string;
  tipo: TipoPauta;
  status: StatusPauta;
  foraAntecedencia: boolean;
  sla: ResultadoSla;
}

// Intervalo [inicio, fim) do mês em São Paulo, em instantes UTC.
// São Paulo está em UTC-3 o ano todo (sem horário de verão desde 2019).
export function intervaloDoMes(mes: string): { inicio: Date; fim: Date } {
  const [ano, m] = mes.split('-').map(Number);
  return {
    inicio: new Date(Date.UTC(ano, m - 1, 1, 3)),
    fim: new Date(Date.UTC(ano, m, 1, 3)),
  };
}

const percentual = (parte: number, todo: number) =>
  todo === 0 ? null : Math.round((parte / todo) * 100);

export function linhaVazia(): LinhaRelatorio {
  return {
    total: 0,
    porStatus: Object.fromEntries(STATUS_PAUTA.map((s) => [s, 0])) as Record<
      StatusPauta,
      number
    >,
    respostaSecom: {
      cumpridas: 0,
      estouradas: 0,
      emAndamento: 0,
      percentualCumprido: null,
    },
    antecedencia: {
      eventos: 0,
      noPrazo: 0,
      foraDoPrazo: 0,
      percentualNoPrazo: null,
    },
  };
}

export function somarPauta(linha: LinhaRelatorio, p: PautaDoRelatorio) {
  linha.total++;
  linha.porStatus[p.status]++;

  // SLA de resposta: pauta que já passou de 2 dias úteis está descumprida
  // mesmo sem decisão (o tempo só cresce). A que ainda está no prazo e sem
  // decisão fica "em andamento" e não entra na taxa.
  const r = linha.respostaSecom;
  if (p.sla.estourou) r.estouradas++;
  else if (p.sla.encerrada) r.cumpridas++;
  else r.emAndamento++;

  // Antecedência só existe para EVENTO.
  if (p.tipo === 'EVENTO') {
    const a = linha.antecedencia;
    a.eventos++;
    if (p.foraAntecedencia) a.foraDoPrazo++;
    else a.noPrazo++;
  }
}

export function fecharPercentuais(linha: LinhaRelatorio): LinhaRelatorio {
  const r = linha.respostaSecom;
  r.percentualCumprido = percentual(r.cumpridas, r.cumpridas + r.estouradas);
  const a = linha.antecedencia;
  a.percentualNoPrazo = percentual(a.noPrazo, a.eventos);
  return linha;
}

// Uma linha por secretaria (todas aparecem, mesmo com zero) e o total.
export function montarRelatorio(
  secretarias: { id: string; nome: string }[],
  pautas: PautaDoRelatorio[],
) {
  const porSecretaria = new Map(
    secretarias.map((s) => [s.id, { secretaria: s, ...linhaVazia() }]),
  );
  const total = linhaVazia();
  for (const p of pautas) {
    const linha = porSecretaria.get(p.secretariaId);
    if (linha) somarPauta(linha, p);
    somarPauta(total, p);
  }
  const linhas = [...porSecretaria.values()];
  linhas.forEach(fecharPercentuais);
  return { secretarias: linhas, total: fecharPercentuais(total) };
}
