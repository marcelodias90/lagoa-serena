import {
  StandardSchemaValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { ExcecoesFilter } from './common/filtros/excecoes.filter.js';

// Configuração comum ao main.ts e aos testes e2e, para testarmos a mesma app.
export function configurarApp(app: INestApplication): INestApplication {
  // Valida @Body({ schema }) com os schemas Zod do @lagoa/shared (400 se inválido).
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  // Respostas de erro em português, no formato { statusCode, message }.
  app.useGlobalFilters(new ExcecoesFilter());
  // Recusa POST/PATCH/DELETE vindos de outro site (o cookie de sessão iria junto).
  app.enableCsrfProtection();
  app.enableShutdownHooks();
  return app;
}
