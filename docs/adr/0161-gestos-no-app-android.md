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

## Fontes

- Discord, "Improving our Mobile Experience" (Swipe to Reply; membros ao tocar no nome do canal):
  https://discord.com/blog/improving-our-mobile-experience
- Código do `react-native-gesture-handler` 3.3 (`RNGestureHandlerRootHelper.kt`, `GestureHandlerOrchestrator.kt`)
