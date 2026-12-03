// Package creditos é o saldo pré-pago em reais de cada pessoa: recargas por
// Pix e cartão (Stripe Checkout hospedado) e por cripto (NOWPayments), um
// razão só de inserção com saldo materializado, estorno e disputa que tiram
// saldo e a função de gastar (Debit) para as próximas features. O status de
// uma recarga sempre vem da API do provedor; o aviso (webhook) é só gatilho.
// ADR 0079 e 0080; specs em docs/superpowers/specs/2026-12-03-creditos-*.md.
package creditos

import (
	"errors"
	"time"
)

// Status de uma recarga (coluna creditos_recargas.status).
type Status string

const (
	StatusPending  Status = "pending"
	StatusPaid     Status = "paid"
	StatusExpired  Status = "expired"
	StatusFailed   Status = "failed"
	StatusRefunded Status = "refunded"
	StatusDisputed Status = "disputed"
)

const (
	ProviderStripe      = "stripe"
	ProviderNowPayments = "nowpayments"
)

// ReasonPartial: a recarga falhou porque chegou menos do que o combinado
// (cripto). TopUp.Reason vazio = sem motivo conhecido (prazo ou falha comum).
const ReasonPartial = "partial"

// Limites de uma recarga, em centavos de real.
const (
	MinCents   = 500
	MaxCents   = 100000
	MaxPending = 3
)

// Presets: os botões de valor da tela.
var Presets = []int{1000, 2500, 5000, 10000}

// Por que alguém não pode recarregar (View.Blocked).
const (
	BlockedBot   = "bot"
	BlockedGuest = "guest"
	BlockedEmail = "email"
)

var (
	ErrDisabled       = errors.New("créditos desligados")
	ErrProviderOff    = errors.New("forma de pagamento indisponível")
	ErrInvalidAmount  = errors.New("valor fora da faixa")
	ErrInvalidCoin    = errors.New("moeda não aceita")
	ErrBelowMinimum   = errors.New("valor abaixo do mínimo da moeda")
	ErrNotEligible    = errors.New("conta não pode adicionar créditos")
	ErrTooManyPending = errors.New("muitas recargas esperando pagamento")
	ErrNotFound       = errors.New("recarga não encontrada")
	ErrInsufficient   = errors.New("saldo insuficiente")
	ErrKeyReused      = errors.New("chave de gasto já usada com outro valor")
	ErrStale          = errors.New("a recarga mudou enquanto era conferida")
)

// PayInfo: o que a pessoa envia num pagamento em cripto (valor exato,
// endereço e rede). Só existe nas recargas da NOWPayments.
type PayInfo struct {
	Amount   string `json:"amount"`
	Currency string `json:"currency"`
	Address  string `json:"address"`
	Network  string `json:"network"`
	Memo     string `json:"memo"`
}

// TopUp é uma recarga (creditos_recargas). ProviderRef é a cobrança no
// provedor (sessão do Checkout ou pagamento da NOWPayments); PaymentRef é o
// pagamento que estornos e disputas citam (PaymentIntent ou "np:<id>");
// InvoiceRef é a fatura da NOWPayments (só cripto).
type TopUp struct {
	ID            string     `json:"id"`
	UserID        string     `json:"-"`
	Provider      string     `json:"provider"`
	ProviderRef   string     `json:"-"`
	InvoiceRef    string     `json:"-"`
	PaymentRef    string     `json:"-"`
	AmountCents   int        `json:"amount_cents"`
	Status        Status     `json:"status"`
	Reason        string     `json:"reason"`
	Method        string     `json:"method"`
	RefundedCents int        `json:"-"`
	URL           string     `json:"url"`
	Pay           *PayInfo   `json:"pay,omitempty"`
	ExpiresAt     time.Time  `json:"expires_at"`
	CreatedAt     time.Time  `json:"created_at"`
	PaidAt        *time.Time `json:"paid_at"`
	CheckedAt     *time.Time `json:"-"`
}

// EntryKind: tipo de lançamento do razão (creditos_lancamentos.tipo).
type EntryKind string

const (
	KindTopUp          EntryKind = "recarga"
	KindRefund         EntryKind = "estorno"
	KindRefundReversed EntryKind = "estorno_desfeito"
	KindDispute        EntryKind = "disputa"
	KindDisputeWon     EntryKind = "disputa_ganha"
	KindSpend          EntryKind = "gasto"
	KindAdjust         EntryKind = "ajuste"
	// Transferência entre amigos: sai de um (enviada) e entra no outro
	// (recebida). Presente: a recarga paga por um amigo, no razão de quem
	// ganhou.
	KindTransferOut EntryKind = "transferencia_enviada"
	KindTransferIn  EntryKind = "transferencia_recebida"
	KindGift        EntryKind = "presente"
)

// Entry é um lançamento do razão, com sinal do ponto de vista da pessoa.
// Key é a chave única que torna cada lançamento idempotente.
type Entry struct {
	ID          int64     `json:"id"`
	UserID      string    `json:"-"`
	Kind        EntryKind `json:"kind"`
	AmountCents int       `json:"amount_cents"`
	TopUpID     string    `json:"-"`
	Key         string    `json:"-"`
	Description string    `json:"description"`
	Method      string    `json:"method"`
	CreatedAt   time.Time `json:"created_at"`
}

// RefundState: só o estorno concluído tira saldo.
type RefundState int

const (
	RefundPending RefundState = iota
	RefundDone
	RefundFailed
)

type Refund struct {
	Ref   string
	Cents int
	State RefundState
}

// Dispute: Withdrawn = o provedor retirou o valor; Reinstated = devolveu.
type Dispute struct {
	Ref        string
	Cents      int
	Withdrawn  bool
	Reinstated bool
	Closed     bool
}

// ChargeState é a cobrança como o provedor a vê, já no idioma do domínio.
// Status só pode ser pending, paid, expired ou failed; Reason explica o
// failed (ReasonPartial ou vazio). TopUpID, InvoiceRef, AmountCents e
// Currency vazios/zero = o provedor não informou.
type ChargeState struct {
	Status      Status
	Reason      string
	TopUpID     string
	InvoiceRef  string
	AmountCents int
	Currency    string
	PaymentRef  string
	Method      string
	PaidAt      *time.Time
	Refunds     []Refund
	Dispute     *Dispute
}

// Change é o que aplicar numa recarga (Plan → Repository.Commit). Status
// vazio = não muda; Reason vale junto com o status novo.
type Change struct {
	Status        Status
	Reason        string
	PaymentRef    string
	Method        string
	PaidAt        *time.Time
	RefundedCents int
	Entries       []Entry
}
