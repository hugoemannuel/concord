# 0086. Um saldo só: pontos comprados (R$ 1 = 1 ponto) usados nos palpites

- Status: proposto
- Data: 2026-12-06
- Emenda: [ADR 0079](0079-creditos-stripe-checkout-e-razao-proprio.md) e [ADR 0081](0081-palpites-por-pontos-e-riot.md) (a opção 3 do 0081, "pontos só ganhos", deixa de valer)

## Contexto

Havia dois saldos: os créditos (reais pré-pagos, ADR 0079 e 0080) e os pontos de palpite (só
ganhos, razão próprio, ADR 0081), que por desenho nunca se tocavam. O dono decidiu que não há
mais dois saldos: a pessoa compra pontos direto (R$ 1 = 1 ponto) e joga os palpites com eles.
Depois os pontos podem ganhar outros usos no app.

Forças:

- Dinheiro: o razão dos créditos já resolve pagamento, estorno, disputa, crédito parcial de
  cripto e idempotência; nada disso pode enfraquecer.
- Ponto que se compra e se ganha num palpite não pode virar dinheiro nem algo com valor, nem
  passar de uma pessoa para outra (senão o palpite vira aposta, ADR 0081).
- O palpite não pode depender do código de pagamento.

## Opções consideradas

1. **Pontos ganhos à parte** (o que havia): saldo próprio, que não se compra. Contra: o dono
   quer que a pessoa compre os pontos com que joga.
2. **Créditos como aposta**: palpitar com o saldo em reais. Contra: aposta em dinheiro, e o
   app mostraria reais num palpite.
3. **Um saldo só, de pontos comprados** (escolhida): o razão dos créditos vira a única fonte da
   verdade (em centavos: 1 ponto = 100), o app mostra pontos, e os palpites lançam nele por uma
   interface pequena.

## Decisão

Opção 3:

- `palpite.Wallet` (debitar, creditar, ler o saldo, todos na transação de quem chama) é
  implementada por `creditos.Wallet` e ligada em `cmd/wire_palpites.go`. O palpite não importa
  `creditos` nem provedor (teste de fronteira em `internal/palpite/boundary_test.go`).
- Tipos novos no razão: `palpite_aposta`, `palpite_premio`, `palpite_devolucao` e
  `palpite_excedente` (chave `<tipo>:<palpite>:<pessoa>`, e na aposta `:<o que já tinha>`), na
  mesma transação da mudança do palpite, com a linha do palpite travada primeiro. Os 1.000
  iniciais do time viram `ajuste` (`ajuste:pontos_iniciais:<pessoa>`).
- A migration 000238 leva o saldo antigo dos palpites para o razão como ajuste, uma vez por
  pessoa; as tabelas antigas ficam, sem uso.
- A compra é em reais inteiros (pontos inteiros). Palpite de pelo menos 5 pontos, sem teto além
  do saldo. O resto do arredondamento do prêmio vai para as maiores frações, para nenhum ponto
  comprado sumir.
- A transferência entre pessoas sai: a rota antiga responde sempre `410 transfer_disabled`.
  Comprar pontos para um amigo continua.

## Consequências

- Pontos que podem ser ganhos num palpite nunca são sacados, nunca compram nada com valor e não
  passam de uma pessoa para outra. Qualquer uso futuro dos pontos precisa respeitar isso ou usar
  um saldo separado.
- Estorno ou disputa depois de o ponto ir para um palpite deixa o saldo negativo, e quem está
  negativo não palpita; o palpite em andamento segue e paga normalmente.
- O saldo pode ter fração só pela cripto que chega a menos; o campo `points` dos apps antigos é
  o saldo arredondado para baixo, e `balance_cents` é o exato. Como só se compra e só se palpita
  em pontos inteiros, essa fração fica parada no saldo (não se arredonda porque é dinheiro que
  entrou).
- A política da Riot ("no gambling") e a lei de jogos continuam pedindo que pontos não tenham
  saída para dinheiro; o texto dos termos diz isso.

## Fontes

- Pedido do dono (2026-12-06) e mudança do limite do palpite (mínimo 5, sem teto).
- ADR 0079, 0080, 0081 e 0085.
