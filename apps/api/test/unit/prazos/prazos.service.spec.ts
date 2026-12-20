import { PrismaService } from '../../../src/modules/prisma/prisma.service.js';
import { PrazosService } from '../../../src/modules/prazos/prazos.service.js';

// Como o Prisma devolve uma coluna @db.Date: meia-noite UTC.
const feriadoDoBanco = (data: string) => ({
  data: new Date(`${data}T00:00:00Z`),
});

function criar(datas: string[]) {
  const findMany = vi.fn().mockResolvedValue(datas.map(feriadoDoBanco));
  const prisma = { feriado: { findMany } } as unknown as PrismaService;
  return { service: new PrazosService(prisma), findMany };
}

describe('PrazosService', () => {
  it('lê o feriado do banco no dia certo, sem deslocar pelo fuso', async () => {
    const { service } = criar(['2026-09-14']);
    const feriados = await service.feriados();
    expect([...feriados]).toEqual(['2026-09-14']);
  });

  it('usa os feriados do banco no cálculo de antecedência', async () => {
    // ter 08/09 → ter 15/09: 5 dias úteis sem feriado, 4 com o 14/09.
    const enviadaEm = new Date('2026-09-08T10:00:00-03:00');
    expect(
      await criar([]).service.foraDaAntecedencia(
        'EVENTO',
        enviadaEm,
        '2026-09-15',
      ),
    ).toBe(false);
    expect(
      await criar(['2026-09-14']).service.foraDaAntecedencia(
        'EVENTO',
        enviadaEm,
        '2026-09-15',
      ),
    ).toBe(true);
  });

  it('usa os feriados do banco no SLA', async () => {
    const { service } = criar(['2026-09-14']);
    const r = await service.tempoSecom([
      { tipo: 'CRIADA', createdAt: new Date('2026-09-11T10:00:00-03:00') },
      { tipo: 'ACEITA', createdAt: new Date('2026-09-15T10:00:00-03:00') },
    ]);
    expect(r.diasUteis).toBe(1);
  });

  it('consulta o banco uma vez e reaproveita o cache', async () => {
    const { service, findMany } = criar(['2026-09-14']);
    await service.feriados();
    await service.feriados();
    expect(findMany).toHaveBeenCalledTimes(1);

    service.limparCache();
    await service.feriados();
    expect(findMany).toHaveBeenCalledTimes(2);
  });
});

describe('PrazosService.avisosCalendario', () => {
  it('avisa em português o ano sem feriados cadastrados', async () => {
    const { service } = criar(['2026-09-14', '2027-09-14']);
    expect(
      await service.avisosCalendario(new Date('2026-12-20T12:00:00-03:00')),
    ).toEqual([]);
    expect(
      await service.avisosCalendario(new Date('2027-03-01T12:00:00-03:00')),
    ).toEqual([
      'Nenhum feriado cadastrado para 2028. Até alguém cadastrar, os prazos desse ano contam feriados como dias úteis.',
    ]);
  });
});
