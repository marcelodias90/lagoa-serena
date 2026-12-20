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
  // Atrás de um proxy (nginx no Docker), req.ip seria sempre o do proxy e o
  // limite de login por IP bloquearia todo mundo junto. Confia no
  // X-Forwarded-For só quando quem conecta é local ou de rede privada.
  app
    .getHttpAdapter()
    .getInstance()
    .set('trust proxy', 'loopback, linklocal, uniquelocal');
  return app;
}
