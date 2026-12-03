package creditos

import (
	"context"
	"time"
)

// ChargeRequest: o que o provedor recebe para criar a cobrança. Coin só na
// cripto (código da NOWPayments).
type ChargeRequest struct {
	TopUpID     string
	AmountCents int
	ExpiresAt   time.Time
	SuccessURL  string
	CancelURL   string
	Coin        string
}

// Charge: a cobrança criada. ExpiresAt zero = mantém o prazo da recarga;
// Pay e InvoiceRef (a fatura da NOWPayments) só na cripto.
type Charge struct {
	Ref        string
	URL        string
	InvoiceRef string
	ExpiresAt  time.Time
	Pay        *PayInfo
}

// Provider é um meio de recarga (Stripe, NOWPayments), já no idioma do
// domínio. Os adaptadores ficam em cmd/creditos_providers.go.
type Provider interface {
	CreateCharge(ctx context.Context, r ChargeRequest) (Charge, error)
	GetCharge(ctx context.Context, ref string) (ChargeState, error)
}

// MinSource: o mínimo de cada moeda em centavos de real (NOWPayments).
type MinSource interface {
	MinAmountBRL(ctx context.Context, coin string) (int, error)
}
