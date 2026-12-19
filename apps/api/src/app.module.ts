import { Module } from '@nestjs/common';
import { AuthModule } from './modules/auth/auth.module.js';
import { PrismaModule } from './modules/prisma/prisma.module.js';
import { PautasModule } from './modules/pautas/pautas.module.js';
import { PrazosModule } from './modules/prazos/prazos.module.js';

@Module({
  imports: [PrismaModule, AuthModule, PrazosModule, PautasModule],
})
export class AppModule {}
