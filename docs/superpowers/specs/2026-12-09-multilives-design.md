# Multilives: várias lives na call (desktop e web)

Protótipo aprovado: canvas de design da proposta
(https://claude.ai/artifact/QfWJQ6UmiVvHg7FHwi3BwD).

## Objetivo

Com várias lives na call, a pessoa escolhe quais ficam na tela dela. Hoje, fechar
uma live (X) só para de baixar o vídeo: o bloco continua no mosaico como o card
"Assistir transmissão", do mesmo tamanho. Com 3 lives não dá para ver só 2.

## Decisões (com o porquê)

1. **No palco só ficam as lives que estou assistindo** (e as câmeras). As que não
   assisto viram cartões pequenos na faixa de baixo, com o botão "Assistir
   transmissão". Se não assisto nenhuma (e não há câmera), elas continuam grandes
   no palco, como hoje. Por quê: é a causa raiz da queixa.
2. **Barra do palco** (só com alguma live): `Grade | Foco`, `Lives N/M` e
   `Sem vídeo`. Grade = sem foco; Foco = foca a live em foco ou a primeira
   assistida. Fica à esquerda (a direita é do convite e do chat do canal).
3. **Painel "Lives na call"**: uma linha por live dos outros, com chave
   (assistir / tirar da tela), volume e "Só esta". Ligar pela chave não muda o
   foco (diferente do botão "Assistir transmissão", que foca).
4. **"Só esta"** (som solo, ideia do YouTube Multiview): só a live escolhida toca
   som; as outras ficam mudas até desligar. Só vale enquanto estou assistindo a
   live escolhida e some quando ela acaba. Marcador "Só esta" sobre a live.
   Fica também na barra de volume da live (hover/tela cheia).
5. **"Sem vídeo"**: mostra ou esconde, na faixa, quem não tem vídeo (eu sem
   câmera inclusive). A escolha fica salva neste computador, junto com a de
   ocultar a faixa (`participantStripStore`).
6. Estado novo fora dos god stores: `liveSoloStore` (som solo). O `callStore` não
   ganha campo nem método; o painel usa `watchScreen`/`stopWatchingScreen`/
   `setFocusedScreenUser` que já existem.

## Fora de escopo (próximos PRs, decisão pendente do usuário)

- Tirar os formatos manuais do mosaico (Lado a lado, Empilhado, divisórias). Ficam
  como estão (`StreamMosaic` intocado).
- Lives voltarem sozinhas ao voltar para a tela da call (`miniPlayerOnly`).
- App Android (`mobile/`).

## Arquitetura

`features/call/`:
- `lib/liveShelf.ts`: `splitStageScreens`, `focusCandidate`, `liveCounts` (puras).
- `lib/remoteAudioEntries.ts`: recebe `soloId` e muta o som das outras lives.
- `store/liveSoloStore.ts`: `soloId`, `toggle`, `prune`.
- `store/participantStripStore.ts`: `showNonVideo` + `toggleNonVideo` (salvo).
- `components/StageToolbar.tsx`, `components/LivesPanel.tsx`,
  `components/SoloAudioButton.tsx` (botão e marcador).
- Ícones `GridIcon` e `FocusLayoutIcon` em `shared/ui/icons/media.tsx`.

## Textos aprovados (vieram do protótipo)

"Grade", "Foco", "Lives N/M", "Sem vídeo", "Mostrar participantes sem vídeo",
"Lives na call", "Escolha quais lives ficam na sua tela. Só muda para você.",
"Fora da sua tela: fica num cartão pequeno embaixo.", "Só esta",
"Ouvir só esta live", "Voltar a ouvir todas".

## Responsivo

Barra com `flex-wrap`; rótulos de Grade/Foco/Sem vídeo somem abaixo de `sm`
(fica o ícone com `aria-label`). Painel com `max-w-[calc(100vw-2rem)]`. A faixa já
rola na horizontal. Tudo funciona por toque e teclado (Esc fecha o painel).

## Verificação de ponta a ponta

Call com 3 pessoas transmitindo: assistir as 3 → abrir Lives → desligar uma →
ela sai do mosaico e vira cartão pequeno embaixo; as 2 restantes ocupam o
espaço. "Só esta" numa live → só ela tem som. "Sem vídeo" desligado → faixa só
com as lives fora da tela. Testes: `node scripts/affected-tests.mjs pr`.
