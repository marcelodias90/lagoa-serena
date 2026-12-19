import { Module } from '@nestjs/common';
import { PrazosService } from './prazos.service.js';

@Module({
  providers: [PrazosService],
  exports: [PrazosService],
})
export class PrazosModule {}
