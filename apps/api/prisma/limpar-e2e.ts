// Apaga as pautas criadas pelos testes e2e do front (título "E2E · ...").
// Chamado pelo globalTeardown do Playwright (apps/web). Os eventos caem junto
// (onDelete: Cascade).
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const { count } = await prisma.pauta.deleteMany({
  where: { titulo: { startsWith: 'E2E · ' } },
});
console.log(`Limpeza e2e: ${count} pautas de teste removidas.`);
await prisma.$disconnect();
