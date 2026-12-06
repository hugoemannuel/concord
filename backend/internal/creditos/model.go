// Package creditos é o saldo de pontos de cada pessoa (R$ 1 = 1 ponto; o
// razão em centavos, 1 ponto = 100, ADR 0086): compras por Pix e cartão
// (Stripe) e por cripto (NOWPayments), um razão só de inserção com saldo
// materializado, estorno e disputa que tiram saldo, e a carteira (Wallet)
// por onde os palpites gastam e recebem pontos. O status de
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

// Provedores (coluna creditos_recargas.provedor): stripe é a página
// hospedada do Checkout (Pix e cartão, ou só cartão); stripe_pix é o Pix
// dentro do app, um PaymentIntent confirmado no servidor (ADR 0085).
const (
	ProviderStripe      = "stripe"
	ProviderStripePix   = "stripe_pix"
	ProviderNowPayments = "nowpayments"
)

// Meios que a pessoa escolhe (CreateInput.Method e TopUp.Method).
const (
	MethodPix    = "pix"
	MethodCard   = "card"
	MethodCrypto = "crypto"
)

// ReasonPartial: a recarga falhou porque chegou menos do que o combinado
// (cripto). ReasonCanceled: a pessoa cancelou o pagamento pendente.
// TopUp.Reason vazio = sem motivo conhecido (prazo ou falha comum).
const (
	ReasonPartial  = "partial"
	ReasonCanceled = "canceled"
)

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
	// Transferência e presente.
	ErrNotFriend            = errors.New("só dá para enviar créditos a amigos")
	ErrSameUser             = errors.New("não dá para enviar créditos para si mesmo")
	ErrRecipientNotEligible = errors.New("essa conta não pode receber créditos")
	ErrInvalidMessage       = errors.New("mensagem longa demais")
	ErrInvalidKey           = errors.New("chave de repetição inválida")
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

// PixInfo: o Pix dentro do app. Code é o "copia e cola"; QR é a imagem já
// baixada pelo servidor, como data URL PNG (vazio se o download falhou: o
// código e o link seguem valendo). Gravado na recarga para reabrir igual.
type PixInfo struct {
	Code string `json:"code"`
	QR   string `json:"qr"`
}

// TopUp é uma recarga (creditos_recargas). ProviderRef é a cobrança no
// provedor (sessão do Checkout, PaymentIntent do Pix no app ou pagamento da
// NOWPayments); PaymentRef é o
// pagamento que estornos e disputas citam (PaymentIntent ou "np:<id>");
// InvoiceRef é a fatura da NOWPayments (só cripto). CreditedCents é quanto
// da recarga já entrou no saldo: o valor, ou o proporcional da cripto que
// chegou a menos (0 antes do crédito).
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
	CreditedCents int        `json:"credited_cents"`
	URL           string     `json:"url"`
	Pay           *PayInfo   `json:"pay,omitempty"`
	Pix           *PixInfo   `json:"pix,omitempty"`
	ExpiresAt     time.Time  `json:"expires_at"`
	CreatedAt     time.Time  `json:"created_at"`
	PaidAt        *time.Time `json:"paid_at"`
	CheckedAt     *time.Time `json:"-"`
	// Presente: BeneficiaryID é quem ganha (vazio se a conta saiu); Gift
	// fica mesmo depois disso, menos quando a conta saiu antes do crédito
	// (aí a recarga vira de quem pagou).
	BeneficiaryID string `json:"gift_to,omitempty"`
	// GiftToName: o nome de quem ganha, só na lista de pendentes.
	GiftToName string `json:"gift_to_name,omitempty"`
	Gift       bool   `json:"-"`
	// GiftMessage: a mensagem opcional do presente, que vai para o extrato
	// de quem ganhou junto com o crédito.
	GiftMessage string `json:"-"`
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
	// Palpites (ADR 0086), lançados pela Wallet na transação do palpite: o
	// que vai para o palpite, o prêmio, a devolução do cancelado e a sobra
	// devolvida na trava. A descrição é a pergunta do palpite.
	KindPalpiteStake  EntryKind = "palpite_aposta"
	KindPalpitePayout EntryKind = "palpite_premio"
	KindPalpiteRefund EntryKind = "palpite_devolucao"
	KindPalpiteExcess EntryKind = "palpite_excedente"
)

// Peer: a outra pessoa de uma transferência ou de um presente (com a foto,
// para o aviso de presente de quem ganhou).
type Peer struct {
	ID          string `json:"id"`
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
	AvatarURL   string `json:"avatar_url"`
}

// Entry é um lançamento do razão, com sinal do ponto de vista da pessoa.
// Key é a chave única que torna cada lançamento idempotente.
// CounterpartID é a outra pessoa (contraparte_id) e Peer, como o extrato a
// mostra (nil quando a conta dela foi excluída). Partial: é o crédito
// proporcional de uma recarga em cripto que chegou a menos.
type Entry struct {
	ID            int64     `json:"id"`
	UserID        string    `json:"-"`
	Kind          EntryKind `json:"kind"`
	AmountCents   int       `json:"amount_cents"`
	TopUpID       string    `json:"-"`
	Key           string    `json:"-"`
	Description   string    `json:"description"`
	Method        string    `json:"method"`
	CounterpartID string    `json:"-"`
	Peer          *Peer     `json:"peer"`
	Message       string    `json:"message"`
	Partial       bool      `json:"partial"`
	CreatedAt     time.Time `json:"created_at"`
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
// Currency vazios/zero = o provedor não informou. PayExpected e PayReceived
// (só cripto) são o valor pedido e o que chegou de fato, em texto decimal na
// moeda do pagamento: no parcial, entra o proporcional (partial.go).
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
	PayExpected string
	PayReceived string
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
