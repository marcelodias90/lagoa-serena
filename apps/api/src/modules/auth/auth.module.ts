import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  AuthenticationGuard,
  AuthenticationModule,
} from '@nestjs/authentication';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtCookieProvider } from './jwt-cookie.provider.js';
import { LimiteLoginService } from './limite-login.js';
import { RolesGuard } from './roles.guard.js';

@Module({
  imports: [
    // Sem sessões nem refresh tokens no servidor: o JWT no cookie basta.
    // globalGuard: false porque registramos os guards abaixo, em ordem explícita.
    AuthenticationModule.forRoot({ globalGuard: false }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtCookieProvider,
    LimiteLoginService,
    // Guards globais rodam na ordem em que são registrados:
    // 1) autenticação: toda rota exige login, salvo as @Public() (401);
    // 2) perfil: confere @Roles com o usuário já carregado (403).
    { provide: APP_GUARD, useClass: AuthenticationGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AuthModule {}
