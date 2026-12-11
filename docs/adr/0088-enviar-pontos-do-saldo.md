# 0088. Enviar pontos do saldo a um amigo, sem restrição de origem

- Status: proposto
- Data: 2026-12-07
- Emenda: [ADR 0086](0086-pontos-comprados-usados-nos-palpites.md) (a consequência "pontos não
  passam de uma pessoa para outra" deixa de valer; sacar e trocar por dinheiro ou por algo com
  valor continuam fora)

## Contexto

O ADR 0086 tirou a transferência entre pessoas: com um saldo só, um ponto ganho num palpite
poderia ser passado a outra pessoa. O presente ficou só comprado. O dono pediu de volta o "Enviar
presente" do próprio saldo e recusou as duas versões com limite por origem (só o que a pessoa
comprou; depois, tudo menos o lucro dos palpites): ponto é ponto, e a pessoa envia qualquer ponto
do saldo dela quando quiser, venha de compra, de presente, de transferência, de ajuste ou de
palpite. O argumento do dono: o app não tem saque nem troca de pontos por dinheiro; são só pontos
dentro do app.

Forças:

- Simplicidade para quem usa: um saldo, um limite (o saldo). Um limite por origem precisa de
  explicação na tela e surpreende ("tenho 150 e só posso enviar 100").
- Pontos não podem ter saída para dinheiro dentro do app (ADR 0081 e 0086, política da Riot, lei
  de jogos). O app não saca nem converte; os termos proíbem vender pontos.
- Dinheiro: o envio precisa continuar atômico, idempotente pela chave do app e sem deixar dois
  envios ao mesmo tempo, ou um envio junto com um pagamento ou aposta de palpite, passarem do
  saldo.

## Opções consideradas

1. **Sem transferência** (o 0086): só o presente comprado. Contra: quem tem pontos não consegue
   dar parte deles a um amigo. O dono recusou.
2. **Só o que a pessoa comprou**: enviável = comprado − estornos − já enviado. Contra: presente e
   transferência recebidos e ajustes ficavam presos sem motivo. O dono recusou.
3. **Tudo menos o lucro dos palpites**: enviável = `max(0, saldo − max(0, líquido dos
   palpites))`. A favor: o prêmio de um palpite nunca muda de mão, então não há como vendê-lo por
   fora. Contra: dois números na tela (saldo e enviável) e uma regra que o dono não quer. O dono
   recusou.
4. **Transferência livre** (escolhida): qualquer ponto do saldo pode ser enviado; o limite é o
   saldo.

## Decisão

Opção 4:

- `POST /api/creditos/transferencias` volta com o corpo de antes. Pontos inteiros, mínimo 1
  ponto, até o saldo, só entre amigos, contas reais e quem recebe dentro da prévia. Sem desfazer.
- `Repository.Transfer` trava as duas linhas de saldo na ordem do id (a mesma dos pagamentos de
  um palpite, que travam o palpite e depois os saldos em ordem; o envio não trava palpite, então
  não há ciclo) e, com o saldo de quem envia travado, confere se ele cobre o valor. Acima do
  saldo, `409 insufficient`. A chave do app segue valendo: mesma chave e mesmos valores devolvem
  o resultado da primeira vez; com outros valores, `key_reused`.
- Sem tabela, migration ou campo novo: `GET /api/creditos` não ganha `sendable_cents`; o app
  mostra em "Usar meus pontos" o saldo em pontos inteiros.

## Consequências

- Os pontos circulam entre amigos, em corrente (quem recebe pode enviar de novo), inclusive os
  ganhos em palpites.
- O app continua sem saída para dinheiro: pontos não são sacados, não são convertidos e não
  compram nada com valor fora do app, e os termos proíbem vendê-los. O que esta decisão aceita é
  o risco de alguém combinar por fora a venda de pontos e entregá-los pelo envio; o app não
  facilita isso e a Salinha pode corrigir saldos em caso de fraude (termos). Se isso aparecer na
  prática, a opção 3 é a volta mais barata (só o razão, sem migration).
- Qualquer uso futuro dos pontos que dê a eles valor fora do app (saque, troca por dinheiro,
  produto ou serviço de terceiros) precisa de uma decisão nova: com envio livre e palpites no
  mesmo saldo, isso tornaria o palpite uma aposta em dinheiro.
- Estorno ou disputa de uma compra depois de enviar os pontos dela deixa o saldo de quem enviou
  negativo, como no 0086; o envio não se desfaz e quem recebeu fica com os pontos.
- Os pontos iniciais do time e o saldo antigo dos palpites migrado (ambos `ajuste`) também se
  enviam.

## Fontes

- Pedido do dono (2026-12-06 e 2026-12-07): enviar pontos do saldo de novo, sem nenhuma restrição
  de origem.
- ADR 0081 e 0086.
