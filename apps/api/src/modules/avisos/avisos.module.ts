import { Module } from '@nestjs/common';
import { PautasModule } from '../pautas/pautas.module.js';
import { AvisosController } from './avisos.controller.js';
import { AvisosService } from './avisos.service.js';

@Module({
  imports: [PautasModule], // para o filtro de visibilidade
  controllers: [AvisosController],
  providers: [AvisosService],
})
export class AvisosModule {}
