import {
  DataISO,
  Feriados,
  dataSaoPaulo,
  diasUteisDecorridos,
} from './datas.js';

export const PRAZO_RESPOSTA_DIAS_UTEIS = 2;
export const ANTECEDENCIA_MINIMA_DIAS_UTEIS = 5;

// Retorna true quando a pauta de EVENTO chegou com menos de 5 dias úteis.
// INFORMATIVO nunca é "fora de antecedência".
export function estaForaDaAntecedencia(
  tipo: 'EVENTO' | 'INFORMATIVO',
  enviadaEm: Date,
  dataEvento: DataISO | null | undefined,
  feriados: Feriados,
): boolean {
  if (tipo !== 'EVENTO' || !dataEvento) return false;
  const dias = diasUteisDecorridos(
    dataSaoPaulo(enviadaEm),
    dataEvento,
    feriados,
  );
  return dias < ANTECEDENCIA_MINIMA_DIAS_UTEIS;
}

export interface EventoSla {
  tipo: string; // CRIADA | DEVOLVIDA | RESPONDIDA | ACEITA | ARQUIVADA | outros (ignorados)
  createdAt: Date;
}

export interface ResultadoSla {
  diasUteis: number; // tempo da Secom, descontadas as pausas
  encerrada: boolean; // já teve decisão final
  pausada: boolean; // está com a secretaria agora
  estourou: boolean; // diasUteis > prazo
}

// Soma só os períodos em que a pauta esteve com a Secom.
export function calcularTempoSecom(
  eventos: EventoSla[],
  agora: Date,
  feriados: Feriados,
  prazo = PRAZO_RESPOSTA_DIAS_UTEIS,
): ResultadoSla {
  const ordenados = [...eventos].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  );

  let inicioTrecho: Date | null = null;
  let total = 0;
  let encerrada = false;
  let pausada = false;

  const fecharTrecho = (fim: Date) => {
    if (inicioTrecho) {
      total += diasUteisDecorridos(
        dataSaoPaulo(inicioTrecho),
        dataSaoPaulo(fim),
        feriados,
      );
      inicioTrecho = null;
    }
  };

  for (const e of ordenados) {
    if (encerrada) break;
    switch (e.tipo) {
      case 'CRIADA':
        inicioTrecho = e.createdAt;
        break;
      case 'DEVOLVIDA':
        fecharTrecho(e.createdAt);
        pausada = true;
        break;
      case 'RESPONDIDA':
        if (pausada) {
          inicioTrecho = e.createdAt;
          pausada = false;
        }
        break;
      case 'ACEITA':
      case 'ARQUIVADA':
        fecharTrecho(e.createdAt);
        pausada = false;
        encerrada = true;
        break;
    }
  }

  if (!encerrada) fecharTrecho(agora); // trecho em aberto conta até agora

  return { diasUteis: total, encerrada, pausada, estourou: total > prazo };
}

// Anos (o atual e o próximo) sem nenhum feriado cadastrado. Sem eles o
// cálculo não falha: conta feriado como dia útil, em silêncio. Por isso avisa
// com um ano de folga, antes de um evento daquele ano aparecer.
export function anosSemFeriados(feriados: Feriados, hoje: DataISO): number[] {
  const ano = Number(hoje.slice(0, 4));
  return [ano, ano + 1].filter(
    (a) => ![...feriados].some((f) => f.startsWith(`${a}-`)),
  );
}

export const avisoAnoSemFeriados = (ano: number) =>
  `Nenhum feriado cadastrado para ${ano}. Até alguém cadastrar, os prazos desse ano contam feriados como dias úteis.`;
