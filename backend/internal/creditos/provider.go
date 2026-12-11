package creditos

import (
	"context"
	"time"
)

// ChargeRequest: o que o provedor recebe para criar a cobrança. Coin só na
// cripto (código da NOWPayments); Method "card" restringe a página do
// Stripe ao cartão (vazio = os meios ligados no painel).
type ChargeRequest struct {
	TopUpID     string
	AmountCents int
	ExpiresAt   time.Time
	SuccessURL  string
	CancelURL   string
	Coin        string
	Method      string
}

// Charge: a cobrança criada. ExpiresAt zero = mantém o prazo da recarga;
// Pay e InvoiceRef (a fatura da NOWPayments) só na cripto; Pix só no Pix
// dentro do app (URL é então a página de instruções do Stripe).
type Charge struct {
	Ref        string
	URL        string
	InvoiceRef string
	ExpiresAt  time.Time
	Pay        *PayInfo
	Pix        *PixInfo
}

// Provider é um meio de recarga (Stripe, NOWPayments), já no idioma do
// domínio. Os adaptadores ficam em cmd/creditos_providers.go e
// cmd/creditos_pix.go.
type Provider interface {
	CreateCharge(ctx context.Context, r ChargeRequest) (Charge, error)
	GetCharge(ctx context.Context, ref string) (ChargeState, error)
}

// Canceler: o provedor que encerra a cobrança na API (o Stripe: sessão
// expirada, PaymentIntent cancelado). A NOWPayments não cancela: a recarga
// só fecha do nosso lado (cancel.go).
type Canceler interface {
	CancelCharge(ctx context.Context, ref string) error
}

// MinSource: o mínimo de cada moeda em centavos de real (NOWPayments).
type MinSource interface {
	MinAmountBRL(ctx context.Context, coin string) (int, error)
}
