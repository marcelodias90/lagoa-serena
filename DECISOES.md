# Decisões do projeto

Registro das premissas de negócio, do escopo e das decisões técnicas da plataforma de pautas da Secom de Lagoa Serena. Cada decisão diz **o que** foi decidido, **por quê** e **o que se perde** com ela. Como rodar o projeto está no [README](README.md).

## Sumário

1. [O problema e o escopo](#1-o-problema-e-o-escopo)
2. [Premissas de negócio](#2-premissas-de-negócio)
3. [Decisões de arquitetura](#3-decisões-de-arquitetura)
4. [Segurança](#4-segurança)
5. [Front](#5-front)
6. [Testes](#6-testes)
7. [Entrega e operação](#7-entrega-e-operação)
8. [Limitações conhecidas](#8-limitações-conhecidas)
9. [Roadmap](#9-roadmap)

---

## 1. O problema e o escopo

São 12 secretarias e cerca de 60 sugestões de pauta por mês, chegando por WhatsApp, e-mail, telefone e ofício. O controle é uma planilha que só os editores atualizam. Os acordos de prazo existem, mas ninguém mede. A plataforma troca esses canais por **um fluxo único e registrado**: o problema é de processo e de regra de negócio, não de escala.

| Dor ouvida                                               | O que a plataforma faz                                                                      |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| "Perdi pauta boa, a mensagem subiu na conversa"          | Fonte única, com histórico de cada passo                                                    |
| "Metade chega sem o básico, até `[telefone]` do modelo"  | Formulário validado: campos obrigatórios, telefone com DDD, recusa de texto de modelo       |
| "Não sei quem cumpre o prazo"                            | Os dois prazos são medidos a partir do histórico e aparecem no relatório                    |
| "Fico ligando para saber se vai sair"                    | A secretaria vê o status, a pergunta da Secom, o motivo de arquivamento e o link da matéria |
| "Ação nossa circulou entre secretarias antes do anúncio" | Cada secretaria só enxerga as próprias pautas, com a regra aplicada no servidor             |
| "Só sei que a pauta é minha quando o editor chama"       | O jornalista tem a própria lista, com o briefing completo                                   |
| "Monto o relatório do prefeito na mão"                   | Relatório mensal por secretaria, gerado a partir do fluxo                                   |

**Entrou no MVP (os 9 itens planejados):**

1. Login com três perfis.
2. Envio de pauta pelo celular, com validação forte.
3. Fluxo de status com histórico.
4. Visibilidade por secretaria aplicada no servidor.
5. Atribuição a jornalista, com a tela "minhas pautas".
6. Dias úteis, antecedência de 5 dias e prazo de resposta de 2 dias com pausa.
7. Link da matéria ao publicar.
8. Relatório mensal.
9. Registro de pauta pelo editor em nome da secretaria.

Também entraram duas proteções: limite de tentativas de login e aviso de calendário de feriados incompleto.

**Ficou fora:** ver o [roadmap](#9-roadmap). O critério foi entregar o fluxo central completo e testado antes de qualquer canal novo. Integração com WhatsApp sem um fluxo confiável por trás só levaria a bagunça para outro lugar.

---

## 2. Premissas de negócio

### 2.1 Tipos de pauta

- **EVENTO:** tem data, e opcionalmente horário. A regra de antecedência se aplica.
- **INFORMATIVO:** aviso, campanha, mudança de horário. Não tem data, e a regra de antecedência não se aplica.

### 2.2 Antecedência de 5 dias úteis: avisa, não bloqueia

Pauta de evento com menos de 5 dias úteis **é aceita**. Ela fica marcada como fora da antecedência e exige uma justificativa de urgência de pelo menos 10 caracteres.

- **Por quê:** urgências reais existem, como a agenda do prefeito confirmada na véspera. Bloquear empurraria a secretaria de volta ao WhatsApp, que é o que queremos acabar. Marcar a pauta e pedir justificativa preserva o dado para o relatório.
- **Quem calcula:** o servidor, porque depende do calendário de feriados. O campo nunca vem do formulário. O formulário avisa em tempo real perguntando à própria API (`GET /prazos/antecedencia`), então a regra não é duplicada no front.

### 2.3 Prazo de resposta da Secom: 2 dias úteis, com pausa

| Situação da pauta                   | Relógio                          |
| ----------------------------------- | -------------------------------- |
| Enviada, em análise                 | Corre (a pauta está com a Secom) |
| Devolvida à secretaria com pergunta | **Pausa**                        |
| Secretaria respondeu                | Retoma                           |
| Aceita ou arquivada                 | **Para**: a Secom respondeu      |

- Cumprido se o total, descontadas as pausas, for de até 2 dias úteis.
- **Arquivar também é resposta.** A secretaria recebe uma decisão e o motivo.
- Trocar o jornalista ou publicar acontecem depois da decisão e não mexem nesse prazo.

### 2.4 Como os dias úteis são contados

- Conta os dias úteis **depois** do dia inicial, **até e incluindo** o dia final.
  - Enviada na segunda e decidida na quarta: 2 dias úteis.
  - Decidida no mesmo dia: 0.
- Se o início cai em dia não útil, o relógio começa no próximo dia útil. Pauta enviada no sábado e decidida na segunda conta 0.
- Antecedência: enviada na segunda, com evento na segunda seguinte, dá 5 dias úteis e atende ao acordo.
- **Dia útil:** segunda a sexta, exceto feriados nacionais e o aniversário da cidade (14/09).
- **Carnaval e Corpus Christi** são ponto facultativo e **não** entram como feriado.
- **Os feriados ficam numa tabela do banco**, não no código. Mudar o calendário não exige deploy.
- **Fuso:** todas as datas seguem o horário de São Paulo. Uma pauta enviada às 23h30 de sexta conta como sexta, não como o sábado do horário UTC.

### 2.5 Relatório mensal

- **O mês de uma pauta é o mês em que ela foi enviada**, no horário de São Paulo.
- **Prazo de resposta no relatório:**
  - Passou de 2 dias úteis: conta como **estourada**, mesmo que a Secom ainda não tenha decidido. O tempo só cresce, então o resultado já está definido.
  - Decidida dentro do prazo: **cumprida**.
  - Aberta e ainda dentro do prazo: **em andamento**, e fica **fora do percentual**. Contá-la como cumprida inflaria o número; como descumprida, seria injusto.
- **Percentual sem base** (nenhuma pauta decidida, nenhum evento) aparece como "—", não como 0% nem 100%.
- **Todas as 12 secretarias aparecem**, mesmo zeradas: para o prefeito, "a Educação não mandou nada" também é informação.
- O relatório passa pelo **mesmo filtro de visibilidade** de todas as outras consultas.

### 2.6 Outras premissas

- **Publicada:** não há integração com o site da prefeitura. O jornalista informa o link ao marcar a pauta como publicada, e a secretaria vê esse link.
- **Secretário de Comunicação:** usa o perfil EDITOR, que dá acesso ao relatório. Um perfil próprio só seria necessário se ele precisasse ver menos que um editor.
- **Pauta registrada pelo editor em nome da secretaria:**
  - É a ponte para a transição de canais: o que ainda chega por WhatsApp entra no mesmo fluxo e no mesmo relatório.
  - O histórico registra quem lançou a pauta ("Registrada pela Secom em nome da secretaria").
  - **O prazo de resposta conta a partir do registro, não de quando a mensagem chegou no WhatsApp.** Isso pode deixar o relatório mais favorável que a realidade nesse período de transição. A alternativa seria um campo "recebida em" preenchido pelo editor, que fica no roadmap. Ela é mais justa, mas é um dado informado à mão, que ninguém confere, e que mexe no indicador da própria Secom.
- **A secretaria não edita a pauta depois de enviada.** Mudar o que a Secom já analisou enfraquece o histórico. Faltou informação? A correção vai na resposta à pergunta, e fica registrada.
- **A secretaria não cancela a pauta.** Se desistir, ela avisa, e o editor arquiva com o motivo. Uma ação de cancelar pela própria secretaria seria simples de acrescentar, mas pede antes uma regra: a pauta cancelada conta ou não no prazo da Secom?

---

## 3. Decisões de arquitetura

### 3.1 Monolito modular, não microsserviços

**Decisão:** uma API NestJS com módulos separados por assunto (`auth`, `pautas`, `prazos`, `relatorios`), um banco PostgreSQL e um front React.

**Por quê:**

- O volume é de cerca de 60 pautas por mês, 10 pessoas na Secom e 12 secretarias.
- Microsserviços trariam rede, consistência entre bancos e deploy coordenado, problemas que este caso não tem.
- A transação que muda o status e grava o evento no histórico só é simples porque tudo está no mesmo banco.

**Como evolui:** os módulos já têm fronteiras claras. Se um dia a integração com WhatsApp precisar escalar à parte, ela sai como um serviço que só **chama a API de criação de pauta**, sem dividir o núcleo.

### 3.2 Monorepo com validação compartilhada

**Decisão:** monorepo com pnpm. Os schemas Zod ficam no pacote `@lagoa/shared` e são **os mesmos** no front e na API.

**Por quê:**

- O que o formulário aceita é exatamente o que a API aceita.
- A validação no front é para a experiência: o erro aparece na hora, no campo certo.
- A validação na API é a que vale. Uma requisição que não passou pelo front é validada igual.

### 3.3 O histórico de eventos é a fonte da verdade do prazo

**Decisão:** cada mudança de status grava um evento (quem, quando, de que status para qual, observação). O prazo de resposta **é recalculado a partir desses eventos a cada leitura**. Não existe campo "dias gastos" no banco.

**Por quê:**

- **Não tem como ficar errado nem ser editado.** Um contador guardado pode divergir do histórico ou ser "ajustado". Recalculado, ele é sempre consequência do que aconteceu.
- **A regra pode mudar sem migrar dados.** Se a Secom decidir que o prazo é de 3 dias, ou um feriado for cadastrado depois, todos os números se ajustam.
- **O histórico serve também para auditoria** e para a tela da secretaria. É um dado só, com três usos.

**Custo:** recalcular a cada leitura. Com cerca de 60 pautas por mês e um punhado de eventos cada, é desprezível. As funções de cálculo são puras (sem banco), e os feriados ficam em cache por 1 hora.

### 3.4 Fluxo de status num mapa único

**Decisão:** todas as transições ficam numa única tabela (`pauta-transicoes.ts`): para cada ação, de quais status pode sair, para qual vai, quais perfis podem executar e que evento grava.

| Ação              | De                               | Para       | Quem                          |
| ----------------- | -------------------------------- | ---------- | ----------------------------- |
| Iniciar análise   | Enviada                          | Em análise | Editor                        |
| Devolver          | Em análise                       | Devolvida  | Editor (pergunta obrigatória) |
| Responder         | Devolvida                        | Em análise | Secretaria dona da pauta      |
| Aceitar           | Em análise                       | Aceita     | Editor (escolhe o jornalista) |
| Trocar jornalista | Aceita                           | Aceita     | Editor                        |
| Publicar          | Aceita                           | Publicada  | Jornalista atribuído, editor  |
| Arquivar          | Enviada, em análise ou devolvida | Arquivada  | Editor (motivo obrigatório)   |

**Por quê:**

- **Uma regra, um lugar.** A mesma tabela valida a requisição na API, gera a lista de ações que o front mostra (campo `acoes` no detalhe) e é percorrida pelo seed de demonstração. Por isso o seed não consegue gravar uma pauta num estado impossível.
- **Respostas de erro distintas:** perfil sem permissão recebe 403; ação impossível naquele status recebe 409.
- **O mapa trabalha junto com a visibilidade.** A secretaria só responde a própria pauta e o jornalista só publica a atribuída a ele porque as outras nem são encontradas.

### 3.5 Visibilidade num único ponto, com 404

**Decisão:**

- **Um serviço só (`PautaScopeService`) devolve o filtro de cada usuário:** a secretaria vê as próprias pautas, o jornalista as atribuídas a ele e o editor vê todas.
- **Toda consulta de pauta combina esse filtro**, inclusive a leitura dentro de cada ação e o relatório.
- **Pauta fora do alcance responde 404**, não 403.

**Por quê:**

- **É a regra mais importante do sistema**, por causa do risco institucional que Obras relatou. Espalhada em vários `if`, bastaria esquecer um. Num único ponto, ela pode ser revisada e testada de uma vez.
- **404 em vez de 403:** um 403 confirmaria que a pauta existe. O 404 não revela nada para quem não tem acesso.
- **Testado por mutação:** removi de propósito o filtro da secretaria e dois testes quebraram. Ou seja, os testes de fato protegem a regra.

### 3.6 Edições simultâneas: trava otimista

**Decisão:** cada ação lê a pauta, valida a transição e atualiza **só se o status e o jornalista continuam os mesmos da leitura**. Se nada for atualizado, a resposta é 409, com "a pauta acabou de ser alterada por outra pessoa".

**Por quê:** são dois editores trabalhando na mesma fila. Sem a trava, dois cliques quase simultâneos gravariam duas decisões, e a segunda sobrescreveria a primeira sem ninguém perceber. Uma trava pessimista, com bloqueio de linha, seria exagero para esse volume.

### 3.7 Stack

- **NestJS 12 em ESM, com Vitest:** o Nest 12 é publicado só como ESM, então o Vitest, que lida com ESM sem configuração extra, foi a escolha natural no lugar do Jest.
- **Prisma 6, com versão fixada:** é estável e conhecido. Atualizar de versão grande perto da entrega seria risco sem ganho.
- **PostgreSQL 16:** relacional, com transações, e roda no Docker.
- **Feriados guardados como data pura**, convertidos com uma função própria (`dataDoBanco`). Converter pelo fuso de São Paulo faria todo feriado cair no dia anterior. Os testes cobrem esse caso.

---

## 4. Segurança

### 4.1 Sessão em cookie httpOnly

**Decisão:**

- **Token de sessão:** JWT num cookie `httpOnly` e `SameSite=Lax`, com validade de 8 horas.
- **O token leva só o id do usuário.** Perfil e secretaria são lidos do banco a cada requisição.

**Por quê:**

- **Cookie httpOnly:** o JavaScript da página não lê o token, o que protege contra roubo por XSS. Num `localStorage`, ele ficaria exposto.
- **Perfil do banco a cada requisição:** se um assessor mudar de secretaria ou for desativado, vale na próxima requisição, não daqui a 8 horas.

**Trade-off aceito:** o logout apaga o cookie, mas um token copiado continua válido até expirar. Revogar na hora exigiria guardar sessões no banco. Para o MVP, 8 horas de validade é um risco aceitável. Está no roadmap.

### 4.2 Toda rota fechada por padrão

- **Toda rota exige login.** Abrir uma rota exige marcá-la como pública explicitamente: só login e logout são públicos.
- **Ordem das checagens:** primeiro a autenticação (sem login: 401) e depois o perfil (perfil errado: 403). Os testes pegaram um bug de ordem aqui, em que quem nem estava logado recebia 403.

### 4.3 Proteção contra CSRF sem abrir CORS

- **CSRF:** a API recusa POST vindo de outro site, pela proteção nativa do Nest 12. Isso importa porque o cookie de sessão iria junto na requisição forjada.
- **Front e API no mesmo endereço:** o front chama `/api` na própria origem. Em desenvolvimento, quem repassa para a API é o Vite; no Docker, o nginx. Com isso não é preciso liberar CORS, e cada origem liberada seria uma porta a mais.

### 4.4 Login

- **Tempo constante:** e-mail inexistente e senha errada levam o mesmo tempo e têm a mesma resposta. Sem isso, dava para descobrir quais e-mails estão cadastrados.
- **Senha com scrypt**, do pacote oficial `@nestjs/authentication`.
- **Limite de tentativas** (detalhe a seguir).
- **Segredo obrigatório:** um `JWT_SECRET` com menos de 32 bytes impede a API de subir.

**Limite de tentativas (decisão própria):**

- **Contam só as falhas:**
  - 5 falhas bloqueiam aquele e-mail por 15 minutos, de qualquer IP;
  - 20 falhas bloqueiam aquele IP.
- **Resposta:** 429, com o tempo de espera. Um login certo zera a contagem do e-mail.
- **Por que não o `@nestjs/throttler`:** ele conta **todas** as requisições. Bloquearia o assessor que entra várias vezes no dia, e os próprios testes.
- **Trade-offs:**
  - o contador fica em memória; com mais de uma instância da API, iria para o Redis;
  - alguém pode bloquear o e-mail de outra pessoa errando a senha de propósito, mas só por 15 minutos.

### 4.5 O servidor decide os campos sensíveis

Secretaria, autor, status e "fora da antecedência" **nunca** são lidos do corpo da requisição.

- **Assessor:** a pauta vai para a secretaria do usuário logado, mesmo que a requisição diga outra coisa. Há um teste que tenta exatamente isso.
- **Editor registrando em nome de uma secretaria:** ele informa a secretaria, e o servidor confere se ela existe.

### 4.6 Mensagens de erro

Todo erro sai no formato `{ statusCode, message }`, **em português**.

- **Mensagens padrão:** as que viriam em inglês ("Unauthorized", "Cannot GET") são traduzidas.
- **Erro inesperado:** a API registra o detalhe no log e responde só "erro inesperado". A stack nunca chega ao usuário.

### 3.8 Avisos saem do histórico de eventos

**Decisão:** o sino de avisos não tem tabela própria. Os avisos são os eventos do histórico, filtrados por uma regra única (`avisos.ts`) que diz **quem precisa saber de qual evento**:

| Perfil     | É avisado quando                                                                               |
| ---------- | ---------------------------------------------------------------------------------------------- |
| Secretaria | A Secom registra uma pauta em seu nome, inicia a análise, devolve, aceita, arquiva ou publica  |
| Jornalista | Recebe uma pauta (aceite ou troca de jornalista) ou o editor marca a pauta dele como publicada |
| Editor     | Chega pauta nova, a secretaria responde, ou uma matéria é publicada                            |

- **Ninguém é avisado da própria ação.**
- **A consulta passa pelo mesmo filtro de visibilidade:** a Saúde nunca recebe aviso de pauta de Obras. O teste de mutação foi repetido aqui: sem o filtro, dois testes quebram.
- **Detalhe que pede cuidado (e tem teste):** a visibilidade diz que a pauta é do jornalista **agora**. Se ela foi aceita para a Ana e depois passada ao Bruno, o "aceita" antigo não foi para o Bruno. Por isso, para o jornalista, vale só a atribuição mais recente de cada pauta.
- **"Visto até":** uma coluna no usuário (`avisosVistosEm`), não uma marca por aviso. O front manda a data do aviso mais recente que mostrou, e não "agora", para um aviso que chegue com o painel aberto não sumir sem ser visto. A data só avança e nunca passa do horário do servidor.
- **Atualização:** o front pergunta a cada 60 segundos e quando a pessoa volta à aba. Com cerca de 20 usuários, é suficiente; WebSocket ou SSE seria complexidade sem ganho.

**Por quê:**

- **Reaproveita o roadmap.** A regra de "quem precisa saber" e os textos são exatamente o que o e-mail e o WhatsApp vão usar. A integração vira "ler os mesmos avisos e entregar por outro canal".
- **Sem dado duplicado:** não há aviso que fique dessincronizado do histórico.

**Trade-off:** o aviso só aparece com o sistema aberto. Ninguém recebe nada fora dele: isso continua no roadmap.

### 3.9 WhatsApp improvisado: botão com a mensagem pronta

**Decisão:** na página da pauta, o editor tem um botão **"Avisar pelo WhatsApp"**. Ele abre o WhatsApp (link `wa.me`) com uma mensagem pronta: o status atual, a pergunta, o motivo ou o link da matéria, conforme o caso, e o endereço da pauta no sistema. Sem número definido, o próprio WhatsApp pede para escolher o contato ou **o grupo de hoje**.

**Por quê:** a integração oficial exige verificação da empresa na Meta, número dedicado e modelos de mensagem aprovados, um prazo que não depende do código. O botão não tem custo nem burocracia, e usa os grupos que já existem como ponte: o que circula neles passa a apontar para o sistema.

**Trade-off:** depende de alguém clicar. Só o editor vê o botão, porque é ferramenta de quem responde pela Secom.

---

## 5. Front

- **Celular primeiro:** o assessor envia pelo celular.
  - Campos em 16px, porque abaixo disso o iPhone dá zoom ao tocar no campo.
  - Botões com pelo menos 44px de altura.
  - O teclado certo para telefone e e-mail.
  - O telefone do porta-voz liga com um toque.
  - Um teste automático confere que nenhuma tela passa da largura do celular.
- **Quando o erro aparece:** a validação roda enquanto a pessoa digita, mas o erro só aparece depois que ela sai do campo ou tenta enviar. Ninguém leva bronca no meio da palavra.
- **Uma tela de lista para os três perfis:** a API já devolve só o que cada um pode ver. A tela muda o título, as abas e a ordem.
  - A fila do editor ordena por urgência: prazo estourado primeiro, "vence hoje" em seguida e as pausadas por último.
- **Sem paginação:** com cerca de 60 pautas por mês, a lista vem inteira e as abas filtram no navegador. Paginar seria complexidade sem ganho. Passa a valer a pena com alguns milhares de pautas, e aí o filtro por período vai para a API.
- **Os botões de ação vêm da API** (campo `acoes`). O front não sabe quem pode fazer o quê, só mostra o que a API autorizou.
- **TanStack Query para os dados do servidor:**
  - cada ação devolve a pauta atualizada, que entra direto no cache;
  - um 409 recarrega a pauta;
  - um 401 em qualquer chamada leva de volta ao login.
- **Bug que o teste do front pegou:** limpar o cache inteiro ao sair também apagava a informação de "quem está logado", e o "Sair" não voltava ao login. A correção limpa tudo, menos essa informação.

---

## 6. Testes

**Critério:** testar a fundo onde há risco de erro silencioso e cobrir o resto de forma leve.

| Onde                          | O quê                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unitários da API (85)         | Dias úteis, feriados (incluindo 14/09), fuso de São Paulo (23h30 de sexta), antecedência de 4 contra 5 dias, prazo com pausa, envio no sábado, eventos fora de ordem; as **126 combinações** de ação, status e perfil (só as 10 previstas passam); escopo por perfil; relatório; limite de login; aviso de feriados; quem recebe cada aviso |
| e2e da API (35)               | HTTP e banco reais: login, 401 contra 403, CSRF, mensagens em português, visibilidade (404), fluxo completo até publicar, transições proibidas, relatório, bloqueio de login, avisos (incluindo Obras sem aviso da Saúde)                                                                                                                   |
| e2e do front (14, Playwright) | Navegador real, em tamanho de celular: o fluxo completo com quatro pessoas, visibilidade na tela, formulário, sessão, layout e o sino de avisos. Roda também contra o Docker                                                                                                                                                                |

- **Os testes usam o banco real, não simulações.** As regras críticas (escopo e transação) moram nas consultas ao banco, e uma simulação testaria só a própria simulação.
- **Cada teste apaga as pautas que cria** e funciona com ou sem os dados de demonstração.
- **O teste de mutação da visibilidade** está descrito em 3.5.

---

## 7. Entrega e operação

- **Um comando sobe tudo:** `docker compose --profile app up -d --build` sobe o banco, a API e o front, em http://localhost:8080.
  - Só o nginx publica porta. Ele serve o front e repassa `/api` para a API, que fica sem porta exposta.
  - Sem o perfil `app`, o compose sobe só o banco, para o desenvolvimento.
- **A API prepara o banco ao subir:** aplica as migrations, roda o seed e, opcionalmente, o seed de demonstração.
  - **Trade-off:** com várias instâncias, cada uma tentaria migrar. Em produção, a migration seria um passo do deploy. Com uma instância, basta.
- **Imagem da API com as dependências de desenvolvimento:** o Prisma CLI e o `tsx` são usados na subida. É mais pesada e mais simples. Uma imagem enxuta de produção fica no roadmap.
- **Cookie em HTTP na demo:** em produção, o cookie de sessão só trafega por HTTPS. Na demo local, que roda em HTTP, o compose desliga isso explicitamente (`COOKIE_SECURE=false`), com comentário.
- **Seed de demonstração:** 15 pautas em todos os status, com datas calculadas a partir do dia útil atual. A demo funciona em qualquer data.
- **Aviso de feriados:** se o ano atual ou o próximo não têm feriado cadastrado, a API avisa no log e o relatório mostra um alerta. Sem isso, feriados contariam como dias úteis **sem ninguém perceber**. O aviso vem com um ano de folga.

---

## 8. Limitações conhecidas

- **Sessão:** um token copiado vale até expirar (ver 4.1).
- **Limite de login em memória:** zera quando a API reinicia e não é compartilhado entre instâncias (ver 4.4).
- **Rascunho do formulário:** se a sessão expira enquanto o assessor digita, o texto se perde. Guardar um rascunho no navegador resolveria e é a próxima melhoria do front.
- **Prazo das pautas registradas pelo editor:** conta a partir do registro, não do recebimento (ver 2.6).
- **Avisos só dentro do sistema:** o sino mostra as novidades, mas ninguém é avisado fora dele. O botão do WhatsApp depende de o editor clicar.
- **Feriados municipais além do 14/09** precisam ser cadastrados direto no banco. Não há tela para isso.
- **Sem CI:** os testes rodam localmente. Um pipeline no GitHub Actions é o próximo passo natural.

## 9. Roadmap

Em ordem aproximada de valor:

1. **Notificações fora do sistema** (e-mail e, depois, WhatsApp oficial). A regra de quem recebe o quê e os textos já existem (os avisos do sino, seção 3.8). Falta entregar por outro canal: uma tabela de mensagens a enviar, gravada na mesma transação do evento, e um processo que envia e tenta de novo. Estimativa: cerca de 3 dias para o e-mail e mais 2 a 3 dias para o WhatsApp oficial, fora o prazo de aprovação da Meta.
2. **Entrada por WhatsApp e e-mail:** a mensagem recebida vira um rascunho de pauta para o editor completar. Reaproveita o registro em nome da secretaria e a mesma validação.
3. **Tela de cadastro de feriados**, e o campo "recebida em" para pautas registradas pelo editor.
4. **Rascunho automático do formulário** e **CI** no GitHub Actions.
5. **Calendário editorial:** visão por data de evento, a partir dos dados que já existem.
6. **Embargo e sigilo:** um campo "não divulgar antes de", que fica bem visível para o jornalista.
7. **Detecção de duplicidade** (mesma secretaria, data e local) e **anexos** (fotos, ofícios).
8. **Exportação do relatório** em PDF ou CSV. Hoje há a versão para impressão.
9. **Revogação imediata de sessão** (sessões no banco) e **imagem Docker enxuta** para produção.
10. **Triagem por IA**, como sugerir o tipo, resumir e apontar o que falta. Só depois que o fluxo tiver dados reais suficientes para avaliar se ajuda.
