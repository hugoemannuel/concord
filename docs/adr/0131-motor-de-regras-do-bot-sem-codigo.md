# 0131. Rodar o bot sem código com regras gatilho, condição e ação em memória, e a agenda reservada no Postgres

- Status: aceito
- Data: 2026-12-24
- Relacionado: [0116](0116-agendar-mensagem-e-lembrete.md) (varredor), [0126](0126-api-publica-bots-e-gateway.md) (barramento), [0129](0129-comandos-e-interacoes-dos-bots.md) (interações)

## Contexto

Quem não programa precisa de um bot que dê boas-vindas, responda e dê cargos. Quem roda é a Salinha. Forças:

- a VPS é pequena e o mesmo processo cuida do chat: uma regra não pode pesar em cada mensagem nem travar as outras;
- as regras são escritas por uma pessoa **ou por uma IA**, então o erro precisa dizer onde está e como corrigir;
- o bot age com as permissões dele, nunca com as de quem escreveu a regra, e bot não dispara bot;
- uma regra de horário não pode sair duas vezes quando o servidor reinicia.

## Opções consideradas

**Como descrever o que o bot faz**

1. Uma linguagem de script pequena (Lua, expressões). Faz tudo, mas é código de fora rodando aqui, com dependência nova, e
   não dá para mostrar em frases.
2. Blocos ligados num grafo (Node-RED, n8n). Flexível, mas ruim em 360 px e difícil de validar.
3. **Gatilho, condições e ações numa lista (escolhida).** É o modelo do Home Assistant e do AutoMod do Discord: cabe numa
   frase ("Quando alguém entrar → mande uma mensagem em #geral"), valida campo a campo e as IAs já o conhecem.

**Onde ficam as regras na hora de decidir**

1. Consultar o banco a cada evento. Simples, mas é uma consulta por mensagem do app inteiro.
2. **Regras ligadas em memória, por bot e gatilho (escolhida).** O banco é a fonte; salvar troca o que está na memória, e
   uma releitura a cada 10 minutos cobre o que se perder (dono suspenso que voltou).

**Como não repetir a regra de horário**

1. Um timer por regra na memória. Perde o que venceu com o servidor fora e recalcula tudo no boot.
2. Rodar e depois marcar. Se o processo cai no meio, a mensagem sai de novo.
3. **Reservar antes de rodar (escolhida).** Um laço só busca as vencidas pelo índice de `next_run_at` com `FOR UPDATE SKIP
   LOCKED`, grava o próximo horário e só então roda. Cair no meio perde uma vez; nunca repete.

## Decisão

- `internal/botrules` tem o modelo, a leitura e validação (`parse_*.go`, com o leitor de `richmessage`), as variáveis, o
  motor e a agenda. O motor assina o `botevent` e implementa `interaction.Engine`.
- As mensagens saem pelo `message.RichSender`, os cargos pelo `role.Service` e a reação pelo `message.Service`, sempre com o
  id do bot como autor: nenhuma regra de permissão é repetida nem contornada.
- Os eventos vão para uma fila por servidor em poucas goroutines: uma regra lenta atrasa só quem divide a fila com ela.
- As ações rodam na ordem, com a resposta por último ("Cargo dado!" só sai se o cargo foi dado). A primeira que falha encerra a regra. Se a culpa é da regra (canal apagado, falta de permissão), o motivo em
  português fica nela; se é da pessoa (DM fechada), não.
- O esquema JSON é um arquivo do pacote, servido sem login. Um teste passa os mesmos exemplos no esquema e no validador e
  exige a mesma resposta.
- Só ficam em memória as regras de bots que estão em algum servidor. Cada bot tem até 10 regras de horário.
- Limites em memória: 60 ações por minuto por bot e servidor, espera entre usos por regra e 5 DMs por minuto por pessoa.

## Consequências

- Boas: um evento que nenhuma regra quer não custa consulta; a IA se corrige com a resposta do validador.
- Ruins: reiniciar zera as esperas entre usos. Atraso de mais de 15 minutos pula o horário fixo do dia, em vez de mandar o
  lembrete das 9h às 15h.
- Não há "se/senão" nem laço. Quem precisar disso faz um bot com código.

## Fontes

- [Home Assistant: Understanding automations](https://www.home-assistant.io/docs/automation/basics/) (gatilho, condição e ação).
- [Discord: Auto Moderation](https://docs.discord.com/developers/resources/auto-moderation) (`trigger_type`, `trigger_metadata`, `actions`).
- [Prisma: Postgres already has SKIP LOCKED](https://www.prisma.io/blog/you-dont-need-a-job-queue-postgres-already-has-skip-locked)
  e [Encore: Postgres job queue](https://encore.dev/articles/postgres-job-queue-skip-locked) (reserva e o que acontece se o processo cai).
