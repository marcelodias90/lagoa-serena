# Lagoa Serena: plataforma de pautas da Secom

> Documento de contexto e passagem de trabalho. Leia inteiro antes de escrever código.
> Este projeto é um **desafio técnico de vaga (nível pleno)**. O que for construído serve só para a avaliação, e será apresentado depois. As decisões e a clareza do raciocínio contam tanto quanto o código.

## 1. Como trabalhar com o desenvolvedor

- O dev é pleno (Java/Spring e Node/TS). Quer **entender** cada trecho, porque vai defender as decisões numa apresentação. Explique o "porquê" das escolhas importantes de forma curta.
- Prazo total: **4 dias** de trabalho. Escopo enxuto e bem acabado vale mais que muitas funcionalidades pela metade.
- Idioma: português do Brasil (conversa, `DECISOES.md`, README, mensagens de erro ao usuário). Nomes de código em português para o domínio (Pauta, Secretaria, Feriado), como já está no schema.
- Commits pequenos e frequentes, mensagens no padrão `tipo(escopo): descrição` (ex.: `feat(prazos): ...`).
- **Todo arquivo fica formatado com Prettier.** Config única na raiz (`.prettierrc`, `.prettierignore`). Um hook do Claude Code (`.claude/settings.json` → `.claude/hooks/prettier.sh`) formata cada arquivo editado; `pnpm format` / `pnpm format:check` na raiz cobrem o repo inteiro.
- Testes **só onde há risco**: dias úteis, SLA com pausa, visibilidade por secretaria, transições de status. O resto, testes mínimos.
- Não superengenhar: são cerca de 60 pautas por mês. O desafio é clareza de processo e regra de negócio correta, não escala.
- Registre toda premissa e decisão relevante no `DECISOES.md`.

## 2. O cliente e o problema

Lagoa Serena é uma cidade fictícia (~280 mil habitantes). A prefeitura tem 12 secretarias. Tudo que é divulgado passa pela **Secom** (Secretaria de Comunicação): 2 editores e 8 jornalistas, que escrevem matérias do site e releases à imprensa.

**Hoje:** as secretarias sugerem pautas (~60/mês) por 3 grupos de WhatsApp, e-mail, telefone e ofício. Os editores decidem o que vira matéria, passam a pauta a um jornalista, devolvem à secretaria com pergunta quando falta informação, ou arquivam. O controle é uma planilha que só os editores atualizam.

**Acordos existentes (hoje sem medição):**

- Pauta de **evento** deve chegar com pelo menos **5 dias úteis** de antecedência.
- A Secom responde toda sugestão em até **2 dias úteis**.
- Quando a pauta volta para a secretaria com pergunta, **o tempo parado lá não conta contra a Secom**.
- Dia útil = segunda a sexta, exceto feriados nacionais e o aniversário da cidade, **14 de setembro**.

**Dores ouvidas, e o que está por trás:**

| Fala                                                             | Causa real                                                                                         |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| "Perdi pauta boa, a mensagem subiu na conversa"                  | Não há fonte única. Cinco canais, nenhum com histórico confiável.                                  |
| "Metade chega sem o básico, até `[telefone]` do modelo"          | Template em texto livre não valida.                                                                |
| "Não sei quem cumpre o prazo"                                    | Os acordos existem só no papel.                                                                    |
| "Fico ligando para saber se vai sair" (Saúde)                    | A secretaria não enxerga o status nem o motivo de recusa. Também quer o link da matéria publicada. |
| "Ação nossa circulou entre secretarias antes do anúncio" (Obras) | Falta controle de acesso por secretaria. Risco institucional.                                      |
| "Só sei que a pauta é minha quando o editor chama"               | O jornalista não tem fila nem briefing reunido.                                                    |
| "Monto o relatório do prefeito na mão"                           | Sem dado estruturado. Se o fluxo for registrado, o relatório sai de graça.                         |

**Usuários:** assessor de secretaria (envia pelo celular e acompanha), editor (triagem, devolve, arquiva, atribui), jornalista (fila "minhas pautas" com tudo reunido, registra a publicação), secretário de Comunicação (visão geral e relatório mensal; no MVP usa o perfil EDITOR).

## 3. Decisão de solução

Aplicação web focada no fluxo (monolito modular). Cortamos integração com WhatsApp/e-mail, triagem por IA e plataforma completa para o roadmap.

**MVP (entra):**

1. Login com 3 perfis: SECRETARIA, EDITOR, JORNALISTA.
2. Envio de pauta pelo celular (formulário mobile-first) com validação forte.
3. Fluxo de status com histórico completo de eventos.
4. **Visibilidade por secretaria aplicada no backend** (regra mais importante).
5. Atribuição a jornalista e tela "minhas pautas" com tudo reunido.
6. Dias úteis, antecedência de 5 dias e SLA de 2 dias com pausa.
7. Link da matéria informado ao publicar, visível à secretaria.
8. Relatório mensal simples: pautas por secretaria e cumprimento dos dois prazos.
9. Registro de pauta "em nome da secretaria" pelo editor (para transição de canais), se sobrar tempo.

**Roadmap (fora do MVP, justificar na apresentação):** integração WhatsApp/e-mail, notificações automáticas, detecção de duplicidade, calendário editorial, embargo/sigilo (campo simples, se sobrar tempo), anexos, exportação PDF, triagem por IA, integração com o site para detectar publicação.

**Se o prazo apertar, cortar nesta ordem:** relatório vira só contagens; histórico em lista simples; atribuição sem notificação. **Nunca cortar:** visibilidade por secretaria, validação de campos, cálculo de prazo com pausa.

## 4. Premissas de negócio (registrar no DECISOES.md)

- **Tipos de pauta:** `EVENTO` (tem data; regra dos 5 dias úteis se aplica) e `INFORMATIVO` (aviso, campanha, mudança de horário; sem regra de antecedência).
- **Pauta fora dos 5 dias úteis não é bloqueada.** O servidor marca `foraAntecedencia = true` e exige `justificativaUrgencia`. Isso alimenta o relatório sem travar urgências reais.
- **`foraAntecedencia` é calculado pelo servidor** (depende do calendário de feriados). Nunca vem do formulário.
- **SLA da Secom (2 dias úteis):** o relógio corre enquanto a pauta está com a Secom (`ENVIADA`, `EM_ANALISE`). **Pausa** em `DEVOLVIDA` e **retoma** quando a secretaria responde. **Para** na decisão final (`ACEITA` ou `ARQUIVADA`). Cumprido se o total, descontadas as pausas, for ≤ 2 dias úteis. O tempo é **calculado a partir dos eventos**, nunca guardado em campo editável.
- **Convenção de contagem:** conta dias úteis _depois_ do dia inicial, _até e incluindo_ o final. Enviada segunda e decidida quarta = 2. Mesmo dia = 0. Se o início cai em dia não útil, o relógio começa no próximo dia útil. Antecedência: enviada segunda, evento na segunda seguinte = 5 (atende).
- **Datas** tratadas como `YYYY-MM-DD` no fuso `America/Sao_Paulo`.
- **Carnaval e Corpus Christi** são ponto facultativo e **não** entram como feriado no seed. A lista de feriados é uma tabela configurável.
- **Publicada:** como não há integração com o site, o jornalista informa o link ao marcar a pauta como publicada.
- **Secretário de Comunicação** reaproveita o perfil EDITOR com acesso ao relatório.

## 5. Stack e ambiente

| Camada      | Escolha                                                                                                                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Front       | React + Vite + TypeScript + Tailwind + TanStack Query (mobile-first)                                                                                                                                         |
| Back        | NestJS 12 + TypeScript em **ESM** (o Nest 12 é publicado só como ESM). Imports relativos terminam em `.js`; `import.meta.dirname` no lugar de `__dirname`                                                    |
| Validação   | Zod, em `@lagoa/shared`, usada no front e no back (considerar `nestjs-zod` ou pipe próprio)                                                                                                                  |
| Banco / ORM | PostgreSQL 16 (docker compose) + Prisma **6** (versão fixada de propósito)                                                                                                                                   |
| Auth        | `@nestjs/authentication` (pacote oficial): senha com `PasswordHasher` (scrypt), JWT em **cookie httpOnly** (`lagoa_sessao`, 8h). O token leva só o `sub`; perfil e secretaria vêm do banco a cada requisição |
| Testes      | Vitest (padrão do Nest em ESM; `vi.fn()` no lugar de `jest.fn()`). Testes **fora do `src`**: unitários em `test/unit/<módulo>/*.spec.ts`, e2e em `test/e2e/*.e2e-spec.ts`                                    |
| Monorepo    | pnpm workspaces                                                                                                                                                                                              |

**Ambiente do dev:** Windows com Ubuntu no **WSL2**; projeto em `~/projetos/lagoa-serena` (dentro do Linux, não em `/mnt/c`); VS Code no Windows com a extensão WSL. Node v26 e pnpm 12 instalados; Docker funcionando. Se algum pacote reclamar do Node 26, usar `nvm install 24 && nvm use 24`. O pnpm bloqueia scripts de build por padrão: usar `pnpm approve-builds` quando necessário (Prisma, esbuild).

**Banco local:** `postgresql://secom:secom@localhost:5433/lagoa_serena?schema=public` (variável `DATABASE_URL` em `apps/api/.env`). Suba com `docker compose up -d` na raiz. A porta é **5433** de propósito: o WSL do dev tem um PostgreSQL nativo ocupando a 5432.

## 6. Estrutura do repositório

```
/apps
  /api                  NestJS
    /src/modules        auth, pautas, prazos, relatorios (+ prisma)
    /src/common         filtros de erro, decorators, pipes
    /prisma             schema.prisma, migrations, seed.ts
    /test/unit/<módulo> testes unitários, uma pasta por módulo de src/modules (pnpm test)
    /test/e2e           testes HTTP + banco (pnpm test:e2e)
  /web                  React + Vite
    /src/pages          login, nova-pauta, minhas-pautas, fila, detalhe, relatorio
    /src/components
    /src/api            cliente HTTP + hooks do TanStack Query
/packages
  /shared               @lagoa/shared: enums, tipos, schemas Zod (build com tsup, saída CJS + ESM)
docker-compose.yml
CLAUDE.md               este arquivo
DECISOES.md             premissas, escopo, decisões e trade-offs
README.md               como rodar, rotas, testes
docs/                   arquitetura.md (diagramas Mermaid), roteiro-demo.md e fluxo-requisicao.md
```

Depois de alterar `packages/shared`, rodar `pnpm build` nele (ou `pnpm dev` em watch) para a API e o front enxergarem a mudança.

## 7. Modelo de dados (já em `apps/api/prisma/schema.prisma`, migration `init` aplicada)

- `Secretaria` (id, nome único)
- `Usuario` (id, nome, email único, senhaHash, `perfil` SECRETARIA|EDITOR|JORNALISTA, `secretariaId` opcional)
- `Feriado` (data única `@db.Date`, descricao)
- `Pauta` (id, secretariaId, criadoPorId, tipo, titulo, descricao, dataEvento?, horaEvento?, local, portaVozNome, portaVozTelefone, status, jornalistaId?, linkPublicado?, motivoArquivamento?, foraAntecedencia, justificativaUrgencia?, enviadaEm, timestamps). Índices em (secretariaId, status), status, jornalistaId, dataEvento.
- `PautaEvento` (id, pautaId, `tipo` CRIADA|ANALISE_INICIADA|DEVOLVIDA|RESPONDIDA|ACEITA|REATRIBUIDA|PUBLICADA|ARQUIVADA, deStatus?, paraStatus, autorId, observacao?, createdAt). **Fonte da verdade do SLA e do histórico.**
- Status: `ENVIADA`, `EM_ANALISE`, `DEVOLVIDA`, `ACEITA`, `PUBLICADA`, `ARQUIVADA`.
- `criadoPorId` é separado de `secretariaId` para permitir que o editor registre uma pauta em nome da secretaria.

**Seed (`pnpm prisma db seed`, já executado com sucesso):** 12 secretarias, usuários de teste, feriados 2026 e 2027 incluindo 14/09 (as datas de 2027 vieram de memória e merecem conferência). Senha de todos: `senha123`.

**Seed de demonstração (`pnpm seed:demo` em `apps/api`):** 15 pautas (ids `demo-01`…`demo-15`) em todos os status, com datas relativas ao último dia útil: prazo estourado na fila, devolvida (SLA pausado), devolvida e respondida, reatribuída, publicada com link, arquivada (no prazo e estourada), duas fora da antecedência, pautas do mês anterior para o relatório e quatro registradas pelo editor em nome de secretarias sem assessor (Educação, Meio Ambiente, Turismo, Esporte). Cada passo passa por `resolverTransicao`, então o seed não grava estado impossível. Só apaga/recria as `demo-*`.

| E-mail                                                       | Perfil                             |
| ------------------------------------------------------------ | ---------------------------------- |
| `editora@secom.test`, `editor@secom.test`                    | EDITOR                             |
| `ana@secom.test`, `bruno@secom.test`, `carla@secom.test`     | JORNALISTA                         |
| `saude@lagoa.test`, `obras@lagoa.test`, `cultura@lagoa.test` | SECRETARIA (Saúde, Obras, Cultura) |

## 8. Código já existente

### `packages/shared/src/index.ts`

Constantes e tipos (`PERFIS`, `TIPOS_PAUTA`, `STATUS_PAUTA`), `temPlaceholder` (rejeita `[x]`, `{x}`, `<x>`, `xxx`, "a definir", "preencher", `___`), `normalizarTelefone` (DDD + 8/9 dígitos, aceita +55, rejeita sequências repetidas), schemas Zod: `criarPautaSchema` (EVENTO exige `dataEvento`; data não pode estar no passado), `devolverPautaSchema`, `responderPautaSchema`, `arquivarPautaSchema`, `publicarPautaSchema`.

### `apps/api/src/modules/prazos/`

- `datas.ts`: funções **puras**: `somarDias`, `dataSaoPaulo`, `dataDoBanco`, `ehDiaUtil`, `proximoDiaUtil`, `adicionarDiasUteis`, `contarDiasUteis`, `diasUteisDecorridos`. Recebem `feriados: ReadonlySet<string>`. **`dataDoBanco`** converte colunas `@db.Date` (meia-noite UTC) para `YYYY-MM-DD`; nunca usar `dataSaoPaulo` nelas, ou a data cai no dia anterior.
- `regras.ts`: `estaForaDaAntecedencia(tipo, enviadaEm, dataEvento, feriados)` e `calcularTempoSecom(eventos, agora, feriados, prazo=2)` com pausa por devolução.
- `prazos.service.ts`: `PrazosService`, casca fina que carrega os feriados do banco (cache de 1h, `limparCache()`) e delega às funções puras: `feriados()`, `foraDaAntecedencia()`, `tempoSecom()`.
- Testes em `apps/api/test/unit/prazos/` (`prazos.spec.ts`, `prazos.service.spec.ts`): fim de semana, feriados (incl. 14/09), fuso de São Paulo (23h30 de sexta), antecedência 5 vs 4, pausa da secretaria, pauta em aberto, envio no sábado, eventos fora de ordem, conversão de `@db.Date` e cache.

### `apps/api/src/modules/prisma/`

- `PrismaModule` global com `PrismaService` (estende `PrismaClient`, conecta no `onModuleInit`).

### `apps/api/src/modules/auth/`

- Rotas: `POST /auth/login` (público, 200, grava o cookie), `POST /auth/logout` (público, 204, apaga o cookie), `GET /auth/me`.
- **Toda rota exige login por padrão**; abrir uma rota exige `@Public()` explícito. Perfil: `@Roles('EDITOR', ...)` na rota ou no controller. No handler: `@CurrentUser()`; em services: `AuthenticationContext` (do `@nestjs/authentication`). Tipo do usuário: `UsuarioLogado` (`@lagoa/shared`), com `{ id, nome, email, perfil, secretaria: { id, nome } | null }`.
- `auth.module.ts`: `AuthenticationModule.forRoot({ globalGuard: false })` + dois `APP_GUARD` **em ordem**: `AuthenticationGuard` (401) e depois `RolesGuard` (403). Com o guard global automático, o `RolesGuard` rodava antes e respondia 403 a quem nem estava logado (o e2e pegou isso).
- O `AuthenticationContext` do pacote só é preenchido **depois** dos guards (por um interceptor). Por isso o `JwtCookieProvider` também anexa o usuário à requisição (`anexarUsuario`), e o `RolesGuard` lê dali (`usuarioDaRequisicao`).
- `AuthService`: `verificarCredenciais` sempre roda `PasswordHasher.verify` (com hash fictício se o e-mail não existe), para o tempo não revelar e-mails cadastrados; `JwtSigner`/`JwtVerifier` do próprio pacote (sem `@nestjs/jwt`). `JWT_SECRET` com menos de 32 bytes impede a API de subir.
- `app.setup.ts` (`configurarApp`): `StandardSchemaValidationPipe` global (valida `@Body({ schema })` com Zod do shared), `enableCsrfProtection()` e shutdown hooks. Usado pelo `main.ts` **e** pelos e2e.
- **Limite de login** (`limite-login.ts`): conta só **falhas**. 5 por e-mail ou 20 por IP em 15 minutos dão 429 com `Retry-After`, e a senha nem é conferida (poupa o scrypt). Um login certo zera a contagem do e-mail. O contador fica em memória (com várias instâncias iria para o Redis). Não usamos o `@nestjs/throttler` porque ele conta todas as requisições, e bloquearia quem entra muitas vezes ao dia e os próprios testes e2e. `app.setup.ts` liga o `trust proxy` (loopback, linklocal, uniquelocal) para o IP real chegar atrás do nginx. Trade-off: dá para bloquear o e-mail de outra pessoa por 15 minutos errando a senha de propósito.
- `COOKIE_SECURE` sobrepõe o padrão (`secure` em produção); o Docker de demonstração usa `false` porque roda em HTTP.
- Trade-off do JWT sem estado: o logout apaga o cookie, mas um token copiado vale até expirar (8h). Aceitável no MVP; revogação imediata seria sessão no banco.
- Testes: `test/unit/auth/` (guard de perfil, credenciais, cookie) e `test/e2e/auth.e2e-spec.ts` (login real, 401 vs 403, CSRF, mensagens em português). Os e2e usam o banco local com o seed (`.env` carregado pelo `vitest.config.e2e.ts`).

### `apps/api/src/common/filtros/excecoes.filter.ts`

- Filtro global (registrado no `configurarApp`): toda resposta de erro sai como `{ statusCode, message, ...extras }`. Mensagens padrão em inglês ("Unauthorized", "Cannot GET /x", CSRF) viram português; as nossas passam intactas. Erro não tratado: loga a stack e responde 500 genérico em português.

### `apps/api/src/modules/pautas/`

- `pauta-scope.service.ts` (`PautaScopeService.filtro(usuario)`): **único** ponto de visibilidade. SECRETARIA → `{ secretariaId }`; JORNALISTA → `{ jornalistaId: id }`; EDITOR → `{}`; sem secretaria ou perfil desconhecido → nada. Toda consulta (lista, detalhe e a leitura dentro das ações) faz `AND` com ele; fora do filtro = **404**. Exportado pelo `PautasModule` para o relatório.
- `pauta-transicoes.ts`: mapa `TRANSICOES` (ação → status de origem, destino, perfis, tipo de evento) e `resolverTransicao()` (403 perfil, 409 status). A visibilidade completa o mapa: secretaria só responde a própria pauta e jornalista só publica a atribuída, porque as outras dão 404. `acoesDisponiveis()` vai no detalhe (`acoes`) para o front mostrar só os botões válidos.
- `pautas.service.ts`: `criar` (SECRETARIA cria para a própria secretaria, ignorando `secretariaId` do corpo; EDITOR cria **em nome** de uma secretaria, com `secretariaId` obrigatório e validado, e o evento `CRIADA` registra "Registrada pela Secom em nome da secretaria."; autor/status/`foraAntecedencia` sempre do servidor; justificativa ≥ 10 caracteres se fora do prazo; telefone normalizado; evento `CRIADA` no mesmo comando), `listar(status?)`, `detalhe` (com `historico`, `sla`, `acoes`), `executar(acao)` em `$transaction`: lê com escopo → valida transição → `updateMany` com **trava otimista** (`where status/jornalistaId` antigos; 0 linhas = 409) → grava `PautaEvento`.
- Rotas: `POST /pautas`, `GET /pautas?status=`, `GET /pautas/:id`, `POST /pautas/:id/{iniciar-analise|devolver|responder|aceitar|reatribuir|publicar|arquivar}`, `GET /jornalistas` e `GET /secretarias` (EDITOR, para os selects). Ações respondem 200 com o detalhe atualizado.
- Respostas: `dataEvento` como `YYYY-MM-DD`; `sla` = `{ diasUteis, encerrada, pausada, estourou }` recalculado dos eventos a cada leitura.
- Testes: `test/unit/pautas/` (varre as 126 combinações ação × status × perfil; escopo por perfil) e `test/e2e/pautas.e2e-spec.ts` (criação, visibilidade 404, fluxo completo até publicar, transições proibidas). O e2e apaga as pautas que cria. A visibilidade passou por **teste de mutação**: removendo o filtro da secretaria, 2 testes quebram.

### `apps/api/src/modules/prazos/` (rota e aviso de calendário)

- `anosSemFeriados` (em `regras.ts`) confere o ano atual e o próximo. O `PrazosService.avisosCalendario()` gera o texto, que vai para o log ao subir (`onApplicationBootstrap`) e para o campo `avisos` do relatório mensal, mostrado como alerta no front.

- `GET /prazos/antecedencia?dataEvento=` → `{ diasUteis, minimo, foraAntecedencia }`, com a mesma função da criação. Serve o aviso em tempo real do formulário sem duplicar a regra de dias úteis no front.

### `apps/api/src/modules/relatorios/`

- `GET /relatorios/mensal?mes=AAAA-MM` (EDITOR; sem `mes`, o mês corrente em São Paulo). Pautas **enviadas** no mês (intervalo em São Paulo, UTC-3), filtradas também pelo `PautaScopeService`.
- `relatorio.ts` (funções puras): uma linha por secretaria (todas as 12, mesmo zeradas) + total, com `total`, `porStatus`, `respostaSecom { cumpridas, estouradas, emAndamento, percentualCumprido }` e `antecedencia { eventos, noPrazo, foraDoPrazo, percentualNoPrazo }`.
- Regra do SLA no relatório: passou de 2 dias úteis = **estourada**, mesmo sem decisão (o tempo só cresce); decidida no prazo = cumprida; aberta e no prazo = em andamento, **fora da taxa**. Percentual `null` quando não há base.
- SLA recalculado dos eventos com a mesma `calcularTempoSecom`: o relatório nunca diverge do detalhe da pauta.
- Testes: `test/unit/relatorios/` e `test/e2e/relatorios.e2e-spec.ts` (403/401, mês inválido, mês vazio, contagem antes/depois, robusto a dados de demo no banco).

### `apps/api/src/modules/avisos/` (sino de avisos)

- Sem tabela de avisos: os avisos **são os eventos** do histórico. `avisos.ts` (funções puras): `AVISOS_POR_PERFIL` (perfil → tipo de evento → texto), `montarAvisos` (tira a própria ação; para o jornalista vale só a atribuição mais recente de cada pauta; conta não lidos) e `tiposDeAviso`. A mesma regra vai servir ao e-mail e ao WhatsApp.
- `GET /avisos` (logado): eventos dos últimos 30 dias, filtrados pelo `PautaScopeService` (Saúde nunca vê aviso de Obras; mutação testada), `{ naoLidos, itens }`. `POST /avisos/vistos` `{ ate }` (204): grava `Usuario.avisosVistosEm` (migration `avisos_vistos`); só avança e nunca passa de agora. O front manda a data do aviso mais recente mostrado, não "agora".
- `seed:demo` zera `avisosVistosEm` de todos, para a demo começar com o sino cheio.
- Testes: `test/unit/avisos/` e `test/e2e/avisos.e2e-spec.ts` (o e2e devolve o `avisosVistosEm` original no fim).

### `apps/web/` (front)

- **Proxy:** o front chama `/api/*` na própria origem e o Vite repassa para `localhost:3000` (`API_URL` muda o destino). Com isso o cookie é same-origin e a proteção contra CSRF passa sem CORS. Em produção: proxy reverso no mesmo domínio.
- `src/api/`: `cliente.ts` (fetch + `ApiError` + `separarErros`, que transforma "campo: mensagem" em erro do campo), `tipos.ts` (formato das respostas) e `hooks.ts` (TanStack Query, chaves em `chaves`).
- Um 401 em qualquer chamada zera `['eu']` e a `RotaProtegida` volta ao login (configurado no `main.ts`).
- `src/pages/`:
  - `Pautas`: uma lista só para os 3 perfis, com abas por perfil e filtro no navegador (cerca de 60 pautas por mês, sem paginação). A fila do editor ordena por urgência.
  - `NovaPauta`: `criarPautaSchema` do shared em tempo real; o erro aparece depois de sair do campo ou de tentar enviar. O aviso de antecedência vem de `/prazos/antecedencia`. O editor escolhe a secretaria.
  - `DetalhePauta`: destaques por status, `AcoesPauta`, briefing e histórico.
  - `Relatorio`: indicadores no topo, tabela no desktop e cartões no celular, com medidores que trazem o número escrito, mais um botão de imprimir.
- `AcoesPauta`: mostra só o que vem em `acoes` da API, com o formulário de cada ação validado pelo schema do shared. Quando só existe uma ação com formulário (a secretaria respondendo), ele já abre.
- **Testes e2e do front** (`apps/web/test/e2e/`, `pnpm test:e2e`): Playwright em tamanho de celular (Pixel 7), em série, contra a API e o banco reais. O `webServer` sobe a API e o Vite ou reaproveita os que já estão no ar. `apoio.ts` reúne login, criação de pauta pela tela e a checagem de rolagem lateral. Pautas de teste têm título `E2E · `, e o `globalSetup` chama `pnpm --dir ../api e2e:limpar` (`prisma/limpar-e2e.ts`) antes e depois. São 14 testes: fluxo completo com quatro sessões, visibilidade, formulário, sessão, layout no celular e sino de avisos com o botão do WhatsApp.
- Bug que o e2e pegou: `qc.clear()` no login e no logout removia a consulta `['eu']`, e os componentes inscritos não viam o `null`, então o "Sair" não voltava ao login. Agora `trocarUsuario` grava o usuário e remove só as outras consultas.
- `components/Avisos.tsx` (`SinoAvisos` no `Layout`): contador (também no título da aba), painel que ocupa a largura no celular e abre sob o sino no desktop; `useAvisos` consulta a cada 60s e ao voltar à aba. Abrir o painel marca como visto, mas os itens continuam destacados enquanto ele está aberto.
- `lib/whatsapp.ts` + botão "Avisar pelo WhatsApp" no `DetalhePauta` (só EDITOR): link `wa.me/?text=` com a mensagem pronta por status e o endereço da pauta; o WhatsApp pede o contato ou grupo.
- Textos dos inputs em 16px (evita o zoom do iPhone), botões com 44px de altura mínima, `inputMode` e `autoComplete` no telefone e no e-mail.

### Docker (`docker-compose.yml`, `apps/*/Dockerfile`, `apps/web/nginx.conf`)

- Perfil `app`: `api` (Node 24, imagem única com dependências de dev porque o Prisma CLI e o `tsx` rodam na subida, via `docker-entrypoint.sh`: `migrate deploy`, `db seed` e, se `SEED_DEMO=true`, `seed:demo`) e `web` (build do Vite servido pelo nginx, que repassa `/api/` para `api:3000`). Só a 8080 é publicada; a API fica sem porta exposta.
- Sem o perfil, `docker compose up -d` sobe só o banco (fluxo de desenvolvimento intacto). O banco tem healthcheck, e a API só sobe com ele saudável.
- `JWT_SECRET` vem do `.env` da raiz (modelo em `.env.example`, ignorado pelo git). O compose para com uma mensagem se faltar.

## 9. Estado atual

**Feito:** monorepo, docker compose (Postgres na porta 5433), schema + migration, seed (senhas com scrypt), pacote `shared` com validações, `PrismaModule`, `prazos`, `auth` (login por cookie, `@Roles`), filtro de exceções em português, **backend completo**: API de pautas (visibilidade, transições, SLA, registro pelo editor em nome da secretaria), relatório mensal, seed de demo e sino de avisos. 85 testes unitários e 35 e2e verdes. **Docker completo** (`docker compose --profile app up -d --build`, http://localhost:8080) e a suíte Playwright passando também contra ele (`E2E_URL`). Prettier com hook. **Front completo** (seção 8, `apps/web`), verificado com capturas de tela no celular e no desktop e com o fluxo inteiro clicado pela interface.

**Variáveis (`apps/api/.env`, modelo em `.env.example`):** `DATABASE_URL`, `JWT_SECRET` (≥ 32 bytes; `openssl rand -base64 32`). O `main.ts` carrega o `.env` com `process.loadEnvFile`.

## 10. Próximos passos (nesta ordem)

1. ~~`PrismaModule`/`PrismaService` e `PrazosService`~~ (feito).
2. ~~Auth~~ (feito), com filtro de exceções em português.
3. ~~Pautas~~ (feito; detalhes na seção 8). Plano original, mantido como referência:
   - **`PautaScopeService`**: único ponto que devolve o filtro do Prisma por usuário (SECRETARIA vê só a própria secretaria; EDITOR vê todas; JORNALISTA vê as atribuídas a ele). **Nenhuma consulta de pauta pode ignorá-lo**, e o relatório também respeita a regra. Pauta de outra secretaria responde **404** (não 403, para não vazar existência).
   - **Máquina de status em mapa único** (`pauta-transicoes.ts`): estado atual → ação → perfis permitidos → próximo estado. Cada transição grava `PautaEvento` na **mesma transação** do Prisma. Proposta inicial:
     - `ENVIADA → EM_ANALISE` (EDITOR, iniciar análise)
     - `EM_ANALISE → DEVOLVIDA` (EDITOR, com pergunta obrigatória)
     - `DEVOLVIDA → EM_ANALISE` (SECRETARIA dona da pauta, responde; evento `RESPONDIDA`)
     - `EM_ANALISE → ACEITA` (EDITOR, exige jornalista atribuído)
     - `ACEITA → ACEITA` com evento `REATRIBUIDA` (EDITOR troca o jornalista)
     - `ENVIADA|EM_ANALISE|DEVOLVIDA → ARQUIVADA` (EDITOR, motivo obrigatório)
     - `ACEITA → PUBLICADA` (JORNALISTA atribuído ou EDITOR, exige link)
   - Ao criar: calcular `foraAntecedencia` no servidor; se verdadeiro, exigir `justificativaUrgencia`; gravar evento `CRIADA`; normalizar telefone.
   - Endpoints: criar, listar (com filtros por status), detalhe (com histórico e SLA calculado), e uma rota por ação do workflow.
   - Testes: visibilidade (secretaria A não acessa pauta da B → 404), transições proibidas, SLA via API.
4. ~~**Front**~~ (feito; seção 8). Plano original: login; nova pauta (validação Zod em tempo real, uso confortável no celular); minhas pautas/acompanhamento com status e motivo de recusa; fila do editor com indicação de prazo próximo de estourar; detalhe com histórico; tela do jornalista com tudo reunido; campo de link ao publicar.
5. ~~**Relatório mensal**~~ (feito; seção 8).
6. ~~**Fechamento:** `DECISOES.md`, `README.md`, roteiro de demo e diagrama da arquitetura~~ (feitos; os dois últimos em `docs/`). Antes de apresentar: rodar o `seed:demo` e ensaiar com o `docs/roteiro-demo.md`.

## 11. Cuidados importantes

- **IA erra com discrição** em dias úteis, SLA e escopo. Reler e testar essas partes com atenção.
- Validação Zod roda no front **e** no back. Campos opcionais vazios devem ir como `undefined`, não `""`.
- Nunca confiar em `secretariaId`, `status`, `foraAntecedencia` ou `criadoPorId` vindos do corpo da requisição: derivar do usuário autenticado e do servidor.
- Erros devem ter mensagem clara em português para o usuário final (assessor de secretaria, no celular).
- Não implementar funcionalidades do roadmap antes de o núcleo estar completo e testado. Congelar o escopo ao fim do dia 3; o dia 4 é para polimento, documentação e ensaio da demo.

## 12. Perguntas que o avaliador provavelmente fará

Por que monolito e não microsserviços? Por que o SLA é calculado a partir de eventos? Como garantiu que uma secretaria não veja pauta de outra? O que acontece com pauta fora dos 5 dias úteis? O que ficou fora do MVP e por quê? Como isso evoluiria para WhatsApp/e-mail, notificações e escala?
