# 0078. Pagamento por Pix com AbacatePay, atrás de uma interface

- Status: aceito
- Data: 2026-12-02

## Contexto

A campanha de apoio ([spec](../superpowers/specs/2026-12-02-apoio-coracao-design.md))
precisa receber Pix e saber **quem** pagou, sem conferência manual, para montar
o ranking e dar a badge "Coração da Salinha" ao top 10. É a primeira integração
de pagamento do repo.

Forças:

- Pix estático (chave/QR fixo) não identifica o pagador: exigiria conferir
  extrato à mão.
- Sem dependência nova (AGENTS.md, regra 7): o SDK de Go da AbacatePay é da
  API v1 e não serve.
- O corpo de um webhook pode ser forjado; o status precisa vir da API do
  provedor.
- O MED (devolução do Pix por fraude) vale em qualquer provedor: precisa ser
  tratado no domínio (o Pix contestado sai do ranking).

## Opções consideradas

1. **Mercado Pago (API de Orders)** — aceita CPF, ~0,99% por Pix. Chegou a ser
   implementado e testado no sandbox, mas o dono preferiu não usar.
2. **AbacatePay (API v2, checkout transparente)** — R$ 0,80 fixo por Pix, API
   simples, simulação de pagamento no sandbox, status de disputa
   (`UNDER_DISPUTE`) e webhook com segredo. Produção só com CNPJ (MEI serve).
3. **Asaas** — aceita CPF, mas R$ 1,08 a R$ 2,15 fixos por Pix.
4. **Link externo (apoia.se, Livepix, link de pagamento fixo)** — não liga o
   pagamento à conta da Salinha; precisaria de conferência manual.

## Decisão

Opção 2, escolha do dono. O módulo `internal/apoio` define a interface
`PixProvider` (`CreateCharge`, `GetPayment`), com o status já no idioma do
domínio; `internal/platform/abacatepay` faz o HTTP e `cmd/apoio_providers.go`
adapta. A consulta da AbacatePay devolve só id e status, então a doação é
achada pelo id do Pix que nós gravamos. O webhook só serve de gatilho: confere
o segredo (`X-Webhook-Secret`) e manda consultar o Pix na API. A consulta pela
janela da pessoa e a reconferência no fechamento cobrem avisos perdidos.
Credenciais em Secrets (`ABACATEPAY_API_KEY`, `ABACATEPAY_WEBHOOK_SECRET`),
gravadas no `.env` pelo deploy.

## Consequências

- Trocar de provedor é escrever outro adaptador de `PixProvider` e o webhook
  dele, sem mexer no ranking, na badge nem no app.
- Rota pública nova (`/api/apoio/webhook/abacatepay`), protegida pelo segredo
  e pela consulta na API.
- Nenhum dado de quem doa vai para a AbacatePay (o cliente é opcional no Pix).
- A AbacatePay não informa a hora do pagamento: vale a hora da confirmação, e
  o Pix achado pago na reconferência do fechamento conta como pago no prazo.
- A assinatura `X-Webhook-Signature` (HMAC com a chave pública da AbacatePay)
  não é conferida: o segredo prova a origem e o status vem da API.
- Taxa fixa de R$ 0,80 pesa nas doações pequenas (40% em R$ 2).
