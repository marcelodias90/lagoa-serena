import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Antecedencia } from '@lagoa/shared';
import {
  DataISO,
  Feriados,
  dataDoBanco,
  dataSaoPaulo,
  diasUteisDecorridos,
} from './datas.js';
import {
  ANTECEDENCIA_MINIMA_DIAS_UTEIS,
  EventoSla,
  ResultadoSla,
  calcularTempoSecom,
  estaForaDaAntecedencia,
} from './regras.js';

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

// Casca fina sobre as funções puras: só busca os feriados no banco.
// Toda a regra fica em datas.ts / regras.ts, testada sem banco.
@Injectable()
export class PrazosService {
  private cache: { feriados: Feriados; expiraEm: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  // A tabela muda talvez uma vez por ano; 1h de cache evita uma consulta
  // por pauta listada sem exigir reinício quando alguém cadastra um feriado.
  async feriados(): Promise<Feriados> {
    const agora = Date.now();
    if (this.cache && this.cache.expiraEm > agora) return this.cache.feriados;

    const linhas = await this.prisma.feriado.findMany({
      select: { data: true },
    });
    const feriados: Feriados = new Set(linhas.map((f) => dataDoBanco(f.data)));
    this.cache = { feriados, expiraEm: agora + CACHE_TTL_MS };
    return feriados;
  }

  limparCache() {
    this.cache = null;
  }

  async foraDaAntecedencia(
    tipo: 'EVENTO' | 'INFORMATIVO',
    enviadaEm: Date,
    dataEvento: DataISO | null | undefined,
  ): Promise<boolean> {
    return estaForaDaAntecedencia(
      tipo,
      enviadaEm,
      dataEvento,
      await this.feriados(),
    );
  }

  // Mesma regra usada ao criar a pauta, exposta para o aviso do formulário.
  async antecedencia(
    dataEvento: DataISO,
    agora = new Date(),
  ): Promise<Antecedencia> {
    const feriados = await this.feriados();
    return {
      diasUteis: diasUteisDecorridos(dataSaoPaulo(agora), dataEvento, feriados),
      minimo: ANTECEDENCIA_MINIMA_DIAS_UTEIS,
      foraAntecedencia: estaForaDaAntecedencia(
        'EVENTO',
        agora,
        dataEvento,
        feriados,
      ),
    };
  }

  async tempoSecom(
    eventos: EventoSla[],
    agora = new Date(),
  ): Promise<ResultadoSla> {
    return calcularTempoSecom(eventos, agora, await this.feriados());
  }
}
