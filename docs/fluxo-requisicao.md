# O caminho de uma requisição, arquivo por arquivo

Este documento segue **uma requisição real** do clique na tela até a tela atualizar, nomeando cada arquivo por onde ela passa e o que cada um decide. Para a visão geral, veja [`arquitetura.md`](arquitetura.md).

**O exemplo:** a editora abre a pauta `demo-03` ("Festival de Inverno da Lagoa", da Cultura, em análise) e usa **"Devolver com pergunta"**. É a requisição

```http
POST /pautas/demo-03/devolver
Cookie: lagoa_sessao=<jwt>
Content-Type: application/json

{ "pergunta": "Qual o horário dos shows no sábado?" }
```

Foi escolhida porque passa por **todas** as camadas: login, perfil, validação, visibilidade, fluxo de status, trava contra edição simultânea, histórico e cálculo do prazo.

## Mapa rápido

| #   | Onde            | Arquivo                                                                                                                                                                                 | O que decide                                      | Se falhar             |
| --- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | --------------------- |
| 1   | Front           | [`DetalhePauta.tsx`](../apps/web/src/pages/DetalhePauta.tsx)                                                                                                                            | mostra a pauta e o bloco de ações                 |                       |
| 2   | Front           | [`AcoesPauta.tsx`](../apps/web/src/components/AcoesPauta.tsx)                                                                                                                           | valida a pergunta antes de enviar                 | erro embaixo do campo |
| 3   | Compartilhado   | [`packages/shared/src/index.ts`](../packages/shared/src/index.ts)                                                                                                                       | `devolverPautaSchema` (o mesmo no front e na API) |                       |
| 4   | Front           | [`hooks.ts`](../apps/web/src/api/hooks.ts)                                                                                                                                              | `useAcaoPauta`: qual rota chamar                  |                       |
| 5   | Front           | [`cliente.ts`](../apps/web/src/api/cliente.ts)                                                                                                                                          | `fetch` para `/api/...`, transforma erro          | "Sem conexão"         |
| 6   | Rede            | [`vite.config.ts`](../apps/web/vite.config.ts) ou [`nginx.conf`](../apps/web/nginx.conf)                                                                                                | tira o `/api` e repassa para a API                |                       |
| 7   | API, na subida  | [`main.ts`](../apps/api/src/main.ts), [`app.setup.ts`](../apps/api/src/app.setup.ts)                                                                                                    | liga CSRF, validação e filtro de erros            |                       |
| 8   | API             | proteção contra CSRF do Nest (ligada no `app.setup.ts`)                                                                                                                                 | o POST veio do próprio site?                      | **403**               |
| 9   | API             | [`auth.module.ts`](../apps/api/src/modules/auth/auth.module.ts)                                                                                                                         | ordem dos guards                                  |                       |
| 10  | API             | [`jwt-cookie.provider.ts`](../apps/api/src/modules/auth/jwt-cookie.provider.ts)                                                                                                         | quem é o usuário (cookie, JWT, banco)             | **401**               |
| 11  | API             | [`roles.guard.ts`](../apps/api/src/modules/auth/roles.guard.ts)                                                                                                                         | `@Roles` da rota                                  | **403**               |
| 12  | API             | `StandardSchemaValidationPipe` + `devolverPautaSchema`                                                                                                                                  | o corpo é válido?                                 | **400**               |
| 13  | API             | [`pautas.controller.ts`](../apps/api/src/modules/pautas/pautas.controller.ts)                                                                                                           | traduz a rota em ação `DEVOLVER`                  |                       |
| 14  | API             | [`pautas.service.ts`](../apps/api/src/modules/pautas/pautas.service.ts)                                                                                                                 | orquestra tudo numa transação                     |                       |
| 15  | API             | [`pauta-scope.service.ts`](../apps/api/src/modules/pautas/pauta-scope.service.ts)                                                                                                       | esse usuário enxerga essa pauta?                  | **404**               |
| 16  | API             | [`pauta-transicoes.ts`](../apps/api/src/modules/pautas/pauta-transicoes.ts)                                                                                                             | esse perfil pode? o status permite?               | **403** / **409**     |
| 17  | Banco           | [`prisma.service.ts`](../apps/api/src/modules/prisma/prisma.service.ts) → PostgreSQL                                                                                                    | `UPDATE` com trava otimista + `INSERT` do evento  | **409**               |
| 18  | API             | [`prazos.service.ts`](../apps/api/src/modules/prazos/prazos.service.ts), [`regras.ts`](../apps/api/src/modules/prazos/regras.ts), [`datas.ts`](../apps/api/src/modules/prazos/datas.ts) | recalcula o prazo da Secom a partir dos eventos   |                       |
| 19  | API, em erro    | [`excecoes.filter.ts`](../apps/api/src/common/filtros/excecoes.filter.ts)                                                                                                               | formato `{ statusCode, message }` em português    |                       |
| 20  | Front, na volta | `hooks.ts` → `DetalhePauta.tsx`                                                                                                                                                         | atualiza o cache e redesenha a tela               |                       |

## A sequência em um desenho

Cada participante é um arquivo (ou uma peça do framework). As notas amarelas mostram onde a requisição pode parar.

```mermaid
sequenceDiagram
    autonumber
    participant UI as AcoesPauta.tsx
    participant H as hooks.ts + cliente.ts
    participant PX as vite / nginx
    participant CS as CSRF (Nest)
    participant AU as jwt-cookie.provider.ts
    participant RG as roles.guard.ts
    participant VP as pipe Zod (shared)
    participant CT as pautas.controller.ts
    participant SV as pautas.service.ts
    participant SC as pauta-scope + transicoes
    participant DB as PostgreSQL
    participant PZ as prazos (service, regras, datas)

    UI->>UI: devolverPautaSchema.safeParse
    UI->>H: executar.mutate DEVOLVER
    H->>PX: fetch POST /api/pautas/demo-03/devolver
    PX->>CS: POST /pautas/demo-03/devolver
    Note over CS: outra origem: 403
    CS->>AU: AuthenticationGuard
    AU->>DB: usuário pelo id do token
    Note over AU: sem cookie ou token inválido: 401
    AU->>RG: usuário anexado à requisição
    Note over RG: rota sem @Roles: passa
    RG->>VP: corpo
    Note over VP: pergunta curta: 400
    VP->>CT: { pergunta } validado
    CT->>SV: executar(usuario, id, DEVOLVER, observacao)
    SV->>DB: BEGIN
    SV->>SC: filtro(usuario)
    SV->>DB: findFirst id AND filtro
    Note over SV: não achou: 404
    SV->>SC: resolverTransicao
    Note over SC: perfil: 403, status: 409
    SV->>DB: updateMany WHERE status antigo
    Note over SV: 0 linhas: 409
    SV->>DB: INSERT PautaEvento, COMMIT
    SV->>DB: detalhe: findFirst com filtro + eventos
    SV->>PZ: tempoSecom(eventos)
    PZ-->>SV: diasUteis, pausada...
    SV-->>CT: detalhe + historico + sla + acoes
    CT-->>H: 200 JSON
    H->>H: setQueryData + invalidateQueries
    H-->>UI: tela redesenhada
```

---

## Passo a passo

### Parte 1: no navegador

**1. A tela de detalhe** · [`apps/web/src/pages/DetalhePauta.tsx`](../apps/web/src/pages/DetalhePauta.tsx)

A página carregou a pauta com `usePauta(id)` (um `GET /pautas/demo-03`). Essa resposta já traz o campo `acoes: ["DEVOLVER", "ACEITAR", "ARQUIVAR"]`, calculado pela API. A página só passa a pauta para `<AcoesPauta>` (linha 70).

> **Por quê:** o front não decide quais botões existem. Ele mostra o que a API mandou, e a API usa o mesmo mapa que valida a ação. Front e back nunca discordam.

**2. O formulário da ação** · [`apps/web/src/components/AcoesPauta.tsx`](../apps/web/src/components/AcoesPauta.tsx)

- O mapa `ACOES` diz que `DEVOLVER` tem rótulo "Devolver com pergunta", um campo `pergunta` e o schema `devolverPautaSchema`.
- `FormularioAcao` (linha 159) roda `schema.safeParse({ pergunta })` **a cada tecla**. Ao enviar, se não passou, mostra o erro e **não faz a requisição**.
- Se passou, chama `executar.mutate({ acao: 'DEVOLVER', corpo })`.

**3. A regra da pergunta** · [`packages/shared/src/index.ts`](../packages/shared/src/index.ts)

```ts
export const devolverPautaSchema = z.object({
  pergunta: textoLimpo('Pergunta', 10, 1000), // trim, 10..1000, sem "[texto de modelo]"
});
```

O mesmo objeto é importado pelo front (passo 2) e pela API (passo 12). Mudou a regra aqui, muda nos dois lados.

**4. Qual rota chamar** · [`apps/web/src/api/hooks.ts`](../apps/web/src/api/hooks.ts)

`useAcaoPauta(id)` (linha 125) é uma mutation do TanStack Query. O mapa `ROTA_ACAO` traduz `DEVOLVER` em `devolver`, e a função monta `/pautas/demo-03/devolver`.

**5. O `fetch`** · [`apps/web/src/api/cliente.ts`](../apps/web/src/api/cliente.ts)

A função `api()` (linha 22) faz o `fetch('/api/pautas/demo-03/devolver', { method: 'POST', credentials: 'same-origin', ... })`.

- **O cookie vai sozinho:** é httpOnly, o JavaScript nem consegue lê-lo, e o navegador anexa porque o endereço é da mesma origem.
- **Na volta:** se a resposta não for 2xx, vira um `ApiError` com o status e as mensagens. Sem rede, vira "Sem conexão com o servidor".

### Parte 2: no caminho

**6. O proxy** · [`apps/web/vite.config.ts`](../apps/web/vite.config.ts) (desenvolvimento) ou [`apps/web/nginx.conf`](../apps/web/nginx.conf) (Docker)

Os dois fazem a mesma coisa: recebem `/api/pautas/...`, **tiram o `/api`** e repassam para a API (`localhost:3000` ou `api:3000`). O nginx ainda acrescenta o `X-Forwarded-For`, para a API saber o IP real (usado no limite de login).

> **Por quê:** front e API no mesmo endereço. O cookie é da própria origem, e a proteção contra CSRF funciona sem abrir CORS.

### Parte 3: na API, antes do nosso código

**7. Montado na subida** · [`apps/api/src/main.ts`](../apps/api/src/main.ts) e [`apps/api/src/app.setup.ts`](../apps/api/src/app.setup.ts)

Isto não roda por requisição, mas define o que vai rodar. O `main.ts` cria a app a partir do [`app.module.ts`](../apps/api/src/app.module.ts) e chama `configurarApp`, que liga três coisas globais:

```ts
app.useGlobalPipes(new StandardSchemaValidationPipe()); // passo 12
app.useGlobalFilters(new ExcecoesFilter()); // passo 19
app.enableCsrfProtection(); // passo 8
```

Os testes e2e chamam a mesma `configurarApp`: testam a mesma app que roda em produção.

**8. CSRF** · ligado no `app.setup.ts`, implementado pelo próprio Nest

É a primeira barreira, antes de qualquer guard. `GET` sempre passa. Num `POST`, o Nest olha os cabeçalhos `Sec-Fetch-Site` e `Origin` que o navegador manda: se o pedido veio de **outro site**, responde **403** ("Requisição bloqueada por segurança: ela não veio do site da Secom."). É isso que impede um site malicioso de usar o cookie de quem está logado.

**9. A ordem dos guards** · [`apps/api/src/modules/auth/auth.module.ts`](../apps/api/src/modules/auth/auth.module.ts)

```ts
{ provide: APP_GUARD, useClass: AuthenticationGuard }, // 1º: quem é você? (401)
{ provide: APP_GUARD, useClass: RolesGuard },          // 2º: seu perfil pode? (403)
```

Guards globais rodam na ordem de registro. Com a ordem invertida, quem nem está logado recebia 403 em vez de 401 (o e2e pegou isso).

**10. Quem é o usuário** · [`apps/api/src/modules/auth/jwt-cookie.provider.ts`](../apps/api/src/modules/auth/jwt-cookie.provider.ts)

O `AuthenticationGuard` (do pacote `@nestjs/authentication`) chama o nosso `JwtCookieProvider.authenticate()` (linha 30):

1. `lerCookie(...)` em [`auth.types.ts`](../apps/api/src/modules/auth/auth.types.ts) tira o `lagoa_sessao` do cabeçalho `Cookie`. Sem cookie: **401**.
2. `auth.lerToken(token)` em [`auth.service.ts`](../apps/api/src/modules/auth/auth.service.ts) confere a assinatura e a validade do JWT e devolve só o `sub` (o id). Token inválido ou vencido: **401**.
3. `auth.buscarPorId(id)` busca o usuário **no banco**, com perfil e secretaria. Usuário apagado: **401**.
4. `anexarUsuario(context, usuario)` pendura o usuário na requisição, para o próximo guard.

> **Por quê do banco a cada requisição:** o token não carrega o perfil. Se alguém trocar de secretaria ou perder o acesso, vale na requisição seguinte, sem esperar o token vencer.

**11. O perfil** · [`apps/api/src/modules/auth/roles.guard.ts`](../apps/api/src/modules/auth/roles.guard.ts)

Lê o `@Roles(...)` da rota ou do controller. A rota `devolver` **não tem** `@Roles`, então qualquer usuário logado passa daqui. Isso é de propósito: quem pode cada ação está no mapa de transições (passo 16), num lugar só. O `@Roles` fica para rotas sem fluxo, como `POST /pautas` e `GET /jornalistas`.

**12. A validação do corpo** · `StandardSchemaValidationPipe` (do Nest) + `devolverPautaSchema`

O pipe vê o `@Body({ schema: devolverPautaSchema })` no controller e valida o JSON com o **mesmo schema do passo 3**. Se falhar, responde **400** com a mensagem no formato `campo: mensagem`:

```json
{
  "message": ["pergunta: Pergunta é obrigatório (mínimo 10 caracteres)"],
  "statusCode": 400
}
```

O front (`separarErros`, em `cliente.ts`) usa esse prefixo para pôr o erro embaixo do campo certo.

### Parte 4: no nosso código

**13. O controller** · [`apps/api/src/modules/pautas/pautas.controller.ts`](../apps/api/src/modules/pautas/pautas.controller.ts)

```ts
@Post(':id/devolver')
@HttpCode(200)
devolver(@CurrentUser() usuario, @Param('id') id, @Body({ schema: devolverPautaSchema }) body) {
  return this.pautas.executar(usuario, id, 'DEVOLVER', { observacao: body.pergunta });
}
```

O controller não tem regra nenhuma: traduz a rota na ação `DEVOLVER` e a pergunta em `observacao` do evento. `@HttpCode(200)` porque a ação não cria um recurso novo, ela muda um existente. `@CurrentUser()` entrega o usuário do passo 10.

**14. O service abre a transação** · [`apps/api/src/modules/pautas/pautas.service.ts`](../apps/api/src/modules/pautas/pautas.service.ts), `executar` (linha 162)

Tudo dentro de `prisma.$transaction`: ou a mudança de status e o evento do histórico são gravados juntos, ou nenhum dos dois.

**15. Visibilidade** · [`apps/api/src/modules/pautas/pauta-scope.service.ts`](../apps/api/src/modules/pautas/pauta-scope.service.ts)

```ts
const pauta = await tx.pauta.findFirst({
  where: { AND: [{ id }, this.scope.filtro(usuario)] },
});
if (!pauta) throw new NotFoundException('Pauta não encontrada.');
```

`filtro()` devolve `{}` para o editor, `{ secretariaId }` para a secretaria e `{ jornalistaId }` para o jornalista. A pauta de outra secretaria simplesmente **não é encontrada**: **404**, sem revelar que existe.

**16. O fluxo de status** · [`apps/api/src/modules/pautas/pauta-transicoes.ts`](../apps/api/src/modules/pautas/pauta-transicoes.ts)

`resolverTransicao('DEVOLVER', 'EM_ANALISE', 'EDITOR')` (linha 85) consulta o mapa `TRANSICOES`:

```ts
DEVOLVER: { de: ['EM_ANALISE'], para: 'DEVOLVIDA', perfis: ['EDITOR'], evento: 'DEVOLVIDA' }
```

- Perfil fora de `perfis`: **403** ("Seu perfil não pode devolver pautas.").
- Status fora de `de`: **409** ("Não é possível devolver uma pauta com status "Enviada".").
- Senão, devolve o destino (`DEVOLVIDA`) e o tipo do evento.

**17. A gravação** · [`apps/api/src/modules/prisma/prisma.service.ts`](../apps/api/src/modules/prisma/prisma.service.ts) → PostgreSQL

```ts
const { count } = await tx.pauta.updateMany({
  where: { id, status: pauta.status, jornalistaId: pauta.jornalistaId }, // o que foi lido
  data: { status: 'DEVOLVIDA' },
});
if (count === 0)
  throw new ConflictException(
    'A pauta acabou de ser alterada por outra pessoa...',
  );

await tx.pautaEvento.create({
  data: {
    pautaId: id,
    tipo: 'DEVOLVIDA',
    deStatus: 'EM_ANALISE',
    paraStatus: 'DEVOLVIDA',
    autorId: usuario.id,
    observacao: 'Qual o horário dos shows no sábado?',
  },
});
```

- **Trava otimista:** o `UPDATE` só acerta a linha se o status ainda for o que foi lido no passo 15. Se a outra editora decidiu no meio do caminho, 0 linhas: **409**, e nada é gravado.
- **O evento é a fonte da verdade:** o prazo, o histórico, o relatório e o sino saem daqui. A pergunta fica na `observacao`.

**18. A resposta, montada de novo** · `pautas.service.ts` (`detalhe`, `paraDetalhe`) + [`prazos.service.ts`](../apps/api/src/modules/prazos/prazos.service.ts), [`regras.ts`](../apps/api/src/modules/prazos/regras.ts), [`datas.ts`](../apps/api/src/modules/prazos/datas.ts)

Depois do `COMMIT`, `executar` devolve `this.detalhe(usuario, id)`, que:

1. Lê a pauta de novo, **com o filtro de visibilidade** e com os eventos.
2. Chama `prazos.tempoSecom(eventos)`, que pega os feriados (cache de 1 hora) e roda a função pura `calcularTempoSecom` (linha 41 de `regras.ts`). Ela percorre os eventos: o relógio correu de `CRIADA` até agora, e a partir de `DEVOLVIDA` está **pausado**.
3. Chama `acoesDisponiveis('DEVOLVIDA', 'EDITOR')`: só sobra `ARQUIVAR`.

O Nest transforma o objeto devolvido em JSON e responde **200**.

**19. Se algo deu errado em qualquer passo** · [`apps/api/src/common/filtros/excecoes.filter.ts`](../apps/api/src/common/filtros/excecoes.filter.ts)

Toda exceção, dos guards, do pipe ou do service, termina neste filtro (linha 41):

- **Mensagens nossas** (já em português) passam intactas.
- **Mensagens padrão em inglês** ("Unauthorized", "Cannot POST") viram português; a do CSRF também.
- **Erro inesperado** (um bug, o banco fora): a stack vai para o log e o usuário recebe só "Erro inesperado no servidor. Tente novamente em instantes.", com 500.

### Parte 5: de volta ao navegador

**20. O cache e a tela** · `cliente.ts` → `hooks.ts` → `DetalhePauta.tsx`

1. `api()` lê o JSON e o devolve para a mutation.
2. O `onSuccess` de `useAcaoPauta`:
   - `setQueryData(['pautas', id], pauta)`: a resposta **já é** o detalhe novo, então entra direto no cache, sem outro `GET`;
   - `invalidateQueries(['pautas'], exata)` e `invalidateQueries(['relatorio'])`: a lista e o relatório recarregam quando forem usados.
3. Como o cache da pauta mudou, o React redesenha a `DetalhePauta`: selo "Devolvida à secretaria", prazo **pausado**, a pergunta no histórico e só o botão "Arquivar".

**Em erro:** o `ApiError` vai para `executar.error`. O formulário usa `separarErros` para pôr erro de campo embaixo do campo e o resto no topo. Num **409**, o hook recarrega a pauta para mostrar o estado atual. Num **401**, o `main.tsx` zera o usuário e a tela volta ao login.

**Depois, para a secretaria:** nada é enviado a ela nesse momento. O sino da Cultura pergunta `GET /avisos` a cada 60 segundos; [`avisos.service.ts`](../apps/api/src/modules/avisos/avisos.service.ts) lê os eventos recentes, com o mesmo filtro de visibilidade, e o `DEVOLVIDA` gravado no passo 17 aparece como "A Secom devolveu sua pauta com uma pergunta.".

---

## Todas as respostas possíveis, conferidas

Saídas reais da API rodando com o seed de demonstração:

| Situação                              | Quem para             | Resposta                                                                             |
| ------------------------------------- | --------------------- | ------------------------------------------------------------------------------------ |
| POST de outro site                    | CSRF (passo 8)        | `403` "Requisição bloqueada por segurança: ela não veio do site da Secom."           |
| Sem cookie                            | provider (passo 10)   | `401` "Faça login para continuar."                                                   |
| Sem cookie **e** pergunta curta       | provider (passo 10)   | `401`: o guard roda antes da validação                                               |
| Pergunta com menos de 10 caracteres   | pipe (passo 12)       | `400` "pergunta: Pergunta é obrigatório (mínimo 10 caracteres)"                      |
| Saúde tenta devolver pauta da Cultura | escopo (passo 15)     | `404` "Pauta não encontrada."                                                        |
| Saúde tenta devolver a própria pauta  | transições (passo 16) | `403` "Seu perfil não pode devolver pautas."                                         |
| Editora devolve pauta ainda "Enviada" | transições (passo 16) | `409` "Não é possível devolver uma pauta com status "Enviada"."                      |
| Duas editoras ao mesmo tempo          | trava (passo 17)      | `409` "A pauta acabou de ser alterada por outra pessoa. Recarregue e tente de novo." |
| Tudo certo                            | —                     | `200`, `status: DEVOLVIDA`, `sla.pausada: true`, `acoes: ["ARQUIVAR"]`               |
| Repetir o mesmo pedido                | transições (passo 16) | `409` "Não é possível devolver uma pauta com status "Devolvida à secretaria"."       |

Note a ordem: a visibilidade (404) vem **antes** do perfil (403). A Saúde não descobre nem que a pauta da Cultura existe, mesmo tentando uma ação que o perfil dela nunca poderia fazer.

## Para ver na prática

Com a API no ar (`pnpm --dir apps/api start:dev`) e o seed de demonstração carregado:

```bash
API=http://localhost:3000
JSON='Content-Type: application/json'

# Login: grava o cookie no arquivo "sessao"
curl -s -c sessao -H "$JSON" -d '{"email":"editora@secom.test","senha":"senha123"}' $API/auth/login

# A pauta antes: status, ações possíveis e prazo
curl -s -b sessao $API/pautas/demo-03

# A requisição deste documento
curl -s -b sessao -H "$JSON" -d '{"pergunta":"Qual o horário dos shows no sábado?"}' \
  $API/pautas/demo-03/devolver

# Os erros: sem cookie (401), pergunta curta (400), outro site (403)
curl -s -H "$JSON" -d '{"pergunta":"x"}' $API/pautas/demo-03/devolver
curl -s -b sessao -H "$JSON" -d '{"pergunta":"x"}' $API/pautas/demo-03/devolver
curl -s -b sessao -H 'Origin: https://outro-site.example' -H "$JSON" \
  -d '{"pergunta":"Qual o horário dos shows no sábado?"}' $API/pautas/demo-03/devolver
```

O `curl` não manda `Origin`, por isso passa pelo CSRF; só o último exemplo, que finge vir de outro site, é barrado. Para desfazer a devolução, rode `pnpm --dir apps/api seed:demo`.
