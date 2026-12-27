# 0141. Apagar o #avisos e o #musica

- Status: aceito
- Data: 2026-12-27
- Substitui em parte: [0059](0059-tipo-do-canal-de-sistema.md) (a trava de remover)
- Relacionado: [0071](0071-alertas-em-canais-do-servidor-dos-devs.md)

## Contexto

Todo servidor nasce com #avisos (`system_kind = 'notices'`, boas-vindas) e #musica (`'maestro'`, mensagens do Maestro).
O ADR 0059 travou editar e remover os dois por `is_system`, e nem o dono conseguia tirá-los da lista. Quem não usa um deles
ficava com um canal parado para sempre.

Os canais de alerta do servidor dos devs (`alert_*`) também são `is_system`, mas o boot os garante: apagado, o canal voltaria.

## Opções consideradas

1. **Só esconder o canal.** Nada se perde, mas pede uma preferência nova por servidor, e quem quer apagar continua sem poder.
2. **Tirar a marca de sistema e deixar tudo como canal comum.** Libera também editar e mudar permissões, e muda regras que
   dependem de `is_system` (mensagem não apagável, tópicos, webhooks).
3. **Liberar só o apagar, só para os dois tipos (escolhida).** Uma condição no backend e a mesma nos apps.

Para as boas-vindas sem o #avisos: mandá-las para o canal principal encheria de avisos o canal de conversa de quem acabou de
dizer que não os quer. Sem o canal, elas param.

## Decisão

- `channel.Service.Delete` aceita canal comum, `notices` e `maestro` (`Channel.removable`). Os `alert_*` e os canais de evento
  continuam recusados. Editar e mudar permissões de canal de sistema continuam travados.
- A permissão é a dos outros canais (Gerenciar canais), e a exclusão entra no registro de auditoria do mesmo jeito.
- **Sem o #avisos:** ninguém recebe boas-vindas, sem erro no log. O aniversário não depende dele: vai para o canal principal
  e, se era o #avisos, para o canal de texto mais antigo.
- **Sem o #musica:** o Maestro responde no canal em que a música foi pedida (no chat do canal de voz, quando o pedido vem da
  atividade de alguém). Se o pedido foi feito no próprio #musica, a música segue e a mensagem não sai.
- **Nada recria o canal.** Os dois só nascem com o servidor; o boot só fixa a lista de comandos nos #musica que existem.
  Também não há como recriá-los pelo app: um canal novo com o mesmo nome é um canal comum. A confirmação diz isso no #avisos,
  o único em que algo deixa de funcionar.
- Nos apps, `lib/channelDeletion` (desktop, com cópia no Android) decide se o item aparece e o que a confirmação avisa.

## Consequências

- Um servidor pode ficar sem nenhum canal de texto. As telas já tratam a lista vazia, e o aniversário não é anunciado.
- App antigo continua sem o item no menu, mas tira o canal da lista quando alguém o apaga (`channel:delete`).
- Se pedirem para trazer o #avisos de volta, falta uma rota que chame `CreateNotices`/`CreateSystem` e um lugar na tela para
  ela. Ficou de fora até alguém precisar.
