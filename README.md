# Lagoa Serena: plataforma de pautas da Secom

Sistema para a Secretaria de Comunicação (Secom) da prefeitura de Lagoa Serena receber, triar e acompanhar as sugestões de pauta das 12 secretarias. Ele substitui os grupos de WhatsApp, os e-mails e a planilha de hoje por **um fluxo único**, com:

- **Formulário validado:** nada de `[telefone]` esquecido do modelo.
- **Status e histórico** visíveis à secretaria que enviou.
- **Visibilidade por secretaria**, garantida no servidor.
- **Medição dos dois prazos acordados:** 5 dias úteis de antecedência para eventos e 2 dias úteis para a resposta da Secom, com pausa enquanto a pauta está com a secretaria.
- **Relatório mensal** para o prefeito.

> Desafio técnico. As premissas de negócio, o escopo e as decisões técnicas (com os trade-offs) estão no [`DECISOES.md`](DECISOES.md). O desenho da arquitetura está em [`docs/arquitetura.md`](docs/arquitetura.md) o roteiro da apresentação em [`docs/roteiro-demo.md`](docs/roteiro-demo.md) e o caminho de uma requisição, arquivo por arquivo, em [`docs/fluxo-requisicao.md`](docs/fluxo-requisicao.md).

## Situação atual

| Parte                | Situação                                                                      |
| -------------------- | ----------------------------------------------------------------------------- |
| Backend (API)        | **Completo**: login, pautas, fluxo de status, prazos, relatório, seed de demo |
| Pacote compartilhado | Completo (validações Zod usadas na API e no front)                            |
| Front (React)        | **Completo**: telas da secretaria, do editor, do jornalista e o relatório     |

## Stack

| Camada      | Escolha                                                                  |
| ----------- | ------------------------------------------------------------------------ |
| Back        | NestJS 12 + TypeScript (ESM), monolito modular                           |
| Banco / ORM | PostgreSQL 16 (Docker) + Prisma 6                                        |
| Validação   | Zod, no pacote `@lagoa/shared`, a mesma no front e no back               |
| Auth        | `@nestjs/authentication`: senha com scrypt e JWT em cookie httpOnly (8h) |
| Testes      | Vitest (unitários e e2e com Supertest contra o banco real)               |
| Front       | React + Vite + TypeScript + Tailwind + TanStack Query (mobile-first)     |
| Monorepo    | pnpm workspaces; Prettier e oxlint                                       |

## Pré-requisitos

- **Node.js 24 ou mais recente.** Foi desenvolvido no 26; se algum pacote reclamar, use `nvm install 24 && nvm use 24`.
- **pnpm 10 ou mais recente** (`corepack enable` ou `npm i -g pnpm`).
- **Docker** com Docker Compose.
- `openssl`, para gerar o segredo do JWT (ou qualquer gerador de 32+ bytes aleatórios).

## Jeito mais rápido: tudo no Docker

Só precisa do Docker. Banco, API e front sobem com um comando:

```bash
echo "JWT_SECRET=$(openssl rand -base64 32)" > .env   # só na primeira vez
docker compose --profile app up -d --build
```

Abra **http://localhost:8080** e entre com um dos [usuários de teste](#usuários-de-teste).

- **O que acontece na subida:** a API aplica as migrations, roda o seed base e o de demonstração (15 pautas em todos os status) e só então começa a atender.
- **Para começar sem as pautas de exemplo:** `SEED_DEMO=false docker compose --profile app up -d --build`.
- **Para desligar:** `docker compose --profile app down`. Os dados ficam no volume `pgdata`.

Como fica montado:

- Só o front publica porta (8080).
- O nginx serve o front e repassa `/api` para a API, que não fica exposta.
- O navegador fala com um endereço só, então o cookie de sessão e a proteção contra CSRF funcionam sem CORS. Em produção a ideia é a mesma, com HTTPS na frente.

Sem `--profile app`, o `docker compose up -d` continua subindo só o banco, para o desenvolvimento abaixo.

## Como rodar do zero (desenvolvimento)

Todos os comandos partem da raiz do repositório.

```bash
# 1. Banco (PostgreSQL na porta 5433)
docker compose up -d

# 2. Dependências
pnpm install
pnpm approve-builds   # se o pnpm pedir: aprove prisma, @prisma/* e esbuild

# 3. Pacote compartilhado (a API e o front importam o build dele)
pnpm --filter @lagoa/shared build

# 4. Variáveis de ambiente da API
cp apps/api/.env.example apps/api/.env
# edite apps/api/.env e preencha JWT_SECRET com a saída de:
openssl rand -base64 32

# 5. Banco: tabelas, cliente do Prisma e dados iniciais
cd apps/api
pnpm exec prisma migrate deploy
pnpm exec prisma generate
pnpm exec prisma db seed     # secretarias, usuários e feriados
pnpm seed:demo               # opcional: 15 pautas de exemplo em todos os status

# 6. Subir a API (http://localhost:3000)
pnpm start:dev
```

Para testar sem front:

```bash
curl -i -c /tmp/cookie.txt -H 'Content-Type: application/json' \
  -d '{"email":"editora@secom.test","senha":"senha123"}' \
  http://localhost:3000/auth/login

curl -b /tmp/cookie.txt http://localhost:3000/pautas
curl -b /tmp/cookie.txt "http://localhost:3000/relatorios/mensal?mes=2026-12"
```

### Front

Com a API rodando, em outro terminal:

```bash
pnpm --filter web dev   # http://localhost:5173
```

Abra `http://localhost:5173`. Em desenvolvimento, a tela de login traz atalhos para os usuários de demonstração.

O front chama `/api/*` na própria origem, e o Vite repassa para a API em `http://localhost:3000`. Para apontar outra API, use `API_URL=http://host:porta pnpm --filter web dev`. Com essa configuração, o cookie de sessão e a proteção contra CSRF funcionam sem abrir CORS. Em produção, o mesmo papel é de um proxy reverso servindo o front e a API no mesmo domínio.

**Telas:**

- **Secretaria (celular):**
  - lista das próprias pautas, com status, prazo e aviso quando a Secom fez uma pergunta;
  - formulário de nova pauta com validação em tempo real e aviso de antecedência;
  - detalhe com histórico, a resposta à pergunta, o motivo de arquivamento ou o link da matéria.
- **Editor:**
  - fila ordenada por urgência, com o prazo estourado no topo;
  - ações da pauta: analisar, devolver, aceitar e atribuir, trocar jornalista, arquivar;
  - registro de pauta em nome de uma secretaria;
  - relatório mensal, com versão para impressão.
- **Jornalista:** pautas atribuídas com o briefing completo, telefone do porta-voz que liga com um toque e campo para o link ao publicar.

## Variáveis de ambiente (`apps/api/.env`)

| Variável        | Para quê                                                                                                        | Exemplo                                                              |
| --------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `DATABASE_URL`  | Conexão com o Postgres                                                                                          | `postgresql://secom:secom@localhost:5433/lagoa_serena?schema=public` |
| `JWT_SECRET`    | Assina o token de sessão. **Mínimo de 32 bytes**, senão a API não sobe                                          | saída de `openssl rand -base64 32`                                   |
| `PORT`          | Opcional; o padrão é 3000                                                                                       | `3000`                                                               |
| `COOKIE_SECURE` | Opcional. Cookie só por HTTPS; o padrão é `true` em produção. O Docker de demonstração usa `false` (HTTP local) | `false`                                                              |

O `.env` não vai para o git; só o `.env.example` está no repositório.

## Usuários de teste

Todos com a senha `senha123`.

| E-mail                                                       | Perfil                              |
| ------------------------------------------------------------ | ----------------------------------- |
| `editora@secom.test`, `editor@secom.test`                    | EDITOR (também acessa o relatório)  |
| `ana@secom.test`, `bruno@secom.test`, `carla@secom.test`     | JORNALISTA                          |
| `saude@lagoa.test`, `obras@lagoa.test`, `cultura@lagoa.test` | SECRETARIA (Saúde, Obras e Cultura) |

## Comandos úteis

| Onde       | Comando                             | O que faz                                                      |
| ---------- | ----------------------------------- | -------------------------------------------------------------- |
| raiz       | `docker compose up -d` / `down`     | Sobe e para o banco                                            |
| raiz       | `pnpm format` / `pnpm format:check` | Formata e confere a formatação com Prettier                    |
| `apps/api` | `pnpm start:dev`                    | API com recarga automática                                     |
| `apps/api` | `pnpm build && pnpm start:prod`     | Build e execução de produção                                   |
| `apps/api` | `pnpm test`                         | Testes unitários (sem banco)                                   |
| `apps/api` | `pnpm test:e2e`                     | Testes HTTP com o banco local (precisa do seed base)           |
| `apps/api` | `pnpm lint`                         | oxlint com checagem de tipos                                   |
| `apps/api` | `pnpm exec prisma db seed`          | Recria usuários e feriados; volta todas as senhas a `senha123` |
| `apps/api` | `pnpm seed:demo`                    | Apaga e recria só as pautas de exemplo (`demo-*`)              |
| `apps/api` | `pnpm exec prisma studio`           | Interface web para olhar o banco                               |
| `apps/web` | `pnpm dev`                          | Front com recarga automática (porta 5173)                      |
| `apps/web` | `pnpm build` / `pnpm lint`          | Build de produção (`dist/`) e ESLint                           |
| `apps/web` | `pnpm test:e2e`                     | Testes e2e do front com Playwright                             |
| shared     | `pnpm --filter @lagoa/shared dev`   | Rebuild automático do pacote compartilhado                     |

> Depois de mudar `packages/shared`, rode o build dele, ou deixe o `dev` em execução. Sem isso, a API e o front não enxergam a mudança.

## API

Toda rota exige login, exceto `/auth/login` e `/auth/logout`. A sessão vai num cookie httpOnly (`lagoa_sessao`), e erros sempre voltam como `{ statusCode, message }` em português.

| Método e rota                                    | Quem                         | Descrição                                                                         |
| ------------------------------------------------ | ---------------------------- | --------------------------------------------------------------------------------- |
| `POST /auth/login`                               | todos                        | Entra e grava o cookie                                                            |
| `POST /auth/logout`                              | todos                        | Apaga o cookie                                                                    |
| `GET /auth/me`                                   | logado                       | Usuário atual (perfil e secretaria)                                               |
| `POST /pautas`                                   | SECRETARIA, EDITOR           | Cria pauta (o editor informa `secretariaId` para registrar em nome da secretaria) |
| `GET /pautas?status=`                            | logado                       | Lista, respeitando a visibilidade                                                 |
| `GET /pautas/:id`                                | logado                       | Detalhe com histórico, prazo de resposta (`sla`) e as ações permitidas (`acoes`)  |
| `POST /pautas/:id/iniciar-analise`               | EDITOR                       | Enviada → Em análise                                                              |
| `POST /pautas/:id/devolver`                      | EDITOR                       | Em análise → Devolvida (`pergunta`)                                               |
| `POST /pautas/:id/responder`                     | SECRETARIA dona              | Devolvida → Em análise (`resposta`)                                               |
| `POST /pautas/:id/aceitar`                       | EDITOR                       | Em análise → Aceita (`jornalistaId`)                                              |
| `POST /pautas/:id/reatribuir`                    | EDITOR                       | Troca o jornalista de uma pauta aceita                                            |
| `POST /pautas/:id/publicar`                      | JORNALISTA atribuído, EDITOR | Aceita → Publicada (`linkPublicado`)                                              |
| `POST /pautas/:id/arquivar`                      | EDITOR                       | Enviada, Em análise ou Devolvida → Arquivada (`motivo`)                           |
| `GET /jornalistas`                               | EDITOR                       | Lista de jornalistas para atribuir pautas                                         |
| `GET /secretarias`                               | EDITOR                       | Lista de secretarias para registrar pauta em nome delas                           |
| `GET /prazos/antecedencia?dataEvento=AAAA-MM-DD` | logado                       | Dias úteis até o evento (aviso do formulário)                                     |
| `GET /relatorios/mensal?mes=AAAA-MM`             | EDITOR                       | Pautas por secretaria e cumprimento dos dois prazos                               |
| `GET /avisos`                                    | logado                       | Avisos do sino (últimos 30 dias) e quantos não foram vistos                       |
| `POST /avisos/vistos`                            | logado                       | Marca como visto até a data enviada (`ate`)                                       |

## Regras que o backend garante

- **Visibilidade:**
  - A secretaria vê só as próprias pautas, o jornalista só as atribuídas a ele e o editor vê todas.
  - Um único serviço (`PautaScopeService`) aplica isso a toda consulta, inclusive no relatório.
  - Pauta fora do alcance do usuário responde **404**, não 403, para não revelar que ela existe.
- **Fluxo de status num mapa único:**
  - O mapa fica em `pauta-transicoes.ts`.
  - Perfil sem permissão recebe 403; status que não permite a ação recebe 409.
  - Cada ação grava o evento no histórico na mesma transação.
  - Uma trava contra edição simultânea faz o segundo de dois editores receber 409 em vez de sobrescrever o primeiro.
- **O servidor decide os campos sensíveis:** secretaria, autor, status e "fora da antecedência" nunca vêm do corpo da requisição.
- **Dias úteis:**
  - Segunda a sexta, exceto feriados nacionais e o aniversário da cidade (14/09), que ficam numa tabela configurável.
  - As datas seguem o fuso de São Paulo.
- **Antecedência de 5 dias úteis para eventos:**
  - Pauta que chega com menos tempo não é bloqueada.
  - Ela é marcada como fora do prazo e exige uma justificativa de urgência.
- **Limite de tentativas de login:**
  - Contam só as falhas: quem entra certo várias vezes ao dia nunca é bloqueado.
  - 5 falhas bloqueiam aquele e-mail por 15 minutos, de qualquer IP; 20 falhas bloqueiam aquele IP.
  - A resposta é 429, com quanto tempo esperar.
- **Calendário de feriados incompleto:** se o ano atual ou o próximo não têm feriado cadastrado, a API avisa no log ao subir e o relatório mostra um alerta. Sem isso, os feriados daquele ano contariam como dia útil sem ninguém perceber.
- **Prazo de resposta de 2 dias úteis:**
  - É sempre recalculado a partir do histórico de eventos, nunca guardado.
  - Pausa enquanto a pauta está devolvida e para na decisão final (aceita ou arquivada).

## Testes

```bash
cd apps/api
pnpm test       # 85 testes unitários
pnpm test:e2e   # 35 testes e2e (banco local, com o seed base)
```

Os testes cobrem as partes de risco:

- dias úteis, feriados e fuso;
- prazo de resposta com pausa;
- as 126 combinações de ação, status e perfil;
- visibilidade por secretaria, testada também por mutação: com o filtro removido, os testes quebram;
- o relatório e o fluxo completo pela API.

Os e2e apagam as pautas que criam e funcionam com ou sem as pautas de demo no banco.

### Front (Playwright, navegador de verdade)

```bash
cd apps/web
pnpm exec playwright install chromium   # só na primeira vez
pnpm test:e2e                           # 14 testes, no tamanho de um celular
```

Precisam do banco no ar com o seed base. O Playwright sobe a API e o front sozinho, ou reaproveita os que já estiverem rodando.

Para rodar a mesma suíte contra o Docker: `E2E_URL=http://localhost:8080 pnpm test:e2e`.

O que os testes cobrem:

- **Fluxo completo com quatro pessoas:** envio, análise, devolução, resposta, aceite e publicação.
- **Visibilidade:** outra secretaria vê "não encontrada" e o jornalista não atribuído não vê a pauta.
- **Formulário:** validação ao sair do campo, aviso de antecedência vindo da API, telefone inválido e registro pelo editor.
- **Sessão:** login e logout, e a secretaria não abre o relatório.
- **Layout:** nada passa da largura do celular.

As pautas de teste têm título `E2E · ...`. O script `pnpm e2e:limpar` da API, chamado antes e depois da suíte, apaga essas pautas.

Se falhar, `pnpm exec playwright show-report` mostra a captura de tela e o trace.

## Estrutura

```
apps/
  api/                      NestJS
    src/modules/            auth, pautas, prazos, relatorios, prisma
    src/common/             filtro global de erros (mensagens em português)
    prisma/                 schema, migrations, seed.ts, seed-demo.ts
    test/unit/<módulo>/     testes unitários
    test/e2e/               testes HTTP + banco
  web/                      React + Vite + Tailwind + TanStack Query
    src/api/                cliente HTTP, tipos e hooks (uma chave de cache por recurso)
    src/pages/              Login, Pautas, NovaPauta, DetalhePauta, Relatorio
    src/components/         Layout, ações da pauta, selos e primitivos de UI
    src/lib/                formatação de datas, telefone e situação do prazo
    test/e2e/               testes Playwright (fluxo, formulário, sessão, layout)
packages/
  shared/                   @lagoa/shared: enums, tipos e schemas Zod
docker-compose.yml          PostgreSQL 16 na porta 5433
DECISOES.md                 premissas, escopo, decisões e trade-offs
docs/
  arquitetura.md            diagramas (Mermaid): visão geral, módulos, status, dados
  roteiro-demo.md           roteiro da demonstração, cena a cena
  fluxo-requisicao.md       uma requisição do clique à tela, arquivo por arquivo
CLAUDE.md                   contexto para o assistente de código
```

## Problemas comuns

- **A porta 5432 está ocupada:** o banco usa a **5433** de propósito, então um Postgres nativo na 5432 não atrapalha.
- **`Cannot find module '@lagoa/shared'` ou tipos desatualizados:** rode `pnpm --filter @lagoa/shared build`.
- **`@prisma/client did not initialize yet`:** rode `pnpm exec prisma generate` em `apps/api`.
- **A API não sobe e reclama do `JWT_SECRET`:** o segredo precisa ter pelo menos 32 bytes.
- **O pnpm bloqueou scripts de build:** rode `pnpm approve-builds` e aprove Prisma e esbuild.
- **A porta 8080 está ocupada (Docker):** troque `'8080:80'` no `docker-compose.yml`.
- **"Muitas tentativas de login sem sucesso":** é o limite de tentativas. Espere o tempo indicado, ou reinicie a API, porque o contador fica em memória.
- **Na demo, a requisição volta 403 "bloqueada por segurança":** é a proteção contra CSRF. Ela recusa POST vindo de outra origem do navegador. Pelo `curl` funciona.

## Próximos passos

O MVP está fechado. Fora dele, ficam para depois:

- integração oficial com WhatsApp e e-mail (hoje há o sino de avisos e o botão "Avisar pelo WhatsApp");
- notificações fora do sistema;
- detecção de pauta duplicada;
- anexos;
- exportação em PDF;
- triagem por IA.
