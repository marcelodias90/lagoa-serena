import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

// Um único PrismaClient para a aplicação inteira (pool de conexões compartilhado).
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  async onModuleInit() {
    await this.$connect(); // falha na subida se o banco estiver fora, em vez de na 1ª requisição
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
