import type { Perfil } from '@lagoa/shared';
import {
  AVISOS_POR_PERFIL,
  montarAvisos,
  tiposDeAviso,
  type EventoParaAviso,
} from '../../../src/modules/avisos/avisos.js';

let seq = 0;
function evento(
  tipo: EventoParaAviso['tipo'],
  minuto: number,
  extra: Partial<EventoParaAviso> = {},
): EventoParaAviso {
  seq += 1;
  return {
    id: `ev-${seq}`,
    tipo,
    autorId: 'outra-pessoa',
    autorNome: 'Editora Secom',
    observacao: null,
    createdAt: new Date(Date.UTC(2026, 11, 22, 12, minuto)),
    pauta: { id: 'p1', titulo: 'Vacinação', secretaria: 'Saúde' },
    ...extra,
  };
}

const usuario = (perfil: Perfil, id = 'eu') => ({ id, perfil });

describe('montarAvisos', () => {
  it('ninguém é avisado da própria ação', () => {
    const r = montarAvisos(
      [evento('CRIADA', 0, { autorId: 'eu' }), evento('CRIADA', 1)],
      usuario('EDITOR'),
      null,
    );
    expect(r.itens.map((a) => a.id)).toEqual([`ev-${seq}`]);
  });

  it('cada perfil só recebe os tipos de evento que lhe interessam', () => {
    const todos = [
      evento('CRIADA', 0),
      evento('ANALISE_INICIADA', 1),
      evento('DEVOLVIDA', 2),
      evento('RESPONDIDA', 3),
      evento('ACEITA', 4),
      evento('PUBLICADA', 5),
    ];
    const tipos = (perfil: Perfil) =>
      montarAvisos(todos, usuario(perfil), null)
        .itens.map((a) => a.tipo)
        .sort();

    expect(tipos('SECRETARIA')).toEqual([
      'ACEITA',
      'ANALISE_INICIADA',
      'CRIADA',
      'DEVOLVIDA',
      'PUBLICADA',
    ]);
    expect(tipos('EDITOR')).toEqual(['CRIADA', 'PUBLICADA', 'RESPONDIDA']);
    expect(tipos('JORNALISTA')).toEqual(['ACEITA', 'PUBLICADA']);
  });

  it('o filtro do banco usa os mesmos tipos da regra', () => {
    for (const perfil of ['SECRETARIA', 'EDITOR', 'JORNALISTA'] as const) {
      expect(tiposDeAviso(perfil).sort()).toEqual(
        Object.keys(AVISOS_POR_PERFIL[perfil]).sort(),
      );
    }
  });

  it('jornalista: vale só a atribuição mais recente de cada pauta', () => {
    // Aceita para outra pessoa e depois passada para mim: um aviso só.
    const r = montarAvisos(
      [
        evento('ACEITA', 0),
        evento('REATRIBUIDA', 5),
        evento('ACEITA', 1, {
          pauta: { id: 'p2', titulo: 'Obra', secretaria: 'Obras' },
        }),
      ],
      usuario('JORNALISTA'),
      null,
    );
    expect(r.itens.map((a) => [a.tipo, a.pauta.id])).toEqual([
      ['REATRIBUIDA', 'p1'],
      ['ACEITA', 'p2'],
    ]);
  });

  it('mais recentes primeiro, mesmo com eventos fora de ordem', () => {
    const r = montarAvisos(
      [evento('CRIADA', 1), evento('RESPONDIDA', 9), evento('CRIADA', 4)],
      usuario('EDITOR'),
      null,
    );
    expect(r.itens.map((a) => a.criadoEm)).toEqual(
      r.itens
        .map((a) => a.criadoEm)
        .sort()
        .reverse(),
    );
  });

  it('conta não lidos depois da última visita, inclusive além do limite', () => {
    const eventos = Array.from({ length: 40 }, (_, i) => evento('CRIADA', i));
    const ate = (minuto: number) =>
      new Date(Date.UTC(2026, 11, 22, 12, minuto));

    // Viu até o minuto 4: 35 não lidos, mas a lista mostra só 30.
    const r1 = montarAvisos(eventos, usuario('EDITOR'), ate(4));
    expect(r1.itens).toHaveLength(30);
    expect(r1.naoLidos).toBe(35);

    // Viu até o minuto 19: 20 não lidos; o aviso do minuto 10 aparece lido.
    const r2 = montarAvisos(eventos, usuario('EDITOR'), ate(19));
    expect(r2.naoLidos).toBe(20);
    expect(r2.itens.at(-1)).toMatchObject({ lido: true });
    expect(r2.itens[0]).toMatchObject({ lido: false });
  });

  it('sem visita registrada, tudo é não lido', () => {
    const r = montarAvisos(
      [evento('CRIADA', 0), evento('CRIADA', 1)],
      usuario('EDITOR'),
      null,
    );
    expect(r.naoLidos).toBe(2);
    expect(r.itens.every((a) => !a.lido)).toBe(true);
  });

  it('mostra a pergunta, a resposta e o motivo, mas não outras observações', () => {
    const r = montarAvisos(
      [
        evento('DEVOLVIDA', 0, { observacao: 'Qual o horário?' }),
        evento('CRIADA', 1, {
          observacao: 'Registrada pela Secom em nome da secretaria.',
        }),
      ],
      usuario('SECRETARIA'),
      null,
    );
    const porTipo = Object.fromEntries(
      r.itens.map((a) => [a.tipo, a.observacao]),
    );
    expect(porTipo).toEqual({ DEVOLVIDA: 'Qual o horário?', CRIADA: null });
  });

  it('texto em português, com a secretaria ou o autor quando ajuda', () => {
    const [aviso] = montarAvisos(
      [evento('RESPONDIDA', 0)],
      usuario('EDITOR'),
      null,
    ).itens;
    expect(aviso.texto).toBe('Saúde respondeu à pergunta da Secom.');
  });
});
