import {
  adicionarDiasUteis,
  contarDiasUteis,
  dataSaoPaulo,
  diasUteisDecorridos,
  ehDiaUtil,
  proximoDiaUtil,
} from '../../../src/modules/prazos/datas.js';
import {
  anosSemFeriados,
  calcularTempoSecom,
  estaForaDaAntecedencia,
} from '../../../src/modules/prazos/regras.js';

// Calendário de referência (2026):
//   02/03 seg, 03/03 ter, 04/03 qua, 05/03 qui, 06/03 sex, 07/03 sáb, 08/03 dom, 09/03 seg
//   30/03 seg ... 03/04 sex (Sexta-feira Santa) ... 06/04 seg
//   07/09 seg (Independência) ... 11/09 sex, 14/09 seg (aniversário da cidade), 15/09 ter
const FERIADOS = new Set(['2026-04-03', '2026-09-07', '2026-09-14']);

// Instante no horário de São Paulo (UTC-3, sem horário de verão desde 2019).
const sp = (data: string, hora = '10:00') =>
  new Date(`${data}T${hora}:00-03:00`);

describe('datas', () => {
  it('fim de semana e feriado não são dias úteis', () => {
    expect(ehDiaUtil('2026-03-02', FERIADOS)).toBe(true); // segunda
    expect(ehDiaUtil('2026-03-07', FERIADOS)).toBe(false); // sábado
    expect(ehDiaUtil('2026-03-08', FERIADOS)).toBe(false); // domingo
    expect(ehDiaUtil('2026-09-14', FERIADOS)).toBe(false); // 14/09
  });

  it('próximo dia útil pula fim de semana e feriado', () => {
    expect(proximoDiaUtil('2026-03-02', FERIADOS)).toBe('2026-03-02');
    expect(proximoDiaUtil('2026-03-07', FERIADOS)).toBe('2026-03-09');
    expect(proximoDiaUtil('2026-09-12', FERIADOS)).toBe('2026-09-15');
  });

  it('conta dias úteis depois do inicial, até e incluindo o final', () => {
    expect(contarDiasUteis('2026-03-02', '2026-03-04', FERIADOS)).toBe(2); // seg → qua
    expect(contarDiasUteis('2026-03-02', '2026-03-02', FERIADOS)).toBe(0); // mesmo dia
    expect(contarDiasUteis('2026-03-06', '2026-03-09', FERIADOS)).toBe(1); // sex → seg
    expect(contarDiasUteis('2026-03-02', '2026-03-09', FERIADOS)).toBe(5); // seg → seg
  });

  it('feriado no meio do intervalo não conta', () => {
    expect(contarDiasUteis('2026-09-11', '2026-09-15', FERIADOS)).toBe(1); // sex → ter, pula 14/09
    expect(contarDiasUteis('2026-03-30', '2026-04-06', FERIADOS)).toBe(4); // Sexta-feira Santa
  });

  it('relógio iniciado em dia não útil começa no próximo dia útil', () => {
    expect(diasUteisDecorridos('2026-03-07', '2026-03-09', FERIADOS)).toBe(0); // sáb → seg
    expect(diasUteisDecorridos('2026-03-07', '2026-03-10', FERIADOS)).toBe(1); // sáb → ter
    expect(diasUteisDecorridos('2026-03-07', '2026-03-08', FERIADOS)).toBe(0); // fim antes do início efetivo
  });

  it('adiciona dias úteis pulando fim de semana e feriado', () => {
    expect(adicionarDiasUteis('2026-03-02', 5, FERIADOS)).toBe('2026-03-09');
    expect(adicionarDiasUteis('2026-09-11', 1, FERIADOS)).toBe('2026-09-15');
    expect(adicionarDiasUteis('2026-03-02', 0, FERIADOS)).toBe('2026-03-02');
    expect(() => adicionarDiasUteis('2026-03-02', -1, FERIADOS)).toThrow();
  });

  it('converte o instante para a data civil de São Paulo, não a de UTC', () => {
    // 23:30 de sexta em SP já é sábado em UTC.
    expect(dataSaoPaulo(sp('2026-03-06', '23:30'))).toBe('2026-03-06');
    expect(dataSaoPaulo(sp('2026-03-07', '00:30'))).toBe('2026-03-07');
  });
});

describe('estaForaDaAntecedencia', () => {
  it('evento com 5 dias úteis de antecedência atende', () => {
    expect(
      estaForaDaAntecedencia(
        'EVENTO',
        sp('2026-03-02'),
        '2026-03-09',
        FERIADOS,
      ),
    ).toBe(false);
  });

  it('evento com 4 dias úteis está fora', () => {
    expect(
      estaForaDaAntecedencia(
        'EVENTO',
        sp('2026-03-02'),
        '2026-03-06',
        FERIADOS,
      ),
    ).toBe(true);
  });

  it('o feriado de 14/09 reduz a antecedência', () => {
    // ter 08/09 → ter 15/09: seriam 5, mas 14/09 não conta.
    expect(
      estaForaDaAntecedencia(
        'EVENTO',
        sp('2026-09-08'),
        '2026-09-15',
        FERIADOS,
      ),
    ).toBe(true);
  });

  it('envio no sábado começa a contar na segunda', () => {
    // sáb 07/03 → seg 16/03: conta de seg 09/03 = 5 dias úteis.
    expect(
      estaForaDaAntecedencia(
        'EVENTO',
        sp('2026-03-07'),
        '2026-03-16',
        FERIADOS,
      ),
    ).toBe(false);
    // sáb 07/03 → sex 13/03: 4 dias úteis.
    expect(
      estaForaDaAntecedencia(
        'EVENTO',
        sp('2026-03-07'),
        '2026-03-13',
        FERIADOS,
      ),
    ).toBe(true);
  });

  it('INFORMATIVO nunca está fora da antecedência', () => {
    expect(
      estaForaDaAntecedencia(
        'INFORMATIVO',
        sp('2026-03-02'),
        '2026-03-03',
        FERIADOS,
      ),
    ).toBe(false);
    expect(
      estaForaDaAntecedencia('INFORMATIVO', sp('2026-03-02'), null, FERIADOS),
    ).toBe(false);
  });
});

describe('calcularTempoSecom', () => {
  const agora = sp('2026-12-31');

  it('decidida em 2 dias úteis cumpre o prazo', () => {
    const r = calcularTempoSecom(
      [
        { tipo: 'CRIADA', createdAt: sp('2026-03-02') },
        { tipo: 'ANALISE_INICIADA', createdAt: sp('2026-03-03') },
        { tipo: 'ACEITA', createdAt: sp('2026-03-04', '16:00') },
      ],
      agora,
      FERIADOS,
    );
    expect(r).toEqual({
      diasUteis: 2,
      encerrada: true,
      pausada: false,
      estourou: false,
    });
  });

  it('decidida em 3 dias úteis estoura o prazo', () => {
    const r = calcularTempoSecom(
      [
        { tipo: 'CRIADA', createdAt: sp('2026-03-02') },
        { tipo: 'ARQUIVADA', createdAt: sp('2026-03-05') },
      ],
      agora,
      FERIADOS,
    );
    expect(r.diasUteis).toBe(3);
    expect(r.estourou).toBe(true);
  });

  it('decidida no mesmo dia conta 0', () => {
    const r = calcularTempoSecom(
      [
        { tipo: 'CRIADA', createdAt: sp('2026-03-02', '09:00') },
        { tipo: 'ACEITA', createdAt: sp('2026-03-02', '17:00') },
      ],
      agora,
      FERIADOS,
    );
    expect(r.diasUteis).toBe(0);
  });

  it('tempo parado na secretaria não conta contra a Secom', () => {
    // seg → ter (1) com a Secom; ter → sex com a secretaria (pausa); sex → seg (1).
    const r = calcularTempoSecom(
      [
        { tipo: 'CRIADA', createdAt: sp('2026-03-02') },
        { tipo: 'DEVOLVIDA', createdAt: sp('2026-03-03') },
        { tipo: 'RESPONDIDA', createdAt: sp('2026-03-06') },
        { tipo: 'ACEITA', createdAt: sp('2026-03-09') },
      ],
      agora,
      FERIADOS,
    );
    expect(r).toEqual({
      diasUteis: 2,
      encerrada: true,
      pausada: false,
      estourou: false,
    });
  });

  it('pauta devolvida e ainda sem resposta fica pausada', () => {
    const r = calcularTempoSecom(
      [
        { tipo: 'CRIADA', createdAt: sp('2026-03-02') },
        { tipo: 'DEVOLVIDA', createdAt: sp('2026-03-03') },
      ],
      sp('2026-03-13'),
      FERIADOS,
    );
    expect(r).toEqual({
      diasUteis: 1,
      encerrada: false,
      pausada: true,
      estourou: false,
    });
  });

  it('pauta em aberto com a Secom conta até agora', () => {
    const r = calcularTempoSecom(
      [{ tipo: 'CRIADA', createdAt: sp('2026-03-02') }],
      sp('2026-03-05'),
      FERIADOS,
    );
    expect(r).toEqual({
      diasUteis: 3,
      encerrada: false,
      pausada: false,
      estourou: true,
    });
  });

  it('arquivada direto da devolução não conta o tempo da pausa', () => {
    const r = calcularTempoSecom(
      [
        { tipo: 'CRIADA', createdAt: sp('2026-03-02') },
        { tipo: 'DEVOLVIDA', createdAt: sp('2026-03-03') },
        { tipo: 'ARQUIVADA', createdAt: sp('2026-03-10') },
      ],
      agora,
      FERIADOS,
    );
    expect(r).toEqual({
      diasUteis: 1,
      encerrada: true,
      pausada: false,
      estourou: false,
    });
  });

  it('enviada no sábado começa a contar na segunda', () => {
    const eventos = [{ tipo: 'CRIADA', createdAt: sp('2026-03-07') }];
    expect(
      calcularTempoSecom(
        [...eventos, { tipo: 'ACEITA', createdAt: sp('2026-03-09') }],
        agora,
        FERIADOS,
      ).diasUteis,
    ).toBe(0);
    expect(
      calcularTempoSecom(
        [...eventos, { tipo: 'ACEITA', createdAt: sp('2026-03-11') }],
        agora,
        FERIADOS,
      ).diasUteis,
    ).toBe(2);
  });

  it('enviada às 23:30 de sexta em SP conta a partir de sexta, não de sábado (UTC)', () => {
    const r = calcularTempoSecom(
      [
        { tipo: 'CRIADA', createdAt: sp('2026-03-06', '23:30') },
        { tipo: 'ACEITA', createdAt: sp('2026-03-09') },
      ],
      agora,
      FERIADOS,
    );
    expect(r.diasUteis).toBe(1);
  });

  it('feriado no meio não conta no SLA', () => {
    const r = calcularTempoSecom(
      [
        { tipo: 'CRIADA', createdAt: sp('2026-09-11') },
        { tipo: 'ACEITA', createdAt: sp('2026-09-15') },
      ],
      agora,
      FERIADOS,
    );
    expect(r.diasUteis).toBe(1);
  });

  it('eventos fora de ordem dão o mesmo resultado', () => {
    const r = calcularTempoSecom(
      [
        { tipo: 'ACEITA', createdAt: sp('2026-03-09') },
        { tipo: 'RESPONDIDA', createdAt: sp('2026-03-06') },
        { tipo: 'CRIADA', createdAt: sp('2026-03-02') },
        { tipo: 'DEVOLVIDA', createdAt: sp('2026-03-03') },
      ],
      agora,
      FERIADOS,
    );
    expect(r.diasUteis).toBe(2);
    expect(r.encerrada).toBe(true);
  });

  it('eventos depois da decisão não alteram o SLA', () => {
    const r = calcularTempoSecom(
      [
        { tipo: 'CRIADA', createdAt: sp('2026-03-02') },
        { tipo: 'ACEITA', createdAt: sp('2026-03-03') },
        { tipo: 'REATRIBUIDA', createdAt: sp('2026-03-10') },
        { tipo: 'PUBLICADA', createdAt: sp('2026-03-20') },
      ],
      agora,
      FERIADOS,
    );
    expect(r).toEqual({
      diasUteis: 1,
      encerrada: true,
      pausada: false,
      estourou: false,
    });
  });
});

describe('anosSemFeriados', () => {
  const feriados = new Set(['2026-09-14', '2027-09-14']);

  it('nada a avisar quando o ano atual e o próximo têm feriados', () => {
    expect(anosSemFeriados(feriados, '2026-12-20')).toEqual([]);
  });

  it('avisa o próximo ano com um ano de folga', () => {
    expect(anosSemFeriados(feriados, '2027-01-04')).toEqual([2028]);
  });

  it('avisa os dois anos quando a tabela está vazia ou velha', () => {
    expect(anosSemFeriados(new Set(), '2026-03-02')).toEqual([2026, 2027]);
    expect(anosSemFeriados(feriados, '2029-06-01')).toEqual([2029, 2030]);
  });
});
