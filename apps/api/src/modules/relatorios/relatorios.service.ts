import { Injectable } from '@nestjs/common';
import { hojeSaoPaulo, type RelatorioMensal } from '@lagoa/shared';
import type { UsuarioAutenticado } from '../auth/auth.types.js';
import { PautaScopeService } from '../pautas/pauta-scope.service.js';
import { PrazosService } from '../prazos/prazos.service.js';
import { calcularTempoSecom } from '../prazos/regras.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { intervaloDoMes, montarRelatorio } from './relatorio.js';

@Injectable()
export class RelatoriosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: PautaScopeService,
    private readonly prazos: PrazosService,
  ) {}

  // Pautas enviadas no mês (em São Paulo). O SLA é recalculado dos eventos,
  // como no resto da API: o relatório nunca diverge do detalhe da pauta.
  async mensal(
    usuario: UsuarioAutenticado,
    mes = hojeSaoPaulo().slice(0, 7),
  ): Promise<RelatorioMensal> {
    const { inicio, fim } = intervaloDoMes(mes);
    const [secretarias, pautas, feriados, avisos] = await Promise.all([
      this.prisma.secretaria.findMany({
        orderBy: { nome: 'asc' },
        select: { id: true, nome: true },
      }),
      this.prisma.pauta.findMany({
        // O relatório também passa pelo filtro de visibilidade.
        where: {
          AND: [
            this.scope.filtro(usuario),
            { enviadaEm: { gte: inicio, lt: fim } },
          ],
        },
        select: {
          secretariaId: true,
          tipo: true,
          status: true,
          foraAntecedencia: true,
          eventos: { select: { tipo: true, createdAt: true } },
        },
      }),
      this.prazos.feriados(),
      this.prazos.avisosCalendario(),
    ]);

    const agora = new Date();
    const relatorio = montarRelatorio(
      secretarias,
      pautas.map(({ eventos, ...p }) => ({
        ...p,
        sla: calcularTempoSecom(eventos, agora, feriados),
      })),
    );
    return { mes, geradoEm: agora.toISOString(), avisos, ...relatorio };
  }
}
