import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  relatorioMensalQuerySchema,
  type RelatorioMensalQuery,
} from '@lagoa/shared';
import type { UsuarioAutenticado } from '../auth/auth.types.js';
import { Roles } from '../auth/roles.decorator.js';
import { RelatoriosService } from './relatorios.service.js';

// Editores e o secretário de Comunicação (que usa o perfil EDITOR no MVP).
@Roles('EDITOR')
@Controller('relatorios')
export class RelatoriosController {
  constructor(private readonly relatorios: RelatoriosService) {}

  @Get('mensal')
  mensal(
    @CurrentUser() usuario: UsuarioAutenticado,
    @Query({ schema: relatorioMensalQuerySchema }) query: RelatorioMensalQuery,
  ) {
    return this.relatorios.mensal(usuario, query.mes);
  }
}
