import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './modules/prisma/prisma.module.js';
import { PrazosModule } from './modules/prazos/prazos.module.js';

@Module({
  imports: [PrismaModule, PrazosModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
