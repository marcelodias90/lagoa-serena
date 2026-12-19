import { Module } from '@nestjs/common';
import { PrazosController } from './prazos.controller.js';
import { PrazosService } from './prazos.service.js';

@Module({
  controllers: [PrazosController],
  providers: [PrazosService],
  exports: [PrazosService],
})
export class PrazosModule {}
