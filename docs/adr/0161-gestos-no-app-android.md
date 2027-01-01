# 0161. Gestos no app Android: arrastar para responder e para voltar

- Status: aceito
- Data: 2026-12-30

## Contexto

O [ADR 0007](0007-navegacao-mobile-uma-coluna.md) deixou os gestos para depois. No app Android, responder
pedia segurar a mensagem e escolher no menu, e sair do chat pedia o botão do topo. Quem vem do Discord espera
arrastar a mensagem da direita para a esquerda para responder.

O `react-native-gesture-handler` e o Reanimated já são dependências do app.

## Opções consideradas

1. **`ReanimatedSwipeable`** (pronto na biblioteca). Contras: foi feito para revelar botões e ficar aberto;
   aqui o conteúdo volta sozinho e a ação sai ao soltar.
2. **Um gesto só na lista**, descobrindo a mensagem embaixo do dedo. Prós: um detector só. Contras: a lista é
   invertida e tem linhas de altura variável; achar a linha pediria medir todas.
3. **Um componente pequeno em volta do conteúdo** (`shared/ui/SwipeAction`), usado em cada mensagem (esquerda)
   e no histórico inteiro (direita).

## Decisão

Opção 3. A conta (quanto anda, quando vale) fica em `shared/lib/swipeAction.ts`.

- **Esquerda na mensagem responde**, só onde a pessoa pode escrever. **Direita no histórico volta** para a lista.
  Cada gesto desiste assim que o dedo vai para o outro lado, então os dois convivem.
- O campo de mensagem fica fora: nele, arrastar para o lado já cancela a gravação de áudio.
- Usa o construtor `Gesture.Pan()`, e não o `usePanGesture`: no Android só os gestos do construtor são
  cancelados quando algo nativo toma o dedo (a rolagem da lista, a barra do áudio).
- O bloco de código que tem o que rolar usa `shared/ui/SideScroll`: ele pega o arrasto horizontal com 6 dp, antes dos
  18 dp da mensagem. Só a rolagem nativa não basta: no emulador, arrastar devagar respondia em vez de rolar.
- **Dois toques** na câmera ou na transmissão abrem em tela cheia. **Tocar no nome do canal** abre os membros.

Dois toques para reagir ficou de fora: o Discord não documenta esse gesto, e ele reagiria sem querer.

## Consequências

- Todo gesto é um atalho: a mesma ação continua num botão ou no menu, que é o caminho do leitor de tela.
- Com a câmera ligada, o toque simples no quadro espera 260 ms para saber se vem o segundo.
- O app web no celular não mudou: arrastar para a direita já volta para a lista; responder arrastando fica para
  depois.

## Emenda (2026-12-31): a chamada e os membros (#1038)

Faltavam, do pedido da comunidade, minimizar a chamada arrastando, continuar nela dentro de outros chats e abrir os
membros com um gesto.

- **A tela da chamada se arrasta** (`features/call/components/CallSwipe`): para baixo minimiza, para a direita vai para a
  lista (`dismissTo('/')`) e para a esquerda abre o chat do canal de voz. Só pelo topo e pela grade de pessoas: a live, o
  som dela, o "Segure para falar" e a barra de baixo ficam de fora. Quando a grade rola, para baixo é da rolagem.
- **`CallDock`**, no layout do app: a `CallBar` do início aparece no topo das outras telas durante a chamada. É uma faixa
  no fluxo, e não uma janelinha solta: não cobre mensagem nem campo, e convive com a miniatura da live.
- **Esquerda no topo do chat abre os membros** (ou o perfil, na DM). Na mensagem esse lado já é responder, e a borda da tela
  é do voltar do Android; o topo não rola nem responde.
- **O fórum** também volta com o arrasto para a direita; as etiquetas dele usam o `SideScroll`.
- O gesto em si saiu da `SwipeAction` para `shared/hooks/usePull`, que os dois usam.

## Emenda (2026-12-31): os gestos no resto do app

O dono pediu os gestos no app inteiro. A varredura das telas de `mobile/app/(app)` mostrou o que já respondia ao dedo e o
que não.

**Já estava pronto e ficou como está:** o visualizador de imagem (pinça, dois toques no ponto, arrastar ampliada, trocar de
imagem para o lado, fechar para cima ou para baixo) e a transmissão em tela cheia, que usa o mesmo `useZoomGestures`.

**O que mudou:**

- **Voltar de qualquer ponto** (`shared/ui/ScreenShell`): toda tela do app se arrasta para a direita para voltar. As que não
  (o chat, a chamada, a tela cheia, a página de um plugin, o pedido de autorização, a entrada) estão em
  `shared/lib/swipeBack.ts`, com o motivo. O fórum deixou de ter o gesto próprio.
- **O gesto passa por quem segura o voltar.** `useBackPress` inscreve a tela no botão do Android e no gesto de uma vez só; o
  `UnsavedGuard`, o editor de permissões e as telas de bot já usavam o primeiro e ganharam o segundo. Com o voltar mais fácil,
  a proposta e o comentário com texto passaram a perguntar antes de sair.
- **Quem rola para o lado fica com o dedo:** toda faixa horizontal das telas acima usa o `SideScroll`, que agora também serve à
  `FlatList`. É a mesma saída do Discord, que deixa as áreas de dentro dizerem onde o painel não responde. Parada na ponta
  esquerda, a faixa passa o arrasto para a direita à tela (`SwipeAroundContext`): é como se volta do quadro de propostas.
- **Réguas, volume e cores** ficam dentro do `SideClaim`. O `true` do `onResponderGrant` passa pelo JavaScript e chega tarde num
  puxão rápido; o `SideClaim` resolve na thread de toque, sem tirar o dedo do controle.
- **Marcar como lida arrastando a linha** para a esquerda (`DmRow` e canais), só com mensagem nova; sem nada novo, o arrasto não
  age nem vale como toque (no emulador, ele abria a conversa). A DM e o grupo ganharam
  "Marcar como lida" no menu; no canal já havia.
- **Puxar para atualizar** também no fórum, no rank, nas novidades, nas favoritas, nos lembretes, nas agendadas e na partida.
- **Avisos saem arrastando** (`shared/ui/SwipeAway`): o toast e o de badge nova.
- **A miniatura da transmissão** sai da tela por um dos lados e para de assistir, como o X dela; a chamada segue. Solta em
  qualquer outro ponto, ela fica inteira na tela: antes dava para perdê-la fora.
- **Arrastar a conversa para baixo fecha o teclado**, só nesse sentido. O `keyboardDismissMode="on-drag"`, que fecha nos dois,
  ficou para as listas com busca.

### Opções descartadas

- **Gesto nativo do `react-native-screens`** (`fullScreenGestureEnabled`): só existe no iOS. No Android o sistema dá o voltar
  pela borda, que continua valendo: quando ele assume, o gesto da tela é cancelado.
- **Silenciar ou "Fechar DM" ao arrastar a conversa:** fechar tira a conversa da lista, e sem querer parece que ela sumiu. O
  Telegram deixa a pessoa escolher entre arquivar, silenciar, apagar, fixar e marcar como lida; ficamos com a que não tira nada
  do lugar, sem uma opção a mais nas Configurações.
- **Arrastar para recusar a chamada que toca** e **dois toques para reagir:** fazem sem querer o que não dá para desfazer.

### Conferido no emulador (Android 16, 31/12/2026)

Voltar de perfil, configurações, propostas e novidades; desistir no meio; régua e seletor de cor devagar e num puxão; trocar de
coluna e voltar da primeira; rascunho que pergunta; conversa marcada como lida; aviso jogado para fora; teclado que fecha; puxar
as novidades; código que rola e mensagem que responde; imagem que troca e fecha; a borda do Android, que volta uma vez só. Não
conferido: a miniatura da transmissão (precisa de uma chamada), pinça e dois toques, e a vibração.

### Consequências

- Componente novo que rola para o lado numa tela comum precisa do `SideScroll`. Controle que se arrasta com o toque do React
  Native precisa do `SideClaim` e de devolver `true` no `onResponderGrant` (o microfone do comentário, que se segura antes de
  arrastar, só do segundo).
- Rota nova volta com o dedo sem ninguém pedir. Se ela tiver gesto horizontal próprio, entra em `NO_SWIPE_BACK`.
- As animações seguem "Remover animações" do Android (padrão do Reanimated); o conteúdo continua acompanhando o dedo.

## Fontes

- Discord, "Improving our Mobile Experience" (Swipe to Reply; membros ao tocar no nome do canal):
  https://discord.com/blog/improving-our-mobile-experience
- Código do `react-native-gesture-handler` 3.3 (`RNGestureHandlerRootHelper.kt`, `GestureHandlerOrchestrator.kt`)
- Discord, "How Discord Made Android In-App Navigation Easier" (painéis que respondem na tela quase toda e as áreas de dentro que
  ficam de fora): https://discord.com/blog/how-discord-made-android-in-app-navigation-easier
- Telegram no Android, escolher o que o arrasto na lista de conversas faz:
  https://www.androidcentral.com/how-customize-chat-list-swipe-gestures-telegram
- WhatsApp, arrastar para responder no Android: https://wabetainfo.com/whatsapp-beta-for-android-2-18-282-whats-new/
- Android, "Ensure compatibility with gesture navigation" (o voltar da borda): https://developer.android.com/training/gestures/gesturenav
- Android, janela de vídeo em miniatura (arrastar e guardar na lateral): https://developer.android.com/develop/ui/views/picture-in-picture
- Material Components, Snackbar (arrastar para fora):
  https://github.com/material-components/material-components-android/blob/master/docs/components/Snackbar.md
