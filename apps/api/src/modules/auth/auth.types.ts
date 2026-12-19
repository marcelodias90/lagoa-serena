import type { ExecutionContext } from '@nestjs/common';
import type { UsuarioLogado } from '@lagoa/shared';

// O usuário que os guards, @CurrentUser() e AuthenticationContext enxergam.
// Vem do banco a cada requisição (não do token): trocar o perfil ou a
// secretaria de alguém vale na requisição seguinte.
export type UsuarioAutenticado = UsuarioLogado;

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: UsuarioAutenticado;
  }
}

// O AuthenticationContext do pacote só é preenchido depois dos guards (por um
// interceptor). Para o RolesGuard enxergar o usuário, o provider também o
// anexa à requisição HTTP.
interface RequisicaoComUsuario {
  usuario?: UsuarioAutenticado;
}

export function anexarUsuario(
  context: ExecutionContext,
  usuario: UsuarioAutenticado,
): void {
  if (context.getType() !== 'http') return;
  context.switchToHttp().getRequest<RequisicaoComUsuario>().usuario = usuario;
}

export function usuarioDaRequisicao(
  context: ExecutionContext,
): UsuarioAutenticado | undefined {
  if (context.getType() !== 'http') return undefined;
  return context.switchToHttp().getRequest<RequisicaoComUsuario>().usuario;
}

export const COOKIE_SESSAO = 'lagoa_sessao';
export const DURACAO_SESSAO_MS = 8 * 60 * 60 * 1000; // um expediente

// Lê um cookie do cabeçalho `Cookie` sem depender de cookie-parser.
export function lerCookie(
  cabecalho: string | undefined,
  nome: string,
): string | undefined {
  if (!cabecalho) return undefined;
  for (const parte of cabecalho.split(';')) {
    const i = parte.indexOf('=');
    if (i === -1) continue;
    if (parte.slice(0, i).trim() === nome) {
      return decodeURIComponent(parte.slice(i + 1).trim());
    }
  }
  return undefined;
}
