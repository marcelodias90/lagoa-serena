import { Module } from '@nestjs/common';
import { PrismaModule } from './modules/prisma/prisma.module.js';
import { PrazosModule } from './modules/prazos/prazos.module.js';

@Module({
  imports: [PrismaModule, PrazosModule],
})
export class AppModule {}
