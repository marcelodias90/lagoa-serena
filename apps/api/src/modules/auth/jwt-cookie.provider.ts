import { Injectable, type ExecutionContext } from '@nestjs/common';
import {
  AuthenticationError,
  AuthenticationProvider,
  AuthenticationRegistry,
} from '@nestjs/authentication';
import { AuthService } from './auth.service.js';
import {
  COOKIE_SESSAO,
  anexarUsuario,
  lerCookie,
  type UsuarioAutenticado,
} from './auth.types.js';

const SESSAO_INVALIDA = 'Sessão expirada ou inválida. Faça login novamente.';

// Autentica a requisição pelo JWT guardado no cookie httpOnly.
// O guard global do @nestjs/authentication chama este provider em toda rota
// que não for @Public().
@Injectable()
export class JwtCookieProvider extends AuthenticationProvider<UsuarioAutenticado> {
  constructor(
    private readonly auth: AuthService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  async authenticate(context: ExecutionContext) {
    const token = lerCookie(this.header(context, 'cookie'), COOKIE_SESSAO);
    if (!token) return null; // sem credencial: o guard responde 401

    let usuarioId: string | undefined;
    try {
      usuarioId = await this.auth.lerToken(token);
    } catch {
      throw new AuthenticationError(SESSAO_INVALIDA);
    }
    // Usuário removido depois do login perde o acesso na hora.
    const usuario = usuarioId ? await this.auth.buscarPorId(usuarioId) : null;
    if (!usuario) throw new AuthenticationError(SESSAO_INVALIDA);
    anexarUsuario(context, usuario);
    return { user: usuario };
  }
}
