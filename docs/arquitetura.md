# Arquitetura

Visão de uma página do sistema. Os porquês de cada escolha estão no [`DECISOES.md`](../DECISOES.md); aqui fica o desenho.

Os diagramas são [Mermaid](https://mermaid.js.org): o GitHub e o VS Code (com a pré-visualização de Markdown) desenham sozinhos.

## 1. Visão geral

Um monolito modular: um front, uma API e um banco. O navegador só conhece um endereço; o nginx serve o front e repassa `/api` para a API, que não tem porta exposta.

```mermaid
flowchart LR
    subgraph usuarios["Quem usa"]
        sec["Assessor da secretaria<br/>(celular)"]
        ed["Editor / secretário<br/>(desktop)"]
        jor["Jornalista"]
    end

    subgraph web["Front: React + Vite"]
        telas["Telas<br/>login · pautas · nova pauta<br/>detalhe · relatório · sino"]
    end

    subgraph api["API: NestJS 12 (monolito modular)"]
        direction TB
        auth["auth<br/>login, cookie, perfis"]
        pautas["pautas<br/>fluxo de status + visibilidade"]
        prazos["prazos<br/>dias úteis, antecedência, SLA"]
        rel["relatorios<br/>relatório mensal"]
        avisos["avisos<br/>sino a partir do histórico"]
    end

    shared[["@lagoa/shared<br/>schemas Zod, tipos, enums"]]
    db[("PostgreSQL 16")]

    usuarios -->|um endereço só| nginx["nginx :8080<br/>front estático + proxy /api"]
    nginx --> telas
    nginx -->|/api| api
    api -->|Prisma 6| db
    shared -.->|mesma validação| web
    shared -.->|mesma validação| api
```

- **Cookie e CSRF sem CORS:** como front e API saem do mesmo endereço, o cookie de sessão é da própria origem. Em desenvolvimento, o proxy do Vite faz o papel do nginx.
- **`@lagoa/shared`:** o formulário do celular e a API validam com o mesmo schema. Uma regra mudada num lado muda no outro.

## 2. Módulos da API e quem depende de quem

```mermaid
flowchart TB
    auth["auth<br/>guards globais: login (401) e perfil (403)"]
    pautas["pautas"]
    scope["PautaScopeService<br/><b>único ponto de visibilidade</b>"]
    trans["pauta-transicoes.ts<br/>mapa de ações"]
    prazos["prazos<br/>funções puras + feriados do banco"]
    rel["relatorios"]
    avisos["avisos"]
    prisma["prisma<br/>(global)"]

    pautas --> scope
    pautas --> trans
    pautas --> prazos
    rel --> scope
    rel --> prazos
    avisos --> scope
    pautas & rel & avisos & prazos & auth --> prisma
```

- **Toda leitura de pauta passa pelo `PautaScopeService`**: a lista, o detalhe, as ações, o relatório e o sino. Pauta fora do filtro responde 404.
- **`prazos` não sabe de HTTP nem de banco** nas regras (`datas.ts`, `regras.ts`): são funções puras, testadas isoladamente. O `PrazosService` só carrega os feriados.

## 3. Caminho de uma ação (ex.: editor devolve a pauta)

Cada camada recusa com um código diferente (as notas mostram onde), e a gravação é uma transação só. O mesmo caminho, arquivo por arquivo e com as respostas reais, está em [`fluxo-requisicao.md`](fluxo-requisicao.md).

```mermaid
sequenceDiagram
    autonumber
    actor E as Editor
    participant G as Guards globais
    participant V as Validação (Zod)
    participant S as PautasService
    participant DB as PostgreSQL

    E->>G: POST /pautas/:id/devolver { pergunta }
    Note over G: sem login: 401<br/>perfil sem permissão: 403
    G->>V: usuário carregado do banco a cada requisição
    Note over V: pergunta vazia: 400,<br/>com a mensagem em português
    V->>S: corpo válido
    S->>DB: BEGIN, busca a pauta COM o filtro de visibilidade
    Note over S: fora do filtro: 404<br/>(não revela que a pauta existe)
    S->>S: resolverTransicao(ação, status, perfil)
    Note over S: status não permite: 409
    S->>DB: UPDATE ... WHERE status = o lido (trava otimista)
    Note over S,DB: 0 linhas = outro editor mudou antes: 409
    S->>DB: INSERT PautaEvento DEVOLVIDA, COMMIT
    S->>E: 200 com o detalhe atualizado (histórico, SLA, ações possíveis)
```

## 4. Fluxo de status e o relógio da Secom

O relógio do prazo de 2 dias úteis corre nos estados em azul, fica parado enquanto a pauta está com a secretaria e para de vez na decisão.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> ENVIADA: secretaria envia ou editor registra
    ENVIADA --> EM_ANALISE: editor inicia análise
    EM_ANALISE --> DEVOLVIDA: editor devolve com pergunta
    DEVOLVIDA --> EM_ANALISE: secretaria responde
    EM_ANALISE --> ACEITA: editor aceita e atribui jornalista
    ACEITA --> ACEITA: editor troca o jornalista
    ACEITA --> PUBLICADA: jornalista informa o link
    ENVIADA --> ARQUIVADA: editor arquiva com motivo
    EM_ANALISE --> ARQUIVADA
    DEVOLVIDA --> ARQUIVADA
    PUBLICADA --> [*]
    ARQUIVADA --> [*]

    classDef correndo fill:#dbeafe,stroke:#1d4ed8,color:#1e3a8a
    classDef pausado fill:#fef3c7,stroke:#b45309,color:#78350f
    classDef parado fill:#e5e7eb,stroke:#4b5563,color:#111827
    class ENVIADA,EM_ANALISE correndo
    class DEVOLVIDA pausado
    class ACEITA,PUBLICADA,ARQUIVADA parado
```

| Cor     | Estados                            | Relógio da Secom              |
| ------- | ---------------------------------- | ----------------------------- |
| Azul    | `ENVIADA`, `EM_ANALISE`            | Correndo                      |
| Amarelo | `DEVOLVIDA`                        | Pausado (a bola está com ela) |
| Cinza   | `ACEITA`, `PUBLICADA`, `ARQUIVADA` | Parado: a Secom já decidiu    |

- **O mapa de ações (`pauta-transicoes.ts`) é a única fonte** deste desenho: a API, o seed de demonstração e os botões do front leem dele.
- **Cada seta grava um `PautaEvento`** na mesma transação. O SLA, o histórico, o relatório e o sino são calculados desses eventos; nenhum tempo fica guardado em campo editável.

## 5. Modelo de dados

```mermaid
erDiagram
    Secretaria ||--o{ Usuario : "assessores"
    Secretaria ||--o{ Pauta : "dona da pauta"
    Usuario ||--o{ Pauta : "criou (assessor ou editor)"
    Usuario |o--o{ Pauta : "jornalista atribuído"
    Pauta ||--|{ PautaEvento : "histórico"
    Usuario ||--o{ PautaEvento : "autor"

    Pauta {
        string tipo "EVENTO | INFORMATIVO"
        string status
        date dataEvento "só EVENTO"
        bool foraAntecedencia "calculado pelo servidor"
        string justificativaUrgencia
        string linkPublicado
        datetime enviadaEm
    }
    PautaEvento {
        string tipo "CRIADA, DEVOLVIDA, ACEITA..."
        string deStatus
        string paraStatus
        string observacao "pergunta, resposta, motivo"
        datetime createdAt
    }
    Usuario {
        string perfil "SECRETARIA | EDITOR | JORNALISTA"
        datetime avisosVistosEm "sino: visto até"
    }
    Feriado {
        date data "tabela configurável, inclui 14/09"
    }
```

- **`criadoPorId` separado de `secretariaId`:** o editor pode registrar uma pauta em nome da secretaria que ainda manda por WhatsApp.
- **`Feriado` fica solto:** só o módulo de prazos o lê, para contar os dias úteis.

## 6. Como roda

```mermaid
flowchart LR
    subgraph dev["Desenvolvimento"]
        vite["Vite :5173<br/>proxy /api"] --> nest["Nest :3000"]
        nest --> pg1[("Postgres :5433<br/>docker compose")]
    end
    subgraph demo["Docker (perfil app)"]
        ng["nginx :8080"] --> apiC["api<br/>migrate + seed na subida"]
        apiC --> pg2[("db<br/>volume pgdata")]
    end
```

- **Desenvolvimento:** `docker compose up -d` sobe só o banco; API e front rodam no Node.
- **Demonstração:** `docker compose --profile app up -d --build` sobe tudo, aplica as migrations e carrega as pautas de exemplo. Só a porta 8080 é publicada.
