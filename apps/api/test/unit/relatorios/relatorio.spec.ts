import { describe, expect, it } from 'vitest';
import type { ResultadoSla } from '../../../src/modules/prazos/regras.js';
import {
  intervaloDoMes,
  montarRelatorio,
  type PautaDoRelatorio,
} from '../../../src/modules/relatorios/relatorio.js';

const SAUDE = { id: 's1', nome: 'Saúde' };
const OBRAS = { id: 's2', nome: 'Obras' };

const sla = (over: Partial<ResultadoSla> = {}): ResultadoSla => ({
  diasUteis: 1,
  encerrada: true,
  pausada: false,
  estourou: false,
  ...over,
});

const pauta = (over: Partial<PautaDoRelatorio> = {}): PautaDoRelatorio => ({
  secretariaId: SAUDE.id,
  tipo: 'INFORMATIVO',
  status: 'ACEITA',
  foraAntecedencia: false,
  sla: sla(),
  ...over,
});

describe('intervaloDoMes', () => {
  it('vai da meia-noite do dia 1 em São Paulo até a do mês seguinte', () => {
    const { inicio, fim } = intervaloDoMes('2026-03');
    expect(inicio.toISOString()).toBe('2026-03-01T03:00:00.000Z');
    expect(fim.toISOString()).toBe('2026-04-01T03:00:00.000Z');
  });

  it('dezembro vira o ano', () => {
    expect(intervaloDoMes('2026-12').fim.toISOString()).toBe(
      '2027-01-01T03:00:00.000Z',
    );
  });
});

describe('montarRelatorio', () => {
  it('lista todas as secretarias, mesmo sem pautas, com taxas nulas', () => {
    const r = montarRelatorio([SAUDE, OBRAS], []);
    expect(r.secretarias.map((s) => s.secretaria.nome)).toEqual([
      'Saúde',
      'Obras',
    ]);
    expect(r.total.total).toBe(0);
    expect(r.total.respostaSecom.percentualCumprido).toBeNull();
    expect(r.total.antecedencia.percentualNoPrazo).toBeNull();
  });

  it('classifica o SLA: cumprida, estourada (decidida ou não) e em andamento', () => {
    const r = montarRelatorio(
      [SAUDE],
      [
        pauta({ sla: sla() }), // decidida no prazo
        pauta({ sla: sla({ diasUteis: 4, estourou: true }) }), // decidida tarde
        pauta({
          status: 'EM_ANALISE',
          sla: sla({ diasUteis: 3, encerrada: false, estourou: true }),
        }), // ainda aberta, mas já estourou: conta como descumprida
        pauta({
          status: 'DEVOLVIDA',
          sla: sla({ encerrada: false, pausada: true }),
        }), // aberta e no prazo: fora da taxa
      ],
    );
    expect(r.secretarias[0].respostaSecom).toEqual({
      cumpridas: 1,
      estouradas: 2,
      emAndamento: 1,
      percentualCumprido: 33,
    });
  });

  it('antecedência considera só eventos', () => {
    const r = montarRelatorio(
      [SAUDE],
      [
        pauta({ tipo: 'EVENTO' }),
        pauta({ tipo: 'EVENTO' }),
        pauta({ tipo: 'EVENTO', foraAntecedencia: true }),
        pauta({ tipo: 'INFORMATIVO' }),
      ],
    );
    expect(r.secretarias[0].antecedencia).toEqual({
      eventos: 3,
      noPrazo: 2,
      foraDoPrazo: 1,
      percentualNoPrazo: 67,
    });
  });

  it('separa por secretaria e soma no total', () => {
    const r = montarRelatorio(
      [SAUDE, OBRAS],
      [
        pauta({ status: 'PUBLICADA' }),
        pauta({ status: 'ARQUIVADA' }),
        pauta({ secretariaId: OBRAS.id, status: 'ENVIADA' }),
      ],
    );
    const [saude, obras] = r.secretarias;
    expect(saude.total).toBe(2);
    expect(saude.porStatus).toMatchObject({ PUBLICADA: 1, ARQUIVADA: 1 });
    expect(obras.total).toBe(1);
    expect(obras.porStatus.ENVIADA).toBe(1);
    expect(r.total.total).toBe(3);
    expect(r.total.porStatus).toMatchObject({
      PUBLICADA: 1,
      ARQUIVADA: 1,
      ENVIADA: 1,
      ACEITA: 0,
    });
  });
});
