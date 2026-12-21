# 0116. Agendar mensagem e lembrete com um varredor só, no Postgres, e o id da mensagem decidido antes

- Status: aceito
- Data: 2026-12-21

## Contexto

A pessoa quer escrever agora e enviar depois, e quer ser lembrada de uma mensagem mais
tarde. Nos dois casos algo acontece numa hora marcada, com o app dela possivelmente
fechado. O que pesa:

- o servidor reinicia a cada deploy: nada pode se perder nem sair duas vezes;
- na hora do envio valem as regras de **agora** (permissão, bloqueio, modo lento), não as
  da hora em que a pessoa agendou;
- a VPS é pequena: nenhum serviço novo e consulta barata;
- só a própria pessoa pode saber do que ela agendou.

## Opções consideradas

1. **Tabela no Postgres + varredor no backend, com reserva** (`FOR UPDATE SKIP LOCKED` e
   prazo da reserva). É o que os eventos do servidor já fazem. Tem um buraco conhecido: a
   fila garante que a tarefa roda de novo, mas não desfaz o que já saiu, então quem executa
   precisa ser idempotente.
2. **`time.AfterFunc` em memória, recarregado no boot.** Preciso no segundo, mas o estado
   mora no processo: um envio interrompido no meio não deixa rastro.
3. **Fila ou agendador externo** (Redis, pg_cron, River). Resolve mais do que precisamos e
   traz serviço ou dependência nova.
4. **O app envia na hora.** Não funciona com o app fechado.

## Decisão

Opção 1, no domínio novo `internal/agenda`, com **um varredor** (a cada 10 s) para as duas
partes.

- **Não duplica:** a mensagem nasce com o mesmo id da linha agendada. Reserva (`sending` +
  `claimed_at`), envio e exclusão da linha são passos separados; se o servidor cai no meio,
  a reserva vence em 2 minutos e a rodada seguinte primeiro procura uma mensagem com
  aquele id. Achou: só apaga a linha. Não achou: envia. A chave primária de `messages`
  cobre o resto. O id vai pelo contexto (`message.WithMessageID`), como uma chave de
  idempotência do pedido, para não acrescentar parâmetro a toda a cadeia de criação.
- **Mesmo caminho da mensagem normal:** `message.RoomSender` confere o acesso com a regra
  de encaminhar (`ForwardRooms`), roda comando (`/play`) e chama o mesmo
  `CreateChannelMessageWithRoles`/`CreateConversationMessage` do POST.
- **Falha definitiva × passageira:** recusa conhecida (sem permissão, canal apagado, modo
  lento…) marca `failed` com o motivo e avisa a pessoa. Erro desconhecido (banco) deixa a
  reserva vencer e tenta de novo, até 1 hora depois do horário. As conferências de acesso
  respondem "sem permissão" também quando a leitura no banco falha; por isso a recusa só
  vale se uma segunda conferência der o mesmo motivo.
- **Conta suspensa não envia.** No POST quem barra é a sessão; o varredor não passa por ela,
  então a reserva pula quem está com `suspended_at`.
- **Texto sobrevive à sala:** `channel_id` e `conversation_id` não têm chave estrangeira.
- **Lembrete guarda a referência**, como as favoritas (ADR 0061), e usa a mesma leitura
  delas, que esconde o conteúdo de sala que a pessoa não lê mais. A chave da mensagem é
  `ON DELETE SET NULL`: o aviso ainda chega e diz que ela foi apagada.
- **Tópico e post são canais** (ADR 0115): agendar neles não tem código próprio. O fechado
  pela moderação recusa, o arquivado reabre, e o canal de fórum não aceita agendamento. O
  lembrete leva o canal pai (`topic_parent_id`) para o app abrir o tópico.
- **Não perturbe adia, não apaga:** o aviso para o celular só é reservado quando a pessoa
  não está em Não perturbe. No app, o que não foi visto fica contado no atalho Favoritas.
- **Anexo fica de fora.** Upload que não vira mensagem é apagado em 24 horas
  (`message.PendingTTL`), e o agendamento vai até 30 dias. Segurar os arquivos exigiria
  abrir exceção na limpeza e deixaria até 250 arquivos parados por pessoa no disco da VPS.
  Com anexo no campo, o botão de agendar diz por que está desligado.

## Consequências

- O envio pode atrasar até 10 s em relação ao horário marcado.
- Queda entre gravar a mensagem e publicá-la: ela existe, mas só aparece para quem abrir a
  conversa de novo. Preferimos isso a publicar duas vezes.
- O texto agendado fica no banco até sair. O que falhou e o lembrete visto somem 30 dias
  depois de vistos (90 dias, se a pessoa nunca abrir).
- Se o servidor cai depois de gravar a mensagem e alguém a apaga antes de a reserva vencer
  (2 minutos), ela sai de novo: não sobra id para achar.
- Regra nova de quem pode escrever num canal tem que entrar em `ForwardRooms.CanSend` (ou no
  service), não só no handler do POST: a agendada e o encaminhar não passam pelo handler.
- Comando agendado interrompido no meio pode rodar de novo: comando não tem id.

## Fontes

- Encore, "Postgres job queue with SKIP LOCKED": https://encore.dev/articles/postgres-job-queue-skip-locked
- Level Up Coding, "Postgres as a queue": https://levelup.gitconnected.com/postgres-as-a-queue-you-probably-dont-need-rabbitmq-yet-7c2812f32bdf
