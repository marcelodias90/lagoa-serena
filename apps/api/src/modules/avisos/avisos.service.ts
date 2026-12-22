import { Injectable } from '@nestjs/common';
import type { Avisos } from '@lagoa/shared';
import type { UsuarioAutenticado } from '../auth/auth.types.js';
import { PautaScopeService } from '../pautas/pauta-scope.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { montarAvisos, tiposDeAviso } from './avisos.js';

// Avisos dos últimos 30 dias. Mais antigo que isso, a pessoa já viu na lista.
const JANELA_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class AvisosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: PautaScopeService,
  ) {}

  async listar(usuario: UsuarioAutenticado): Promise<Avisos> {
    const [eventos, eu] = await Promise.all([
      this.prisma.pautaEvento.findMany({
        where: {
          createdAt: { gte: new Date(Date.now() - JANELA_MS) },
          tipo: { in: tiposDeAviso(usuario.perfil) },
          autorId: { not: usuario.id },
          // Mesmo filtro de visibilidade das pautas: a Saúde nunca recebe
          // aviso de pauta de Obras.
          pauta: this.scope.filtro(usuario),
        },
        orderBy: { createdAt: 'desc' },
        take: 200,
        select: {
          id: true,
          tipo: true,
          autorId: true,
          observacao: true,
          createdAt: true,
          autor: { select: { nome: true } },
          pauta: {
            select: {
              id: true,
              titulo: true,
              secretaria: { select: { nome: true } },
            },
          },
        },
      }),
      this.prisma.usuario.findUnique({
        where: { id: usuario.id },
        select: { avisosVistosEm: true },
      }),
    ]);

    return montarAvisos(
      eventos.map(({ autor, pauta, ...e }) => ({
        ...e,
        autorNome: autor.nome,
        pauta: {
          id: pauta.id,
          titulo: pauta.titulo,
          secretaria: pauta.secretaria.nome,
        },
      })),
      usuario,
      eu?.avisosVistosEm ?? null,
    );
  }

  // Só avança, nunca volta: dois aparelhos abertos não "desleem" avisos.
  // E nunca passa de agora, para um relógio errado no navegador não esconder
  // avisos futuros.
  async marcarVistos(usuario: UsuarioAutenticado, ate: Date): Promise<void> {
    const limite = new Date(Math.min(ate.getTime(), Date.now()));
    await this.prisma.usuario.updateMany({
      where: {
        id: usuario.id,
        OR: [{ avisosVistosEm: null }, { avisosVistosEm: { lt: limite } }],
      },
      data: { avisosVistosEm: limite },
    });
  }
}
