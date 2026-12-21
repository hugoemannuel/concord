# 0121. Tratar a chamada em grupo como sala com toque por pessoa, num tipo próprio

- Status: aceito
- Data: 2026-12-21

## Contexto

Só a DM de duas pessoas ligava. O grupo (até 25) precisa ligar como no Discord: toca para
todos, cada um atende ou recusa por si, quem ligou não cai se ninguém atender, qualquer
participante entra depois e a chamada acaba quando o último sai.

A chamada de DM guarda **um** chamado (`inviteeID`): recusar ou não atender encerra tudo. A de
canal é uma sala: entra-se e sai-se, sem toque. As duas dividem o mesmo estado em memória
(`call.Service`, um mutex, um processo) e a mesma mídia (sala do LiveKit com o id da chamada).

**O que os apps já publicados fazem** (lido no código da `develop`, igual ao da `main`):

| Recebem | Desktop e web | Android |
|---|---|---|
| `call:invite` com `type` diferente de `dm` | ignoram | ignora |
| `call:invite` `type: dm` de um grupo | tocam como DM de quem ligou; ao atender, **qualquer** saída (`call:left`) encerra a chamada para eles | igual |
| `call:decline` | derruba a chamada de quem ligou | igual |
| `call:busy`, e `call:error` sem `call_id` | derrubam a chamada atual, seja qual for | `call:busy` derruba; `call:error` só avisa |
| evento `call:*` desconhecido | ignoram | ignora |
| push `type: call_invite` | não há | busca `/calls/active?scope=dm` e, se ainda toca, mostra a tela de atender como DM |
| push `type: dm`, `conversation_type: group` | não há | abre a conversa do grupo |

## Opções consideradas

1. **Estender o tipo `dm`** (lista de chamados no lugar de um). Sem migration, mas o app antigo
   tocaria e trataria o grupo como DM: chamada da pessoa errada e queda quando alguém sai. E
   cada regra da DM ("o outro saiu, acabou") ganharia uma exceção.
2. **Tratar como sala de voz** (canal sem servidor). Reaproveita entrar, sair, limite e lista,
   mas `channel` exige servidor e canal no banco, nas permissões e no app, e não tem toque.
3. **Tipo novo `group`**: por dentro é sala, com o mesmo `seatLocked`/`finishJoin`/`Leave` do
   canal, e o toque é um estado à parte, por pessoa. **Escolhida.**

É o desenho do MatrixRTC (a sessão existe na sala; o `ring` é um aviso à parte, com alvos e
validade, e o aparelho de quem já está na sessão não toca) e o do Stream (`ring` por membro
sobre uma chamada que existe sozinha).

## Decisão

- **`calls.type = 'group'`** com `conversation_id` (a migration só alarga dois `CHECK`). No
  código, `call.Groups` (`group*.go`): um tipo com as próprias dependências, sobre o mesmo mutex
  do `Service`. Procurar, criar e ocupar o lugar são um passo só: duas pessoas ligando juntas
  caem na mesma chamada.
- **Toque por pessoa**, só em memória. Atender e recusar param só o dela; 45 s sem resposta, para
  sozinho. A chamada fica `ringing` até o primeiro atender ou até ninguém mais estar tocando;
  aí é `active`, com quem estiver dentro. Não tocam: *Não perturbe*, quem não tem como ser
  avisado e quem outra chamada já está chamando.
- **Bloqueio**: quem bloqueou quem liga não recebe o toque, e só ela sabe. Para os outros aparece
  como quem não atende. Pode entrar (a regra do grupo para mensagens já é essa: bloqueio não
  separa ninguém do grupo). O toque mudo tem conta própria no limite e não ocupa o lugar do de
  outra pessoa: quem foi bloqueado não cala o grupo para quem o bloqueou.
- **Quem está fora** acompanha por `call:group`, com o estado inteiro (ids de quem está dentro e
  de quem toca), enviado a cada participante do grupo a cada mudança, e por
  `GET /calls/groups` ao abrir e ao reconectar. Estado inteiro, e não diferença: evento perdido
  se conserta no seguinte. Um aviso por vez (`pubMu`), para o último ser sempre o mais novo.
- **Toque** é `call:invite` com `type: group` e o nome e o ícone do grupo. O push vai como
  `type: dm` + `conversation_type: group` + `call_id`: o Android antigo abre a conversa; o novo
  reconhece a chamada.
- **Rotas**: `POST /calls` (`type: group`) liga ou entra na que existe; `POST /calls/:id/accept`
  atende ou entra depois (com `?rejoin=1`, o app volta sozinho de uma queda: 409 se a pessoa foi
  para outra chamada em outro aparelho, em vez de tirá-la de lá); `POST /calls/:id/ring` chama de novo; `DELETE /calls/:id` só tira quem
  pediu. `call:accept` e `call:decline` pelo WebSocket também valem.
- **Sair do grupo** (ou ser removido) tira da chamada e da mídia na hora, por um gancho das
  conversas. Entrar confere de novo a participação depois de ocupar o lugar, para a remoção que
  chegou no meio. Conta excluída sai de qualquer chamada.
- **Toque que não para**: o convite sai sob o mesmo `pubMu` dos avisos e só para quem ainda está
  sendo chamado, e os apps têm limite próprio de 60 s.
- **Reinício**: volta com quem estava dentro (até só quem ligou) e sem tocar para ninguém.
- **Limite de toques** (não havia, nem na DM): 5 a cada 10 min por conversa e pessoa chamada, no
  `platform/ratelimit`. Atender zera para os dois. Na DM, passar do limite recusa a ligação (429) antes de
  tirar quem liga da chamada em que está; no grupo, a chamada abre e só não toca para ela.

Dois consertos no caminho valem para todas: quem entra na hora em que o último sai não cai numa
chamada já encerrada (`endIfEmpty`), e `Accept` só atende DM (com o id em mãos, dava para entrar
numa chamada de canal sem passar pela permissão).

## Consequências

- Maestro, moderação, cargos, tranca e mesa de áudio dependem de servidor e ficam de fora, como
  na DM.
- App antigo no grupo: não toca e não mostra a chamada; continua usando a conversa.
- Uma mudança manda até 25 eventos pequenos (só ids) e lê os participantes uma vez no banco.
- Num rollback do binário, a chamada em grupo em andamento volta e acaba quando saírem dela; o
  código antigo não a mostra nem deixa entrar.
- Não há mensagem de chamada na conversa ("Fulano ligou"): a DM também não tem.
- A conta de quem abriu a chamada, se excluída, leva junto a linha dela no banco (`ON DELETE
  CASCADE`, já era assim na DM e no canal): a chamada segue na memória, mas não volta de um
  reinício.

## Fontes

- [MSC4075: MatrixRTC call notify](https://git.sudo.is/matrix/matrix-doc/src/branch/toger5/matrixrtc-call-ringing/proposals/4075-call-notify-event.md)
- [Stream Video: ringing calls](https://getstream.io/video/docs/javascript/advanced/ringing-calls/)
- [ADR 0018: presença na mídia](0018-presenca-na-midia.md) e
  [ADR 0111: vaga no mesmo mutex](0111-limite-na-voz-e-canal-18.md)
