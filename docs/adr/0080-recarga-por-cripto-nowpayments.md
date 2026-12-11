# 0080. Recarga de créditos por cripto com a NOWPayments

- Status: proposto
- Data: 2026-12-03

## Contexto

Os créditos (ADR 0079) são recarregados por Pix e cartão no Stripe. O dono quer
aceitar também BTC, ETH, stablecoins (USDT, USDC) e Monero, e criou conta na
NOWPayments. O Stripe não oferece cripto para conta do Brasil.

Forças:

- O saldo é em reais, 1 para 1 com o valor escolhido: o provedor precisa cobrar
  um preço em reais e dizer quanto enviar em cada moeda.
- O aviso de pagamento pode ser forjado: o status precisa vir de uma consulta
  na API, como no Stripe (ADR 0079) e no apoio (ADR 0078).
- Sem dependência nova (AGENTS.md, regra 7): sem SDK e sem biblioteca de QR.
- Rede errada perde dinheiro: poucas moedas, cada uma com a rede escrita.
- A política de jogos da Riot diz "No cryptocurrencies, no blockchain": ligar em
  produção é decisão do dono.

## Opções consideradas

1. **NOWPayments.** Cobre as cinco moedas, aceita cadastro do Brasil, cobra
   preço em `brl` (fatura, `estimate` e `min-amount`), consulta por id
   (`GET /v1/payment/{id}`) e aviso assinado (HMAC-SHA512). Contra: custódia
   do provedor até o repasse; mínimo por moeda que muda com a taxa de rede.
2. **OxaPay.** API parecida e taxa baixa. Contra: sem preço em reais na
   criação (seria preciso converter por conta própria) e Monero limitado.
3. **BTCPay Server** (próprio, sem custódia). Contra: um servidor e nós de
   blockchain para manter; Monero e stablecoins exigem plugins e mais
   infraestrutura. Pesado demais para o tamanho da Salinha.
4. **Seguir só com o Stripe** (sem cripto). Mais simples, mas não atende o
   pedido do dono.

## Decisão

Opção 1. Segundo adaptador da interface `Provider` do módulo `creditos`
(`cmd/creditos_providers.go`), com o cliente HTTP em
`internal/platform/nowpayments` (`net/http`, cabeçalho `x-api-key`):

- Criar: `POST /v1/invoice` (preço em reais, `order_id` = id da recarga,
  `success_url`/`cancel_url`) e `POST /v1/invoice-payment` (`iid`,
  `pay_currency`). A referência gravada é o `payment_id`; a página com QR é
  `invoice_url` + `&paymentId=<id>`. Conferido na conta em 2026-12-03:
  `invoice-payment` funciona com a chave da API (HTTP 201), então o
  `POST /v1/payment` sem página hospedada não foi necessário.
- Confirmar: o aviso (IPN, `x-nowpayments-sig`) só serve de gatilho; o status
  vem de `GET /v1/payment/{id}`. Só `finished` credita. `partially_paid` e
  `failed` viram `failed` (acerto manual por `ajuste`); `refunded` vira estorno
  do valor inteiro.
- Moedas: lista fixa no código (`btc`, `eth`, `usdtbsc`, `usdttrc20`,
  `usdcmatic`, `usdcsol`, `xmr`), com o mínimo em reais de `GET /v1/min-amount`
  (`fiat_equivalent`), em cache de 10 minutos.
- Desligada sem `NOWPAYMENTS_API_KEY`; `NOWPAYMENTS_BASE_URL` opcional (sandbox).

## Consequências

- O razão, as regras e as telas são os mesmos do Stripe: cripto é só outro
  provedor.
- Contrato observado na API real: os ids vêm como texto na criação e como
  número na consulta; `price_amount` vem como texto na fatura e como número no
  pagamento; `price_currency` vem `BRL` na fatura e `brl` no pagamento (o
  cliente normaliza para minúsculas); `network` e `expiration_estimate_date` só
  vêm na criação (o prazo estimado é de uns 20 minutos; o pagamento vale 7
  dias). O cliente aceita número ou texto (`json.Number`) e converte reais em
  centavos sem passar por float.
- O mínimo por moeda depende da moeda de saldo da conta: com repasse em USDT
  Tron ficou entre R$ 55 e R$ 82 na conferência. Trocar a moeda de saldo para
  USDT BSC no painel baixa os mínimos (spec de cripto).
- Pagamento parcial não credita sozinho: vai para o log e é resolvido à mão.
- Regra mudou em 2026-12-05: o pagamento parcial credita o proporcional ao que chegou ([HOSPEDAGEM.md](../HOSPEDAGEM.md#créditos-pix-cartão-e-cripto)).
- Rota pública nova (`/api/creditos/webhook/nowpayments`), protegida pela
  assinatura e pela consulta na API.

## Fontes

- Spec: `docs/superpowers/specs/2026-12-03-creditos-cripto-design.md`
- https://documenter.getpostman.com/view/7907941/2s93JusNJt (API da NOWPayments)
- Conferência na conta em 2026-12-03: uma fatura de R$ 60 e um pagamento em
  `usdtbsc` criados e não pagos, consulta do pagamento e `min-amount` das
  sete moedas.
