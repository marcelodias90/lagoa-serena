import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  normalizarTelefone,
  type AcaoPauta,
  type CriarPautaInput,
  type StatusPauta,
} from '@lagoa/shared';
import type { UsuarioAutenticado } from '../auth/auth.types.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { dataDoBanco } from '../prazos/datas.js';
import { PrazosService } from '../prazos/prazos.service.js';
import type { ResultadoSla } from '../prazos/regras.js';
import { PautaScopeService } from './pauta-scope.service.js';
import { acoesDisponiveis, resolverTransicao } from './pauta-transicoes.js';

const PAUTA_NAO_ENCONTRADA = 'Pauta não encontrada.';

const SELECT_RESUMO = {
  id: true,
  tipo: true,
  titulo: true,
  status: true,
  dataEvento: true,
  horaEvento: true,
  foraAntecedencia: true,
  enviadaEm: true,
  secretaria: { select: { id: true, nome: true } },
  jornalista: { select: { id: true, nome: true } },
  eventos: {
    orderBy: { createdAt: 'asc' },
    select: { tipo: true, createdAt: true }, // para o SLA
  },
} satisfies Prisma.PautaSelect;

const SELECT_DETALHE = {
  ...SELECT_RESUMO,
  descricao: true,
  local: true,
  portaVozNome: true,
  portaVozTelefone: true,
  justificativaUrgencia: true,
  linkPublicado: true,
  motivoArquivamento: true,
  criadoPor: { select: { id: true, nome: true } },
  eventos: {
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      tipo: true,
      deStatus: true,
      paraStatus: true,
      observacao: true,
      createdAt: true,
      autor: { select: { id: true, nome: true, perfil: true } },
    },
  },
} satisfies Prisma.PautaSelect;

type LinhaResumo = Prisma.PautaGetPayload<{ select: typeof SELECT_RESUMO }>;
type LinhaDetalhe = Prisma.PautaGetPayload<{ select: typeof SELECT_DETALHE }>;

// Campos extras que cada ação grava, além do status.
export interface DadosAcao {
  observacao?: string; // pergunta, resposta ou motivo (vai para o histórico)
  jornalistaId?: string;
  linkPublicado?: string;
  motivoArquivamento?: string;
}

@Injectable()
export class PautasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: PautaScopeService,
    private readonly prazos: PrazosService,
  ) {}

  async criar(usuario: UsuarioAutenticado, dados: CriarPautaInput) {
    // criadoPorId, status e foraAntecedencia vêm sempre do servidor.
    const secretariaId = await this.secretariaDaNovaPauta(
      usuario,
      dados.secretariaId,
    );
    const emNomeDaSecretaria = usuario.perfil === 'EDITOR';
    const enviadaEm = new Date();
    const dataEvento = dados.tipo === 'EVENTO' ? dados.dataEvento : undefined;
    const foraAntecedencia = await this.prazos.foraDaAntecedencia(
      dados.tipo,
      enviadaEm,
      dataEvento,
    );
    const justificativa = dados.justificativaUrgencia?.trim() || null;
    if (foraAntecedencia && (!justificativa || justificativa.length < 10)) {
      throw new BadRequestException({
        message: [
          'justificativaUrgencia: O evento é em menos de 5 dias úteis. Explique a urgência (mínimo 10 caracteres).',
        ],
        foraAntecedencia: true,
      });
    }

    const pauta = await this.prisma.pauta.create({
      data: {
        secretariaId,
        criadoPorId: usuario.id,
        tipo: dados.tipo,
        titulo: dados.titulo,
        descricao: dados.descricao,
        dataEvento: dataEvento ? new Date(`${dataEvento}T00:00:00Z`) : null,
        horaEvento: dados.tipo === 'EVENTO' ? (dados.horaEvento ?? null) : null,
        local: dados.local,
        portaVozNome: dados.portaVozNome,
        // O schema já validou; aqui só guardamos no formato canônico (DDD + número).
        portaVozTelefone:
          normalizarTelefone(dados.portaVozTelefone) ?? dados.portaVozTelefone,
        foraAntecedencia,
        justificativaUrgencia: foraAntecedencia ? justificativa : null,
        enviadaEm,
        // Criada junto com a pauta, no mesmo comando: não existe pauta sem evento.
        eventos: {
          create: {
            tipo: 'CRIADA',
            paraStatus: 'ENVIADA',
            autorId: usuario.id,
            createdAt: enviadaEm,
            observacao: emNomeDaSecretaria
              ? 'Registrada pela Secom em nome da secretaria.'
              : null,
          },
        },
      },
      select: { id: true },
    });
    return this.detalhe(usuario, pauta.id);
  }

  async listar(usuario: UsuarioAutenticado, status?: StatusPauta) {
    const linhas = await this.prisma.pauta.findMany({
      where: { AND: [this.scope.filtro(usuario), status ? { status } : {}] },
      orderBy: { enviadaEm: 'desc' },
      select: SELECT_RESUMO,
    });
    return Promise.all(linhas.map((l) => this.paraResumo(l)));
  }

  async detalhe(usuario: UsuarioAutenticado, id: string) {
    const linha = await this.prisma.pauta.findFirst({
      where: { AND: [{ id }, this.scope.filtro(usuario)] },
      select: SELECT_DETALHE,
    });
    if (!linha) throw new NotFoundException(PAUTA_NAO_ENCONTRADA);
    return this.paraDetalhe(linha, usuario);
  }

  async executar(
    usuario: UsuarioAutenticado,
    id: string,
    acao: AcaoPauta,
    dados: DadosAcao = {},
  ) {
    await this.prisma.$transaction(async (tx) => {
      const pauta = await tx.pauta.findFirst({
        where: { AND: [{ id }, this.scope.filtro(usuario)] },
        select: { id: true, status: true, jornalistaId: true },
      });
      if (!pauta) throw new NotFoundException(PAUTA_NAO_ENCONTRADA);

      const t = resolverTransicao(acao, pauta.status, usuario.perfil);

      if (acao === 'ACEITAR' || acao === 'REATRIBUIR') {
        await this.validarJornalista(tx, dados.jornalistaId);
        if (
          acao === 'REATRIBUIR' &&
          dados.jornalistaId === pauta.jornalistaId
        ) {
          throw new BadRequestException('A pauta já está com este jornalista.');
        }
      }

      // Trava otimista: só atualiza se ninguém mudou a pauta desde a leitura.
      const { count } = await tx.pauta.updateMany({
        where: {
          id,
          status: pauta.status,
          jornalistaId: pauta.jornalistaId,
        },
        data: {
          status: t.para,
          ...(dados.jornalistaId && { jornalistaId: dados.jornalistaId }),
          ...(dados.linkPublicado && { linkPublicado: dados.linkPublicado }),
          ...(dados.motivoArquivamento && {
            motivoArquivamento: dados.motivoArquivamento,
          }),
        },
      });
      if (count === 0) {
        throw new ConflictException(
          'A pauta acabou de ser alterada por outra pessoa. Recarregue e tente de novo.',
        );
      }

      await tx.pautaEvento.create({
        data: {
          pautaId: id,
          tipo: t.evento,
          deStatus: pauta.status,
          paraStatus: t.para,
          autorId: usuario.id,
          observacao: dados.observacao ?? null,
        },
      });
    });
    return this.detalhe(usuario, id);
  }

  // SECRETARIA: sempre a própria (o secretariaId do corpo é ignorado).
  // EDITOR: registra em nome de uma secretaria, que precisa existir. É a ponte
  // para a transição de canais: o que chega por WhatsApp entra no fluxo.
  private async secretariaDaNovaPauta(
    usuario: UsuarioAutenticado,
    secretariaIdInformada: string | undefined,
  ): Promise<string> {
    if (usuario.perfil === 'SECRETARIA' && usuario.secretaria) {
      return usuario.secretaria.id;
    }
    if (usuario.perfil === 'EDITOR') {
      const secretaria =
        secretariaIdInformada &&
        (await this.prisma.secretaria.findUnique({
          where: { id: secretariaIdInformada },
          select: { id: true },
        }));
      if (!secretaria) {
        throw new BadRequestException({
          message: ['secretariaId: Escolha a secretaria da pauta.'],
        });
      }
      return secretaria.id;
    }
    throw new ForbiddenException('Seu perfil não pode enviar pautas.');
  }

  async listarSecretarias() {
    return this.prisma.secretaria.findMany({
      orderBy: { nome: 'asc' },
      select: { id: true, nome: true },
    });
  }

  async listarJornalistas() {
    return this.prisma.usuario.findMany({
      where: { perfil: 'JORNALISTA' },
      orderBy: { nome: 'asc' },
      select: { id: true, nome: true },
    });
  }

  private async validarJornalista(
    tx: Prisma.TransactionClient,
    jornalistaId: string | undefined,
  ) {
    const jornalista =
      jornalistaId &&
      (await tx.usuario.findFirst({
        where: { id: jornalistaId, perfil: 'JORNALISTA' },
        select: { id: true },
      }));
    if (!jornalista)
      throw new BadRequestException('Jornalista não encontrado.');
  }

  private async paraResumo({ eventos, ...p }: LinhaResumo) {
    return {
      ...p,
      dataEvento: p.dataEvento ? dataDoBanco(p.dataEvento) : null,
      sla: await this.sla(eventos),
    };
  }

  private async paraDetalhe(
    { eventos, ...p }: LinhaDetalhe,
    usuario: UsuarioAutenticado,
  ) {
    return {
      ...p,
      dataEvento: p.dataEvento ? dataDoBanco(p.dataEvento) : null,
      sla: await this.sla(eventos),
      historico: eventos,
      acoes: acoesDisponiveis(p.status, usuario.perfil),
    };
  }

  // Tempo da Secom, sempre recalculado a partir dos eventos (nunca guardado).
  private sla(
    eventos: { tipo: string; createdAt: Date }[],
  ): Promise<ResultadoSla> {
    return this.prazos.tempoSecom(eventos);
  }
}
