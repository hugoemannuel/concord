# 0079. Créditos pré-pagos com Stripe Checkout hospedado e razão próprio

- Status: proposto
- Data: 2026-12-03

## Contexto

A Salinha vai ter saldo pré-pago por pessoa ("créditos"), em reais, recarregado
por Pix e cartão: a pessoa escolhe um valor, paga e o saldo aparece na conta,
sem assinatura. O dono escolheu o Stripe (conta do Brasil, em reais). Cripto
vem por outro provedor e precisa cair no mesmo saldo.

Forças:

- Dinheiro: creditar duas vezes ou perder um pagamento é inaceitável. Estorno
  e disputa (chargeback) chegam dias depois e precisam tirar o saldo.
- O corpo de um webhook pode ser forjado; o status precisa vir da API do
  provedor (mesma regra do ADR 0078, do apoio, que está no PR #666 e ainda
  não entrou na `develop`).
- Sem dependência nova (AGENTS.md, regra 7): nem SDK de Go, nem Stripe.js.
- Cartão exige tela em conformidade com PCI: não dá para desenhar o
  formulário de cartão por conta própria.
- O saldo vai ser gasto por features futuras e recebido de mais de um
  provedor: a fonte da verdade não pode morar no provedor.

## Opções consideradas

Pagamento:

1. **Stripe Checkout hospedado** (página do Stripe, aberta no navegador), com
   valor livre por `price_data`. Um fluxo só para Pix e cartão, sem
   dependência nova, é o caminho que o Stripe recomenda para Pix. Contra: a
   pessoa sai do app para pagar.
2. **PaymentIntents + Stripe.js/Elements dentro do app.** Tudo sem sair do
   app. Contra: dependência nova no renderer, carregar script externo dentro
   do Electron, mais estados para manter.
3. **Híbrido**: Pix por PaymentIntent confirmado no servidor (QR dentro do
   app, como o apoio) e cartão no Checkout. Melhor experiência para Pix.
   Contra: dois fluxos, dois conjuntos de eventos; fica para depois.

Saldo:

a. **Coluna `saldo` em `users`.** Simples, mas sem histórico: não dá para
   auditar nem desfazer um estorno com segurança.
b. **Lançamentos só de inserção + saldo materializado**, atualizados na mesma
   transação. Histórico completo, idempotência por chave única.
c. **Partidas dobradas completas** (contas, débito e crédito). Correto, mas
   pesado demais para um saldo por pessoa.
d. **Saldo no Stripe** (Customer Balance). Prende o saldo a um provedor e não
   serve para cripto nem para gastar dentro do app.

## Decisão

Opções 1 e b. O módulo `internal/creditos` guarda as recargas e o razão; a
interface `Provedor` (criar cobrança, consultar cobrança) fica no módulo e
`internal/platform/stripe` faz o HTTP com `net/http` e confere a assinatura
do webhook com HMAC da biblioteca padrão. O webhook só serve de gatilho:
confere a assinatura e manda consultar o objeto na API. O crédito entra por
uma transição de status condicional (`UPDATE ... WHERE status = ANY(...)`) e
um lançamento com chave única, na mesma transação.

## Consequências

- Cripto entra como outro adaptador de `Provedor`, sem mexer no razão.
- Gastar créditos é uma função do módulo (`Debitar`), usada pelas features
  que vierem.
- Rota pública nova (`/api/creditos/webhook/stripe`), protegida pela
  assinatura e pela consulta na API.
- O saldo pode ficar negativo depois de um estorno ou disputa de crédito já
  gasto; quem está negativo não gasta.
- A pessoa paga numa aba do navegador; o app descobre sozinho (WebSocket e
  consulta). Pix com QR dentro do app (opção 3) pode vir depois sem mudar o
  razão.
- A versão da API do Stripe fica fixa no cabeçalho `Stripe-Version`; subir a
  versão é uma mudança consciente.

## Fontes

- Plano gerado pelo `stripe_implementation_planner` (Checkout hospedado, pagamento único).
- https://docs.stripe.com/payments/pix
- https://docs.stripe.com/payments/pix/accept-a-payment
- https://docs.stripe.com/checkout/fulfillment
- https://docs.stripe.com/webhooks
- https://stripe.com/legal/restricted-businesses
