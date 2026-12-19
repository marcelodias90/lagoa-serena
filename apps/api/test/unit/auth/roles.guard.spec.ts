import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Perfil } from '@lagoa/shared';
import { RolesGuard } from '../../../src/modules/auth/roles.guard.js';
import { Roles } from '../../../src/modules/auth/roles.decorator.js';

class Rotas {
  @Roles('EDITOR')
  soEditor() {}

  @Roles('EDITOR', 'JORNALISTA')
  editorOuJornalista() {}

  livre() {}
}

function contexto(handler: keyof Rotas, perfil: Perfil | null) {
  const requisicao = { usuario: perfil ? { id: 'u1', perfil } : undefined };
  return {
    getType: () => 'http',
    getHandler: () => Rotas.prototype[handler],
    getClass: () => Rotas,
    switchToHttp: () => ({ getRequest: () => requisicao }),
  } as unknown as ExecutionContext;
}

const guard = new RolesGuard(new Reflector());
const pode = (handler: keyof Rotas, perfil: Perfil | null) =>
  guard.canActivate(contexto(handler, perfil));

describe('RolesGuard', () => {
  it('rota sem @Roles libera qualquer usuário logado', () => {
    expect(pode('livre', 'SECRETARIA')).toBe(true);
  });

  it('libera o perfil listado', () => {
    expect(pode('soEditor', 'EDITOR')).toBe(true);
    expect(pode('editorOuJornalista', 'JORNALISTA')).toBe(true);
  });

  it('nega com 403 o perfil fora da lista', () => {
    expect(() => pode('soEditor', 'SECRETARIA')).toThrow(ForbiddenException);
    expect(() => pode('soEditor', 'JORNALISTA')).toThrow(ForbiddenException);
  });

  it('nega rota com @Roles quando não há usuário', () => {
    expect(() => pode('soEditor', null)).toThrow(ForbiddenException);
  });
});
