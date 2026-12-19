import { Controller, Get, Query } from '@nestjs/common';
import { antecedenciaQuerySchema, type AntecedenciaQuery } from '@lagoa/shared';
import { PrazosService } from './prazos.service.js';

@Controller('prazos')
export class PrazosController {
  constructor(private readonly prazos: PrazosService) {}

  // GET /prazos/antecedencia?dataEvento=AAAA-MM-DD (qualquer usuário logado)
  @Get('antecedencia')
  antecedencia(
    @Query({ schema: antecedenciaQuerySchema }) query: AntecedenciaQuery,
  ) {
    return this.prazos.antecedencia(query.dataEvento);
  }
}
