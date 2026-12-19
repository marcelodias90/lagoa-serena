import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

// Global: todo módulo de domínio precisa do banco; evita reimportar em cada um.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
