import { Injectable } from '@nestjs/common';
import { JwtSigner, JwtVerifier, PasswordHasher } from '@nestjs/authentication';
import { PrismaService } from '../prisma/prisma.service.js';
import { DURACAO_SESSAO_MS, type UsuarioAutenticado } from './auth.types.js';

const SELECT_USUARIO = {
  id: true,
  nome: true,
  email: true,
  perfil: true,
  secretaria: { select: { id: true, nome: true } },
} as const;

function lerSegredo(): string {
  const segredo = process.env.JWT_SECRET;
  // HS256 exige ao menos 32 bytes; falhar na subida é melhor que assinar com chave fraca.
  if (!segredo || Buffer.byteLength(segredo) < 32) {
    throw new Error(
      'JWT_SECRET ausente ou curto (mínimo 32 bytes). Gere com: openssl rand -base64 32',
    );
  }
  return segredo;
}

@Injectable()
export class AuthService {
  private readonly signer: JwtSigner;
  private readonly verifier: JwtVerifier;

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordHasher: PasswordHasher,
  ) {
    const key = lerSegredo();
    this.signer = new JwtSigner({ key, ttl: DURACAO_SESSAO_MS });
    this.verifier = new JwtVerifier({ key, algorithms: ['HS256'] });
  }

  // Devolve o usuário, ou null quando e-mail ou senha estão errados.
  // O hash é sempre verificado (com um hash fictício se o e-mail não existe),
  // para o tempo de resposta não revelar quais e-mails estão cadastrados.
  async verificarCredenciais(
    email: string,
    senha: string,
  ): Promise<UsuarioAutenticado | null> {
    const encontrado = await this.prisma.usuario.findUnique({
      where: { email },
      select: { ...SELECT_USUARIO, senhaHash: true },
    });
    const valida = await this.passwordHasher.verify(
      senha,
      encontrado?.senhaHash,
    );
    if (!valida || !encontrado) return null;

    const { senhaHash, ...usuario } = encontrado;
    if (this.passwordHasher.needsRehash(senhaHash)) {
      await this.prisma.usuario.update({
        where: { id: usuario.id },
        data: { senhaHash: await this.passwordHasher.hash(senha) },
      });
    }
    return usuario;
  }

  buscarPorId(id: string): Promise<UsuarioAutenticado | null> {
    return this.prisma.usuario.findUnique({
      where: { id },
      select: SELECT_USUARIO,
    });
  }

  emitirToken(usuarioId: string): string {
    return this.signer.sign({ sub: usuarioId });
  }

  // Devolve o id do usuário; lança JwtError se o token for inválido ou expirado.
  async lerToken(token: string): Promise<string | undefined> {
    const { sub } = await this.verifier.verify(token);
    return sub;
  }
}
