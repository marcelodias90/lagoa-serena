import { PrismaClient, Perfil } from '@prisma/client';
import { PasswordHasher } from '@nestjs/authentication';

const prisma = new PrismaClient();

const SECRETARIAS = [
  'Saúde',
  'Educação',
  'Obras',
  'Meio Ambiente',
  'Assistência Social',
  'Cultura',
  'Fazenda',
  'Planejamento',
  'Esporte e Lazer',
  'Mobilidade Urbana',
  'Segurança Pública',
  'Turismo',
];

// Feriados nacionais + aniversário da cidade (14/09).
// Carnaval e Corpus Christi são ponto facultativo, não entram (premissa para o DECISOES.md).
const FERIADOS: [string, string][] = [
  ['2026-01-01', 'Confraternização Universal'],
  ['2026-04-03', 'Sexta-feira Santa'],
  ['2026-04-21', 'Tiradentes'],
  ['2026-05-01', 'Dia do Trabalho'],
  ['2026-09-07', 'Independência'],
  ['2026-09-14', 'Aniversário de Lagoa Serena'],
  ['2026-10-12', 'Nossa Senhora Aparecida'],
  ['2026-11-02', 'Finados'],
  ['2026-11-15', 'Proclamação da República'],
  ['2026-11-20', 'Consciência Negra'],
  ['2026-12-25', 'Natal'],
  ['2027-01-01', 'Confraternização Universal'],
  ['2027-03-26', 'Sexta-feira Santa'],
  ['2027-04-21', 'Tiradentes'],
  ['2027-05-01', 'Dia do Trabalho'],
  ['2027-09-07', 'Independência'],
  ['2027-09-14', 'Aniversário de Lagoa Serena'],
  ['2027-10-12', 'Nossa Senhora Aparecida'],
  ['2027-11-02', 'Finados'],
  ['2027-11-15', 'Proclamação da República'],
  ['2027-11-20', 'Consciência Negra'],
  ['2027-12-25', 'Natal'],
];

async function main() {
  // Mesmo algoritmo (scrypt) que a API usa no login.
  const senhaHash = await new PasswordHasher().hash('senha123');

  const secretarias: Record<string, string> = {};
  for (const nome of SECRETARIAS) {
    const s = await prisma.secretaria.upsert({
      where: { nome },
      update: {},
      create: { nome },
    });
    secretarias[nome] = s.id;
  }

  const usuarios: {
    nome: string;
    email: string;
    perfil: Perfil;
    secretaria?: string;
  }[] = [
    { nome: 'Marina Editora', email: 'editora@secom.test', perfil: 'EDITOR' },
    { nome: 'Paulo Editor', email: 'editor@secom.test', perfil: 'EDITOR' },
    { nome: 'Ana Jornalista', email: 'ana@secom.test', perfil: 'JORNALISTA' },
    {
      nome: 'Bruno Jornalista',
      email: 'bruno@secom.test',
      perfil: 'JORNALISTA',
    },
    {
      nome: 'Carla Jornalista',
      email: 'carla@secom.test',
      perfil: 'JORNALISTA',
    },
    {
      nome: 'Assessora de Saúde',
      email: 'saude@lagoa.test',
      perfil: 'SECRETARIA',
      secretaria: 'Saúde',
    },
    {
      nome: 'Assessor de Obras',
      email: 'obras@lagoa.test',
      perfil: 'SECRETARIA',
      secretaria: 'Obras',
    },
    {
      nome: 'Assessor de Cultura',
      email: 'cultura@lagoa.test',
      perfil: 'SECRETARIA',
      secretaria: 'Cultura',
    },
  ];

  for (const u of usuarios) {
    await prisma.usuario.upsert({
      where: { email: u.email },
      update: { senhaHash }, // reexecutar o seed volta a senha para senha123
      create: {
        nome: u.nome,
        email: u.email,
        senhaHash,
        perfil: u.perfil,
        secretariaId: u.secretaria ? secretarias[u.secretaria] : null,
      },
    });
  }

  for (const [data, descricao] of FERIADOS) {
    await prisma.feriado.upsert({
      where: { data: new Date(data) },
      update: { descricao },
      create: { data: new Date(data), descricao },
    });
  }

  console.log('Seed concluído. Senha de todos os usuários: senha123');
}

main().finally(() => prisma.$disconnect());
