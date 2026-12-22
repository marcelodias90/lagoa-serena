import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  marcarAvisosVistosSchema,
  type MarcarAvisosVistosInput,
} from '@lagoa/shared';
import type { UsuarioAutenticado } from '../auth/auth.types.js';
import { AvisosService } from './avisos.service.js';

// Os três perfis têm avisos; o que cada um recebe está em avisos.ts.
@Controller('avisos')
export class AvisosController {
  constructor(private readonly avisos: AvisosService) {}

  @Get()
  listar(@CurrentUser() usuario: UsuarioAutenticado) {
    return this.avisos.listar(usuario);
  }

  @Post('vistos')
  @HttpCode(204)
  async marcarVistos(
    @CurrentUser() usuario: UsuarioAutenticado,
    @Body({ schema: marcarAvisosVistosSchema }) body: MarcarAvisosVistosInput,
  ) {
    await this.avisos.marcarVistos(usuario, new Date(body.ate));
  }
}
