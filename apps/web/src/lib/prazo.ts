import type { Sla } from '../api/tipos';
import { plural } from './formato';

export const PRAZO_RESPOSTA = 2;

// Situação do prazo de resposta da Secom (2 dias úteis, pausa na devolução).
export function situacaoPrazo(sla: Sla): {
  texto: string;
  tom: 'ok' | 'atencao' | 'estourado' | 'pausado' | 'neutro';
} {
  const dias = plural(sla.diasUteis, 'dia útil', 'dias úteis');
  if (sla.encerrada) {
    if (sla.diasUteis === 0) {
      return { texto: 'Respondida no mesmo dia (no prazo)', tom: 'ok' };
    }
    return sla.estourou
      ? { texto: `Respondida em ${dias} (fora do prazo)`, tom: 'estourado' }
      : { texto: `Respondida em ${dias} (no prazo)`, tom: 'ok' };
  }
  if (sla.pausada) {
    return {
      texto: `Prazo pausado: aguardando a secretaria (${dias} até agora)`,
      tom: 'pausado',
    };
  }
  if (sla.estourou) {
    return { texto: `Prazo de resposta estourado (${dias})`, tom: 'estourado' };
  }
  if (sla.diasUteis >= PRAZO_RESPOSTA) {
    return { texto: 'Prazo de resposta vence hoje', tom: 'atencao' };
  }
  return {
    texto: `${sla.diasUteis} de ${PRAZO_RESPOSTA} dias úteis para responder`,
    tom: 'neutro',
  };
}
