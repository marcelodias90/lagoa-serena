import { Module } from '@nestjs/common';
import { PrazosModule } from '../prazos/prazos.module.js';
import { PautaScopeService } from './pauta-scope.service.js';
import {
  JornalistasController,
  PautasController,
} from './pautas.controller.js';
import { PautasService } from './pautas.service.js';

@Module({
  imports: [PrazosModule],
  controllers: [PautasController, JornalistasController],
  providers: [PautasService, PautaScopeService],
  // O relatório vai reutilizar o filtro de visibilidade.
  exports: [PautaScopeService],
})
export class PautasModule {}
