import { Module } from '@nestjs/common';
import { AvisosModule } from './modules/avisos/avisos.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { PrismaModule } from './modules/prisma/prisma.module.js';
import { PautasModule } from './modules/pautas/pautas.module.js';
import { PrazosModule } from './modules/prazos/prazos.module.js';
import { RelatoriosModule } from './modules/relatorios/relatorios.module.js';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    PrazosModule,
    PautasModule,
    RelatoriosModule,
    AvisosModule,
  ],
})
export class AppModule {}
