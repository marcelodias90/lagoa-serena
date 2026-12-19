import { PasswordHasher } from '@nestjs/authentication';
import type { PrismaService } from '../../../src/modules/prisma/prisma.service.js';
import { AuthService } from '../../../src/modules/auth/auth.service.js';
import { lerCookie } from '../../../src/modules/auth/auth.types.js';

const SEGREDO = 'segredo-de-teste-com-mais-de-32-bytes!!';

async function criar(usuario: Record<string, unknown> | null) {
  const hasher = new PasswordHasher({ logN: 10 }); // barato para teste
  const senhaHash = await hasher.hash('senha123');
  const findUnique = vi
    .fn()
    .mockResolvedValue(usuario && { ...usuario, senhaHash });
  const prisma = {
    usuario: { findUnique, update: vi.fn() },
  } as unknown as PrismaService;
  const verify = vi.spyOn(hasher, 'verify');
  return { service: new AuthService(prisma, hasher), verify };
}

const ANA = {
  id: 'u1',
  nome: 'Ana',
  email: 'ana@secom.test',
  perfil: 'JORNALISTA',
  secretaria: null,
};

describe('AuthService', () => {
  beforeAll(() => {
    process.env.JWT_SECRET = SEGREDO;
  });

  it('senha certa devolve o usuário, sem o hash', async () => {
    const { service } = await criar(ANA);
    const u = await service.verificarCredenciais('ana@secom.test', 'senha123');
    expect(u).toEqual(ANA);
    expect(u).not.toHaveProperty('senhaHash');
  });

  it('senha errada devolve null', async () => {
    const { service } = await criar(ANA);
    expect(
      await service.verificarCredenciais('ana@secom.test', 'errada'),
    ).toBeNull();
  });

  it('e-mail inexistente também passa pela verificação de hash (sem atalho)', async () => {
    const { service, verify } = await criar(null);
    expect(
      await service.verificarCredenciais('ninguem@x.test', 'senha123'),
    ).toBeNull();
    // Verificar com hash fictício iguala o tempo ao de uma senha errada.
    expect(verify).toHaveBeenCalledWith('senha123', undefined);
  });

  it('token emitido é lido de volta; adulterado é rejeitado', async () => {
    const { service } = await criar(ANA);
    const token = service.emitirToken('u1');
    expect(await service.lerToken(token)).toBe('u1');
    await expect(service.lerToken(token + 'x')).rejects.toThrow();
  });

  it('recusa subir com JWT_SECRET curto', async () => {
    process.env.JWT_SECRET = 'curto';
    await expect(criar(ANA)).rejects.toThrow(/JWT_SECRET/);
    process.env.JWT_SECRET = SEGREDO;
  });
});

describe('lerCookie', () => {
  it('encontra o cookie entre vários', () => {
    expect(lerCookie('a=1; lagoa_sessao=abc; b=2', 'lagoa_sessao')).toBe('abc');
  });

  it('devolve undefined sem cabeçalho ou sem o cookie', () => {
    expect(lerCookie(undefined, 'lagoa_sessao')).toBeUndefined();
    expect(lerCookie('a=1', 'lagoa_sessao')).toBeUndefined();
  });

  it('não confunde nomes com prefixo parecido', () => {
    expect(lerCookie('xlagoa_sessao=1', 'lagoa_sessao')).toBeUndefined();
  });
});
