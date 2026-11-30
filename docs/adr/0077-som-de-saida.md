# 0077. Som de saída no perfil, no mesmo caminho do som de entrada

- Status: aceito
- Data: 2026-11-27

## Contexto

Issue #632 (proposta da comunidade, 6 votos): cada pessoa escolhe um áudio que
toca para quem continua na sala de voz quando ela sai, no lugar do som padrão
de "alguém saiu" (`userLeave`). É o espelho do som de entrada (ADR 0002), que
já tem coluna em `users`, upload cru com limites (`media.SaveAudio`, ADR 0035),
URL com UUID servida sem token, ouvinte do WS no cliente e prévia nas
configurações de perfil.

Forças:

- Quem fica na call precisa saber o som **na hora** do `call:left`. Todos os
  caminhos de saída (sair, cair, ser expulso, movido, trocar de call, canal
  fechado, castigo) passam por `call.Service.Leave`, que já manda o `UserInfo`
  de quem saiu no evento.
- Quem ouve decide, como na entrada: ensurdecido, pessoa silenciada localmente
  ou mesa de áudio no zero tocam o padrão; arquivo que falha também.
- Restrições do repo: nada de método novo em `call/service.go`, nada de campo
  em `callStore`, CRAP ≤ 15 e sem copiar o som de entrada inteiro.

## Opções consideradas

1. **Um som só para entrada e saída** (o mesmo clipe nos dois eventos). Zero
   código novo no backend, mas a issue pede um áudio de saída próprio, e o
   mesmo clipe nos dois sentidos confunde quem ouve (entrou ou saiu?).
2. **Tabela `user_call_sounds (user_id, kind, url)`** com os dois sons. Escala
   para mais tipos, mas a chamada teria de consultar outra tabela a cada
   entrada e saída e o padrão do perfil (coluna em `users`, `swapMedia`) seria
   abandonado por um caso de dois tipos.
3. **Coluna `users.exit_sound_url` e o código do som de entrada generalizado
   por tipo** (`SoundKind` no backend, `ProfileSoundKind` no cliente: pasta,
   rota, caminho da URL e evento da call). O `UserInfo` ganha o campo e o
   `call:left` passa a levar a URL de graça, como o `call:joined` leva a de
   entrada.

Bots do Discord que tocam um som por pessoa (ex.: sadbot) e os pedidos na
comunidade do Discord por "join/leave sound" próprio mostram o mesmo modelo:
um clipe por pessoa e por evento, tocado para quem está na sala.

## Decisão

Opção 3. Backend: migration `000223_user_exit_sound`, `ExitSound`
(`uploads/profile/exit-sounds`, `POST/DELETE /users/me/exit-sound`,
`GET /exit-sounds/:id`), mesmo handler do som de entrada (`SoundHandler`), mesmos
limites (até 5 s e 2 MB, tipos pelo `media.Sniff`, duração medida pelo app),
teto de upload no `bodylimit` e o arquivo apagado na exclusão de conta
(`accountdeletion.KindExit`).

Cliente: `call/lib/entranceSound*` virou `call/lib/profileSound*`, com o tipo
do som; o mesmo ouvinte do WS (`onWsEvent`) toca o som de entrada no
`call:joined` e o de saída no `call:left` (padrão `userLeave`). O `callStore`
só perde o `playSound('userLeave')`. O `endCall` toca o meu som de saída em
call de canal (`playOwnLeaveSound`), no lugar do "leave"; na DM segue o
"leave" de sempre. API, regras do arquivo, store, componente e modal do perfil
são os do som de entrada, com o tipo como parâmetro.

## Consequências

- O que cada caminho toca: quem fica ouve o som de saída de quem saiu, caiu,
  foi expulso, movido de canal, trocou de call, levou castigo ou saiu porque o
  canal fechou (todos chegam como `call:left`). Quem sai pelo botão, por trocar
  de canal, por sair da conta, pela atualização do app ou por ser desconectado
  por um moderador (o LiveKit avisa e o app chama o `endCall`) ouve o próprio
  som de saída, no lugar do "leave" que já tocava. Quem cai não ouve nada (como
  antes); quem é movido não ouve som de saída (também não ouvia o "leave") e
  ouve o próprio som de entrada no canal novo.
- Trocar de canal toca o meu som de saída e logo depois o de entrada; com dois
  clipes longos eles se sobrepõem (como o "leave" e o "join" já se sobrepunham).
- Canal fechado com várias pessoas: cada expulsão é um `call:left`, então quem
  ainda está ouve vários sons de saída juntos (antes eram vários "alguém saiu").
- Como o de entrada, o som de saída é da pessoa: fica fora dos perfis salvos
  (ADR 0011) e do perfil por servidor (ADR 0051).
- Pendência: o app Android (`mobile/`) não toca som de entrada nem de saída;
  quando ganhar o de entrada, o de saída vem junto pelo mesmo `call:left`.
- Pendência: `site/privacidade.html` (dados do perfil e o que a exclusão
  apaga) cita só o som de entrada; o texto legal precisa de revisão humana.
- A mensagem do 400 do backend ficou genérica ("o som precisa ter…"); o app
  mostra a própria mensagem, com o nome do som.

## Fontes

- [Discord: Soundboard FAQ (entrance sounds, volume da mesa)](https://support.discord.com/hc/articles/12612888127767)
- [Comunidade do Discord: "Custom user join / leave sound to voice channel"](https://support.discord.com/hc/en-us/community/posts/360049330474-Custom-user-join-leave-sound-to-voice-channel)
- [Comunidade do Discord: "Adding a custom tone when joining/leaving voice channels"](https://support.discord.com/hc/en-us/community/posts/360051528694-Adding-a-custom-tone-when-joining-leaving-voice-channels)
- [sadbot: bot do Discord que toca um som por pessoa na entrada](https://www.github.com/colecrouter/sadbot-bot)
- ADR 0002 (som de entrada) e ADR 0035 (`platform/media/audio.go`).
