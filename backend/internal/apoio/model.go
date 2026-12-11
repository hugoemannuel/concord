// Package apoio é a campanha de apoio à Salinha por Pix: cada doação gera
// um Pix no provedor (AbacatePay, ADR 0078), a confirmação chega sozinha
// (webhook + consulta) e, quando a campanha fecha (APOIO_ATE), os 10 que
// mais apoiaram ganham a badge Coração da Salinha. Valores de outras pessoas
// nunca saem daqui. Spec: docs/superpowers/specs/2026-12-02-apoio-coracao-design.md
package apoio

import (
	"errors"
	"time"
)

const (
	// CampaignKey: a campanha da Coração da Salinha. Fixa no código: adiar
	// APOIO_ATE não zera as somas.
	CampaignKey = "coracao-2026"
	MinCents    = 200
	MaxCents    = 100000
	ChargeTTL   = 30 * time.Minute
	MaxPending  = 3
	Slots       = 10
)

const (
	StatusPending  = "pending"
	StatusApproved = "approved"
	StatusRefunded = "refunded"
	StatusExpired  = "expired"
	// StatusDisputed: MED em andamento (o pagador contestou no banco). Sai do
	// ranking e volta se a disputa for derrubada.
	StatusDisputed = "disputed"
)

// Por que alguém não pode apoiar (View.Blocked).
const (
	BlockedEmail = "email"
	BlockedGuest = "guest"
	BlockedBot   = "bot"
)

var (
	ErrDisabled       = errors.New("nenhuma campanha de apoio")
	ErrClosed         = errors.New("campanha de apoio encerrada")
	ErrInvalidAmount  = errors.New("valor fora da faixa")
	ErrNotEligible    = errors.New("conta não pode apoiar")
	ErrTooManyPending = errors.New("muitos Pix esperando pagamento")
	ErrNotFound       = errors.New("doação não encontrada")
)

type Donation struct {
	ID          string
	Campaign    string
	UserID      string
	AmountCents int
	Status      string
	PaymentID   string
	QRCode      string
	QRBase64    string
	ExpiresAt   time.Time
	CreatedAt   time.Time
	PaidAt      *time.Time
}

// Total é a soma aprovada de alguém na campanha; ReachedAt é quando chegou
// nela (o último Pix aprovado), para o desempate.
type Total struct {
	UserID     string
	TotalCents int
	ReachedAt  time.Time
}

// RankEntry é uma linha do ranking que todos veem: sem valor.
type RankEntry struct {
	UserID      string `json:"user_id"`
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
	AvatarURL   string `json:"avatar_url"`
	Position    int    `json:"position"`
	// Hidden: a pessoa desligou "aparecer nos ranks" (rankprivacy); quem vê
	// recebe só a posição (publicTop).
	Hidden bool `json:"hidden"`
}

// View é o que GET /apoio devolve. MyTotalCents é só da própria pessoa.
type View struct {
	Open         bool        `json:"open"`
	Closed       bool        `json:"closed"`
	EndsAt       *time.Time  `json:"ends_at"`
	Top          []RankEntry `json:"top"`
	MyPosition   int         `json:"my_position"`
	MyTotalCents int         `json:"my_total_cents"`
	CanDonate    bool        `json:"can_donate"`
	Blocked      string      `json:"blocked"`
}

// ChargeView é o Pix de uma doação, para quem doou.
type ChargeView struct {
	ID          string    `json:"id"`
	AmountCents int       `json:"amount_cents"`
	QRCode      string    `json:"qr_code"`
	QRBase64    string    `json:"qr_base64"`
	ExpiresAt   time.Time `json:"expires_at"`
	Status      string    `json:"status"`
	Position    int       `json:"position"`
}
