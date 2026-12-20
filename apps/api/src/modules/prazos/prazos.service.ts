import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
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
  anosSemFeriados,
  avisoAnoSemFeriados,
  ResultadoSla,
  calcularTempoSecom,
  estaForaDaAntecedencia,
} from './regras.js';

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

// Casca fina sobre as funções puras: só busca os feriados no banco.
// Toda a regra fica em datas.ts / regras.ts, testada sem banco.
@Injectable()
export class PrazosService implements OnApplicationBootstrap {
  private readonly logger = new Logger(PrazosService.name);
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

  // Avisos sobre o calendário (vão no log ao subir e no relatório mensal).
  async avisosCalendario(agora = new Date()): Promise<string[]> {
    const anos = anosSemFeriados(await this.feriados(), dataSaoPaulo(agora));
    return anos.map(avisoAnoSemFeriados);
  }

  async onApplicationBootstrap() {
    for (const aviso of await this.avisosCalendario()) this.logger.warn(aviso);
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
