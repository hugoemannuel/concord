# 0107. Palpite automático do LoL e do TFT abre com o jogo em qualquer ponto

- Status: aceito
- Data: 2026-12-18

## Contexto

No resultado automático pela Riot (ADR 0081 e 0103), o servidor recusava
abrir o palpite se a partida já tinha mais de 5 min de jogo ("A partida já
está adiantada"), fechava os palpites no 5º minuto do jogo mesmo com uma
janela maior e cancelava o palpite se a partida só aparecesse depois disso.
A ideia era ninguém palpitar vendo o jogo andar.

Na prática, quem transmite lembra do palpite no meio da partida e não
consegue abrir: o dono pediu para poder abrir a qualquer momento.

## Opções consideradas

1. **Manter os 5 min.** Contra: barra o uso mais comum (abrir com o jogo
   andando) e a call já escolhe se palpita ou não.
2. **Aumentar o limite** (10, 15 min). Contra: continua barrando sem motivo
   claro para quem está na call, e o número é arbitrário.
3. **Sem limite de tempo de jogo.** Abre em qualquer ponto; os palpites
   fecham só pela janela escolhida ou pela trava à mão.

## Decisão

Opção 3, nos modos ao vivo (LoL e TFT):

- `withMatch` não recusa mais a partida adiantada nem encurta a janela.
- `findMatch` (o tick que acha a partida depois) grava a partida com o jogo
  em qualquer ponto e não cancela por palpites abertos depois do 5º minuto.
- Saem o erro `ErrGameTooOld` e o código `game_too_old` (o app antigo que
  ainda conhece o código só deixa de recebê-lo).

Os modos por histórico (Dota 2 e CS2, ADR 0104) **não mudam**: ali o servidor
não vê a partida ao abrir e segue conferindo, no fim, que os palpites
fecharam até o 5º minuto dela.

## Consequências

- Dá para abrir o palpite automático no meio do jogo; a janela vale inteira.
- Quem palpita com o jogo adiantado já vê quem está na frente. Todos na call
  veem a mesma live, e o prêmio é proporcional ao bolo de cada lado: o lado
  óbvio rende pouco. É uma escolha de quem abre o palpite.
- LoL/TFT e Dota/CS2 passam a ter regras diferentes para o 5º minuto. O
  trecho do ADR 0104 que cita "a mesma conta do `findMatch` do LoL" fica
  valendo só para o histórico.
