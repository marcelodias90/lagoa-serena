# Roteiro da demonstração

Uns **15 minutos** de tela, contando uma história só: uma pauta da Saúde que nasce no celular, passa pela Secom, vira matéria e volta para a secretaria com o link. No caminho aparecem as dores que o cliente contou e o que resolve cada uma.

Os porquês estão no [`DECISOES.md`](../DECISOES.md) e o desenho em [`arquitetura.md`](arquitetura.md). Este roteiro é só o que fazer e o que falar.

## Antes de começar (10 minutos antes)

1. **Suba tudo e recarregue a demo**, para as datas ficarem relativas a hoje e o sino começar cheio:

   ```bash
   docker compose --profile app up -d --build   # http://localhost:8080
   docker compose --profile app restart api        # a subida recria as pautas demo-*
   ```

   Rodando sem Docker: `pnpm --dir apps/api seed:demo` com a API e o front no ar (front em http://localhost:5173).

2. **Abra três navegadores separados.** A sessão fica num cookie, então duas abas do mesmo navegador são a mesma pessoa:

   | Janela                                   | Quem              | Login                                       |
   | ---------------------------------------- | ----------------- | ------------------------------------------- |
   | A: janela anônima, DevTools em "Pixel 7" | Assessor da Saúde | `saude@lagoa.test`                          |
   | B: navegador normal, tela cheia          | Editora           | `editora@secom.test`                        |
   | C: outro navegador (Firefox ou Edge)     | Obras, depois Ana | `obras@lagoa.test`, depois `ana@secom.test` |

   Senha de todos: `senha123`. Deixe as três logadas e a janela A já no tamanho de celular.

3. **Deixe à mão** o texto da pauta nova (seção 2) num bloco de notas, para não digitar ao vivo.

4. **Plano B:** se algo falhar ao vivo, a suíte do Playwright (`pnpm --dir apps/web test:e2e`) faz o mesmo fluxo com quatro sessões em celular. Tenha também capturas de tela de cada passo.

## Mapa do tempo

| #   | Cena                          | Janela | Tempo | Dor que responde                                   |
| --- | ----------------------------- | ------ | ----- | -------------------------------------------------- |
| 1   | O problema em 1 minuto        | (fala) | 1 min | todas                                              |
| 2   | A secretaria envia do celular | A      | 3 min | "chega sem o básico", "perdi a pauta na conversa"  |
| 3   | A fila do editor              | B      | 3 min | "não sei quem cumpre o prazo"                      |
| 4   | Devolver e responder          | B, A   | 2 min | "fico ligando para saber se vai sair"              |
| 5   | Outra secretaria não vê       | C      | 1 min | "ação nossa circulou antes do anúncio"             |
| 6   | O jornalista publica          | C, A   | 2 min | "só sei que a pauta é minha quando o editor chama" |
| 7   | Relatório do mês              | B      | 2 min | "monto o relatório do prefeito na mão"             |
| 8   | O que ficou de fora           | (fala) | 1 min | roadmap                                            |

---

## 1. O problema (1 min, só fala)

> Hoje são cerca de 60 pautas por mês chegando por três grupos de WhatsApp, e-mail, telefone e ofício, e uma planilha que só os editores atualizam. Os acordos de prazo existem só no papel. O sistema é um lugar só para a pauta entrar, andar e ser medida.

## 2. A secretaria envia do celular (janela A, 3 min)

**Mostre primeiro o sino.** Ele tem avisos novos; abra e mostre que a Secom devolveu uma pauta com uma pergunta. Feche: ela volta na cena 4.

**Toque em "Nova pauta"** e preencha um **evento** com data **daqui a 3 dias úteis**:

| Campo         | Valor                                                           |
| ------------- | --------------------------------------------------------------- |
| Tipo          | Evento                                                          |
| Título        | Dia D de vacinação nas escolas                                  |
| Descrição     | Equipes vacinam alunos e funcionários em 20 escolas municipais. |
| Data / hora   | daqui a 3 dias úteis, 09:00                                     |
| Local         | Escola Municipal Rio Claro                                      |
| Porta-voz     | Dra. Helena Souza                                               |
| Telefone      | primeiro `[telefone]`, depois `(31) 98888-7777`                 |
| Justificativa | Ministério antecipou a chegada das doses para esta semana.      |

O que mostrar no caminho:

- **Digite `[telefone]` no telefone** e saia do campo: o erro aparece. "Metade chegava com o texto do modelo. Aqui não passa, e a mesma regra roda no servidor."
- **Escolha a data:** aparece o alerta de **menos de 5 dias úteis** e o campo de justificativa vira obrigatório. "Não bloqueia: urgência real existe. Mas fica registrada e entra no relatório. Quem conta os dias úteis, com feriados, é o servidor."
- **Envie.** Abre a página da pauta com a confirmação, o status e o histórico com o primeiro evento. Ela também está em "Em andamento".

> Fala-chave: o assessor não precisa mais perguntar se chegou. Está aqui, com data e hora.

## 3. A fila do editor (janela B, 3 min)

- **O sino** mostra "Nova pauta enviada por Saúde." no topo. Abra o aviso: vai direto à pauta.
- **Volte para "A decidir".** A fila está ordenada por urgência: a pauta de **Obras sobre a Avenida das Garças** está em vermelho, com o prazo de resposta **estourado**. "Os 2 dias úteis agora são medidos. O editor vê o que está atrasando antes de virar ligação."
- **Abra a "Coleta seletiva muda de dia no bairro Centro"** (Meio Ambiente) e mostre o primeiro item do histórico, "Registrada pela Secom em nome da secretaria.": "Secretaria que ainda manda por WhatsApp: o editor registra em nome dela, e o histórico diz quem registrou. É a transição dos canais." Ela está em "Arquivadas", com o motivo.
- **Abra a pauta nova da Saúde:** "Iniciar análise" e depois **"Aceitar e atribuir" para a Ana**. Os botões que aparecem são só os que o status permite: quem decide é o servidor.

## 4. Devolver e responder (janelas B e A, 2 min)

- **Na janela B, abra a "Inauguração da UBS do bairro Jardim das Águas"** (devolvida, com a pergunta sobre o prefeito). Mostre o selo de prazo **pausado**: "Enquanto a pauta está com a secretaria, o relógio da Secom para. Isso não é um campo: é calculado do histórico, a cada leitura."
- **Toque em "Avisar pelo WhatsApp"**: abre o WhatsApp com a mensagem pronta e o link da pauta. "Os grupos de hoje viram ponte para o sistema, sem integração paga nem aprovação da Meta."
- **Na janela A, abra a mesma pauta** (pelo sino ou pela lista). O formulário de resposta já está aberto. Responda: _"Sim, o prefeito confirmou presença às 10h."_
- **Na janela B, recarregue:** a pauta voltou para "Em análise" e o histórico mostra a pergunta, a pausa e a resposta.

## 5. Outra secretaria não vê (janela C, 1 min)

- Logado como **Obras**: a lista só tem pautas de Obras.
- **Cole na barra o endereço da pauta da Saúde** (copie da janela A, ex.: `/pautas/demo-04`): "Pauta não encontrada".
- "Não é o front escondendo: a API responde 404, e não 403, para nem revelar que a pauta existe. Toda consulta passa por um único filtro, inclusive o relatório e o sino. Tirei esse filtro de propósito para testar: os testes quebram."

## 6. O jornalista publica (janela C, depois A, 2 min)

- **Saia e entre como `ana@secom.test`.** O sino diz "Uma pauta foi atribuída a você." Em "A produzir" está a pauta da vacinação, com tudo reunido: descrição, data, local, porta-voz com telefone e a justificativa de urgência.
- **"Marcar como publicada"** com o link `https://lagoaserena.gov.br/noticias/dia-d-vacinacao`.
- **Na janela A (Saúde):** o sino avisa da publicação, e a pauta mostra o **link da matéria**. "Era o pedido da Saúde: saber se saiu e onde."

## 7. Relatório do mês (janela B, 2 min)

- **Menu "Relatório".** No topo: quantas pautas, a taxa de resposta no prazo e a taxa de eventos com 5 dias úteis de antecedência.
- **A tabela** tem as 12 secretarias, mesmo as zeradas. A pauta que acabamos de enviar entra como **fora da antecedência**.
- **Volte um mês** pela seta: o relatório de qualquer mês sai do mesmo histórico, com a mesma conta do detalhe da pauta. Nunca diverge.
- **"Imprimir"**: "É o relatório do prefeito, que hoje é montado à mão. Saiu de graça porque o fluxo é registrado."

## 8. O que ficou de fora (1 min, só fala)

> Cortei de propósito, para entregar o núcleo inteiro e testado: integração oficial com WhatsApp e e-mail, notificações fora do sistema, detecção de duplicidade, calendário editorial, anexos, PDF e triagem por IA. O caminho está preparado: a regra de quem é avisado de quê já existe e é a mesma que o e-mail e o WhatsApp vão usar.

Se houver tempo, abra o [`arquitetura.md`](arquitetura.md) e mostre o fluxo de status com as cores do relógio.

---

## Perguntas prováveis e onde está a resposta

| Pergunta                                        | Resposta curta                                                                                            | Detalhe               |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------- |
| Por que monolito e não microsserviços?          | 60 pautas por mês, um time pequeno. Os módulos já têm fronteiras; separar depois é possível, se precisar. | DECISOES 3.1          |
| Por que o SLA sai dos eventos?                  | Não há campo para editar nem para dessincronizar. Pausas e retomadas ficam auditáveis.                    | DECISOES 3.3          |
| Como garante que uma secretaria não vê a outra? | Filtro único no servidor, 404, testes de mutação.                                                         | DECISOES 3.5          |
| E a pauta fora dos 5 dias úteis?                | Entra com justificativa obrigatória e é contada no relatório.                                             | DECISOES 2.2          |
| Dois editores decidindo a mesma pauta?          | Trava otimista: o segundo recebe 409 e vê o estado novo.                                                  | DECISOES 3.6          |
| Como chega no WhatsApp e no e-mail?             | Os avisos já existem; falta o canal de entrega. Estimativa e bibliotecas no roadmap.                      | DECISOES 3.8, 3.9 e 9 |
| E se crescer?                                   | O contador de login iria para o Redis; o resto aguenta muito mais que o volume atual.                     | DECISOES 8 e 9        |
| O que testou?                                   | Só onde há risco: dias úteis, SLA com pausa, visibilidade, transições, mais o fluxo no celular.           | DECISOES 6            |
