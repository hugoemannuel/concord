# 0150. Trocar a tela ou janela da live sem encerrá-la

- Status: aceito
- Data: 2026-12-27
- Relacionado: [0031](0031-live-pelo-helper-rust.md), [0135](0135-live-nativa-no-windows.md),
  [0139](0139-imagem-da-live-volta-sozinha.md)

## Contexto

Com a live no ar, clicar no botão da tela a encerrava. Para mostrar outra janela a pessoa parava, começava de novo e todo
mundo que assistia tinha de clicar outra vez (issue 941). A live sai por dois caminhos, e em cada um a troca esbarra em algo:

- **Motor nativo.** A live é um participante próprio (`<id>:screen`), e o LiveKit só aceita um por identidade. O helper da
  janela antiga precisa sair antes de o da nova entrar: há sempre um intervalo sem live na sala. O app de quem assiste tira
  da lista quem some da sala, e a pessoa perdia a live mesmo com ela voltando em seguida.
- **Chromium.** A captura nova pode entrar antes de a antiga sair. Na ordem contrária acontece o mesmo de cima (ADR 0139).
- **O som da janela** vem de um helper único no main. Cancelar o seletor o parava, o que calaria a live no ar.

## Opções consideradas

1. **Parar e começar sozinho.** O mais simples, mas anuncia fim e começo: toca os sons, tira quem assiste e zera desenhos.
2. **Trocar a fonte dentro do helper**, sem sair da sala. É o ideal para quem assiste, mas mexe no Rust dos dois sistemas,
   com a captura e o codificador refeitos no meio da live. Fica para depois, se o intervalo incomodar.
3. **Outra identidade para a live nova** (`<id>:screen2`). Sem intervalo, mas muda o token no servidor, e apps antigos
   mostrariam a live como outra pessoa.
4. **Trocar por baixo da mesma live e quem assiste esperar por ela** (escolhida).

## Decisão

- **A live no ar só é tocada depois da escolha.** Com o seletor aberto ela segue, com imagem e som. Desistir, escolher uma
  janela que sumiu ou o seletor falhar não muda nada. Se ela acabar com o seletor aberto, a escolha é descartada.
- **Para a chamada, a live não acabou.** Nenhum `call:screen` de fim: sem som de encerramento, e os desenhos e quem assiste
  continuam.
- **Nativo no Windows** (`nativeLiveSwitch.ts`): escolhida a fonte, é o mesmo recomeço de quando a sala cai, com a fonte
  nova. Se o helper não abrir, o Chromium assume com a janela escolhida, como no começo de uma live.
- **Chromium** (`liveCapture.ts`): a nova é publicada, e só então a antiga sai. O som antigo cala antes, para os dois não
  dobrarem, e é solto sem parar o helper, que já captura a janela nova.
- **O cancelamento não mexe mais no som pelo main.** Quem não tem live no ar para o que tiver sobrado pelo renderer.
- **Quem assiste espera a janela nova** (`screenReception.ts`): se a live some da sala mas a chamada ainda diz que a pessoa
  está ao vivo (`announcedLives.ts`, da lista do `call:screen`), o lugar dela fica guardado por até 12 s, e a nova é
  assinada sozinha. Anunciado o fim, sai na hora.
- **O botão da tela vira as opções da transmissão** (`ScreenShareControl.tsx`, um só para as três barras): o mouse e o foco
  mostram o painel, e o clique ou o toque o deixam aberto. Encerrar é um dos botões dele.

## Consequências

- No nativo quem assiste fica sem imagem entre um helper e outro. No Chromium não há intervalo.
- **Linux**: o seletor é do sistema e só um helper pode abri-lo. A live anterior acaba antes de ele aparecer, e fechá-lo sem
  escolher encerra a live.
- **Quem assiste por um app antigo ou pelo Android** ainda é tirado da live quando a troca é pelo nativo, e precisa clicar de
  novo. Pelo Chromium, não.
- Se a pessoa cair de vez no meio (app fechado, sem internet), quem assistia vê o quadro vazio por até 12 s.
- Se a captura da janela nova falhar depois de escolhida (raro), a live segue com a anterior, mas pode ficar sem o som dela.
