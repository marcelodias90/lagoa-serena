import {
  Body,
  Controller,
  Get,
  HttpCode,
  Ip,
  Post,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import type { Response } from 'express';
import { loginSchema, type LoginInput } from '@lagoa/shared';
import { AuthService } from './auth.service.js';
import { LimiteLoginService, LoginBloqueado } from './limite-login.js';
import {
  COOKIE_SESSAO,
  DURACAO_SESSAO_MS,
  type UsuarioAutenticado,
} from './auth.types.js';

const opcoesCookie = () => ({
  httpOnly: true, // o JavaScript do navegador não lê o token (protege contra XSS)
  sameSite: 'lax' as const, // não vai em POST vindo de outro site
  // Em produção o cookie só trafega por HTTPS. COOKIE_SECURE=false libera a
  // demo local em HTTP (ex.: abrir pelo celular com o IP da máquina).
  secure:
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === 'true'
      : process.env.NODE_ENV === 'production',
  path: '/',
});

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly limite: LimiteLoginService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body({ schema: loginSchema }) body: LoginInput,
    @Res({ passthrough: true }) res: Response,
    @Ip() ip: string,
  ): Promise<UsuarioAutenticado> {
    // Bloqueado: nem confere a senha (poupa o scrypt) e diz quanto esperar.
    const espera = this.limite.espera(body.email, ip);
    if (espera > 0) {
      res.setHeader('Retry-After', String(Math.ceil(espera / 1000)));
      throw new LoginBloqueado(espera);
    }

    const usuario = await this.auth.verificarCredenciais(
      body.email,
      body.senha,
    );
    // Mesma resposta para e-mail inexistente e senha errada.
    if (!usuario) {
      this.limite.registrarFalha(body.email, ip);
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }
    this.limite.registrarSucesso(body.email);

    res.cookie(COOKIE_SESSAO, this.auth.emitirToken(usuario.id), {
      ...opcoesCookie(),
      maxAge: DURACAO_SESSAO_MS,
    });
    return usuario;
  }

  // Público para conseguir limpar o cookie mesmo com a sessão já expirada.
  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response): void {
    res.clearCookie(COOKIE_SESSAO, opcoesCookie());
  }

  @Get('me')
  me(@CurrentUser() usuario: UsuarioAutenticado): UsuarioAutenticado {
    return usuario;
  }
}
