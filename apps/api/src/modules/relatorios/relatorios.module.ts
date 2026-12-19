import { Module } from '@nestjs/common';
import { PautasModule } from '../pautas/pautas.module.js';
import { PrazosModule } from '../prazos/prazos.module.js';
import { RelatoriosController } from './relatorios.controller.js';
import { RelatoriosService } from './relatorios.service.js';

@Module({
  imports: [PautasModule, PrazosModule],
  controllers: [RelatoriosController],
  providers: [RelatoriosService],
})
export class RelatoriosModule {}
