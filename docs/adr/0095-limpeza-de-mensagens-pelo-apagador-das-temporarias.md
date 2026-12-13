# 0095. Limpeza do próprio histórico pelo apagador das mensagens temporárias

- Status: aceito
- Data: 2026-12-13

## Contexto

A issue #782 pede uma opção para a pessoa apagar de uma vez as mensagens que enviou, com
alcance escolhível (onde e de quando). Uma conta antiga pode ter dezenas de milhares de
mensagens, e cada exclusão precisa tirar os anexos do disco e avisar as salas em tempo real.
Apagar tudo num comando só segura locks e estoura o tempo da requisição. A recomendação comum
para o Postgres é apagar em lotes pequenos e em segundo plano.

O backend já tem o `message.ExpirySweeper`, que a cada minuto apaga as mensagens com
`expires_at <= now()` em lotes de 500 (até zerar), remove os anexos e publica o
`message_delete` de cada uma.

## Opções consideradas

1. **Marcar as mensagens escolhidas com `expires_at = '1970-01-01'`** (sentinela) (em lotes de 5000) e deixar o
   `ExpirySweeper` apagar. Sem worker novo e sem tabela nova. A limpeza retoma sozinha depois
   de um reinício, porque a marcação fica no banco.
2. **Tabela de pedidos de limpeza + worker dedicado.** Progresso exato e início imediato,
   mas duplica a exclusão em lotes, os anexos e os eventos do apagador.
3. **Apagar na própria requisição.** Estoura o tempo em contas grandes, não tem progresso e
   pode parar no meio.

## Decisão

Opção 1, num domínio próprio (`internal/messagepurge`), que só conta, lista alvos e marca. O
apagamento continua sendo só do `ExpirySweeper`. O progresso é o número de mensagens da pessoa
com `expires_at` = sentinela; o total do pedido fica em memória no serviço. A sentinela
separa a limpeza das temporárias comuns, que nunca vencem em 1970. O apagador não publica
`message_delete` para as marcadas pela limpeza: as salas não recebem uma rajada de eventos, e a
moderação de cada servidor vê uma linha `message.purge` no registro de auditoria, com a
contagem.

## Consequências

- A limpeza começa em até ~1 minuto (o intervalo do apagador), mas as leituras já escondem o
  que está marcado. Quem está com o canal aberto vê as mensagens até recarregar.
- `expires_at` deixa de significar só "mensagem temporária": quer dizer "vai ser apagada a
  partir de". Quem ler a coluna para mostrar o cronômetro das temporárias não vê diferença,
  porque a mensagem marcada some na passada seguinte.
- Depois de um reinício, o "de {total}" pode faltar. Nesse caso o app mostra só quantas faltam.
