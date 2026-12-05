# 0085. Pix dentro do app por PaymentIntent confirmado no servidor

- Status: proposto
- Data: 2026-12-05
- Emenda: [ADR 0079](0079-creditos-stripe-checkout-e-razao-proprio.md) (a opção 3, "híbrido", que tinha ficado para depois)

## Contexto

Na recarga de créditos (ADR 0079), Pix e cartão iam juntos para a página hospedada do Stripe Checkout,
aberta no navegador. O dono pediu que o Pix aparecesse dentro do app: o QR code, o "copia e cola" e um link
para a página do próprio Stripe. O cartão continua exigindo uma tela em conformidade com PCI.

Forças:

- Sem dependência nova (AGENTS.md, regra 7): nem SDK de Go, nem Stripe.js, nem biblioteca de QR.
- O app não carrega imagem de host de fora.
- Dinheiro: o mesmo razão, as mesmas travas e a mesma conferência pela API (o webhook só é gatilho).
- Nenhum dado de quem paga deve ser pedido a mais.

## Opções consideradas

1. **Seguir com a página hospedada para o Pix.** Nada muda no servidor, mas não atende o pedido.
2. **Stripe.js / Payment Element dentro do app** (`confirmPixPayment`). Dependência nova e script externo no
   Electron, que o ADR 0079 já tinha descartado.
3. **PaymentIntent criado e confirmado no servidor** (`payment_method_data[type]=pix`, `confirm=true`) e o
   app mostrando o `next_action.pix_display_qr_code`. Sem dependência, o servidor continua dono do fluxo;
   dois fluxos no Stripe (página para o cartão, PaymentIntent para o Pix).

## Decisão

Opção 3. O cartão fica na página hospedada, agora só com cartão (`allowed_payment_method_types[0]=card`); o
pedido sem meio (app antigo) continua na página com Pix e cartão.

- Criar: `POST /v1/payment_intents` com `amount`, `currency=brl`, `payment_method_data[type]=pix`,
  `confirm=true`, `automatic_payment_methods[enabled]=true` e `[allow_redirects]=never` (nesta versão da API,
  `payment_method_types` não existe mais, e sem `allow_redirects=never` o Stripe exige `return_url`),
  `payment_method_options[pix][expires_after_seconds]=1800`, `metadata[recarga_id]`, `description` e a
  `Idempotency-Key` = id da recarga. Provedor `stripe_pix`; a referência é o id do PaymentIntent.
- O servidor baixa a imagem `image_url_png` uma vez (só https em `*.stripe.com`, só PNG, até 256 KiB, sem a
  chave) e grava na recarga, como data URL, junto com o "copia e cola" (coluna `pix`, migration 000236). A
  página de instruções (`hosted_instructions_url`) vai na coluna `url`. A recarga pendente reabre igual.
- Estado: `succeeded` → paga; `requires_action`/`processing` → pendente; `canceled`/`expired` → vencida;
  `requires_payment_method` → vencida se o erro é de tentativa vencida, senão falha. Estorno e disputa como
  antes. Valor, moeda e id da recarga conferidos antes de creditar (Plan).
- Webhook: `payment_intent.succeeded`, `payment_intent.payment_failed` e `payment_intent.canceled` acham a
  recarga pelo PaymentIntent e reconferem na API.

Conferido no modo teste em 2026-12-05: o PaymentIntent volta `requires_action` com `data`, `image_url_png`,
`image_url_svg`, `hosted_instructions_url` e `expires_at` (30 min depois da confirmação), sem nome, e-mail
nem CPF de quem paga. A imagem é um PNG de 480×480 (~1 KB). O Pix vencido no teste volta a
`requires_payment_method` com `last_payment_error`; cancelar um pago responde
`payment_intent_unexpected_state`.

## Consequências

- Dois fluxos no Stripe e três eventos a mais no webhook ([HOSPEDAGEM.md](../HOSPEDAGEM.md#créditos-pix-cartão-e-cripto)).
- O Pix não precisa mais da aba do navegador; o cartão continua abrindo a página do Stripe.
- Se a imagem do QR não baixar, o Pix segue com o "copia e cola" e o link do Stripe.
- Cancelar a recarga pendente (`POST /api/creditos/recargas/:id/cancelar`) cancela o PaymentIntent ou expira
  a sessão; na NOWPayments, só fecha do nosso lado.

## Fontes

- https://docs.stripe.com/payments/pix/accept-a-payment?payment-ui=direct-api
- https://docs.stripe.com/api/payment_intents/create
- https://docs.stripe.com/changelog/endive/2026-09-30/remove-payment-method-types-checkout-sessions
