import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Perfil } from '@lagoa/shared';
import { usuarioDaRequisicao } from './auth.types.js';
import { PERFIS_KEY } from './roles.decorator.js';

// Roda depois do guard de autenticação (ordem definida no AuthModule): quando
// chega aqui, o usuário já foi carregado, ou a rota é @Public().
// 401 = não logado (guard de autenticação); 403 = perfil sem acesso (este).
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const perfis = this.reflector.getAllAndOverride<Perfil[] | undefined>(
      PERFIS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!perfis?.length) return true;

    const usuario = usuarioDaRequisicao(context);
    if (!usuario || !perfis.includes(usuario.perfil)) {
      throw new ForbiddenException('Seu perfil não tem acesso a esta ação.');
    }
    return true;
  }
}
