import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configurarApp } from './app.setup.js';

// Carrega apps/api/.env (DATABASE_URL, JWT_SECRET) sem dependência extra.
if (existsSync('.env')) process.loadEnvFile('.env');

async function bootstrap() {
  const app = configurarApp(await NestFactory.create(AppModule));
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
