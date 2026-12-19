import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  aceitarPautaSchema,
  arquivarPautaSchema,
  criarPautaSchema,
  devolverPautaSchema,
  listarPautasQuerySchema,
  publicarPautaSchema,
  reatribuirPautaSchema,
  responderPautaSchema,
  type AceitarPautaInput,
  type ArquivarPautaInput,
  type CriarPautaInput,
  type DevolverPautaInput,
  type ListarPautasQuery,
  type PublicarPautaInput,
  type ReatribuirPautaInput,
  type ResponderPautaInput,
} from '@lagoa/shared';
import type { UsuarioAutenticado } from '../auth/auth.types.js';
import { Roles } from '../auth/roles.decorator.js';
import { PautasService } from './pautas.service.js';

// Quem pode fazer cada ação é decidido no mapa de transições
// (pauta-transicoes.ts), não aqui: uma regra, um lugar.
@Controller('pautas')
export class PautasController {
  constructor(private readonly pautas: PautasService) {}

  // EDITOR cria em nome de uma secretaria (pautas que chegam por outros canais).
  @Roles('SECRETARIA', 'EDITOR')
  @Post()
  criar(
    @CurrentUser() usuario: UsuarioAutenticado,
    @Body({ schema: criarPautaSchema }) dados: CriarPautaInput,
  ) {
    return this.pautas.criar(usuario, dados);
  }

  @Get()
  listar(
    @CurrentUser() usuario: UsuarioAutenticado,
    @Query({ schema: listarPautasQuerySchema }) query: ListarPautasQuery,
  ) {
    return this.pautas.listar(usuario, query.status);
  }

  @Get(':id')
  detalhe(@CurrentUser() usuario: UsuarioAutenticado, @Param('id') id: string) {
    return this.pautas.detalhe(usuario, id);
  }

  @Post(':id/iniciar-analise')
  @HttpCode(200)
  iniciarAnalise(
    @CurrentUser() usuario: UsuarioAutenticado,
    @Param('id') id: string,
  ) {
    return this.pautas.executar(usuario, id, 'INICIAR_ANALISE');
  }

  @Post(':id/devolver')
  @HttpCode(200)
  devolver(
    @CurrentUser() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Body({ schema: devolverPautaSchema }) body: DevolverPautaInput,
  ) {
    return this.pautas.executar(usuario, id, 'DEVOLVER', {
      observacao: body.pergunta,
    });
  }

  @Post(':id/responder')
  @HttpCode(200)
  responder(
    @CurrentUser() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Body({ schema: responderPautaSchema }) body: ResponderPautaInput,
  ) {
    return this.pautas.executar(usuario, id, 'RESPONDER', {
      observacao: body.resposta,
    });
  }

  @Post(':id/aceitar')
  @HttpCode(200)
  aceitar(
    @CurrentUser() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Body({ schema: aceitarPautaSchema }) body: AceitarPautaInput,
  ) {
    return this.pautas.executar(usuario, id, 'ACEITAR', {
      jornalistaId: body.jornalistaId,
    });
  }

  @Post(':id/reatribuir')
  @HttpCode(200)
  reatribuir(
    @CurrentUser() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Body({ schema: reatribuirPautaSchema }) body: ReatribuirPautaInput,
  ) {
    return this.pautas.executar(usuario, id, 'REATRIBUIR', {
      jornalistaId: body.jornalistaId,
    });
  }

  @Post(':id/publicar')
  @HttpCode(200)
  publicar(
    @CurrentUser() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Body({ schema: publicarPautaSchema }) body: PublicarPautaInput,
  ) {
    return this.pautas.executar(usuario, id, 'PUBLICAR', {
      linkPublicado: body.linkPublicado,
    });
  }

  @Post(':id/arquivar')
  @HttpCode(200)
  arquivar(
    @CurrentUser() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Body({ schema: arquivarPautaSchema }) body: ArquivarPautaInput,
  ) {
    return this.pautas.executar(usuario, id, 'ARQUIVAR', {
      motivoArquivamento: body.motivo,
      observacao: body.motivo,
    });
  }
}

// Lista para o editor escolher a quem atribuir a pauta.
@Controller('jornalistas')
export class JornalistasController {
  constructor(private readonly pautas: PautasService) {}

  @Roles('EDITOR')
  @Get()
  listar() {
    return this.pautas.listarJornalistas();
  }
}

// Lista para o editor escolher em nome de qual secretaria registra a pauta.
@Controller('secretarias')
export class SecretariasController {
  constructor(private readonly pautas: PautasService) {}

  @Roles('EDITOR')
  @Get()
  listar() {
    return this.pautas.listarSecretarias();
  }
}
