# 0078. Pagamento por Pix com Mercado Pago, atrás de uma interface

- Status: proposto
- Data: 2026-12-02

## Contexto

A campanha de apoio ([spec](../superpowers/specs/2026-12-02-apoio-coracao-design.md))
precisa receber Pix e saber **quem** pagou, sem conferência manual, para montar
o ranking e dar a badge "Coração da Salinha" ao top 10. É a primeira integração
de pagamento do repo. A conta recebedora é pessoa física (CPF) e já existe no
Mercado Pago.

Forças:

- Pix estático (chave/QR fixo) não identifica o pagador: exigiria conferir
  extrato à mão.
- Doações pequenas (R$ 5–25): taxa fixa por Pix come boa parte do valor.
- Sem dependência nova (AGENTS.md, regra 7): o SDK oficial não é necessário.
- O corpo de um webhook pode ser forjado; o status precisa vir da API do
  provedor.

## Opções consideradas

1. **Mercado Pago, Pix dinâmico + webhook** — aceita CPF, ~0,99% por Pix,
   webhook assinado (`x-signature`, HMAC-SHA256). Conta já existente. Usa a API de Orders do Checkout Transparente, que o MP indica para integrações novas (a Payments API também tem Pix).
2. **Asaas** — aceita CPF, API e webhook bons, mas R$ 1,08 (3 meses) e depois
   R$ 2,15 fixos por Pix: até 43% de uma doação de R$ 5.
3. **AbacatePay / Woovi** — baratos (R$ 0,80 fixo), mas exigem CNPJ/MEI.
4. **Link externo (apoia.se, Livepix)** — sem integração, mas não liga o
   pagamento à conta da Salinha; precisaria de conferência manual.

## Decisão

Opção 1. O módulo `internal/apoio` define a interface `PixProvider`
(`CreateCharge`, `GetPayment`); `internal/platform/mercadopago` a implementa
com `net/http`. O webhook só serve de gatilho: valida a assinatura, busca o
pagamento por id na API do MP e confere `external_reference` e valor antes de
confirmar. A consulta de status pelo cliente e uma reconferência no fechamento
cobrem webhooks perdidos. Credenciais em Secrets (`MP_ACCESS_TOKEN`,
`MP_WEBHOOK_SECRET`), gravadas no `.env` pelo deploy.

## Consequências

- Trocar de provedor é implementar `PixProvider` de novo, sem mexer no resto.
- Rota pública nova (`/api/apoio/webhook/mercadopago`), protegida por
  assinatura e pela conferência na API.
- O e-mail da conta de quem doa vai ao MP (`payer.email` é obrigatório no Pix).
- Teste ponta a ponta exige credenciais de sandbox e um túnel para o webhook.
