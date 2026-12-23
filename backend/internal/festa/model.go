// Package festa: os momentos de festa que abrem em tela cheia no app, uma vez
// por conta: o dia de Natal e a virada do ano. O servidor manda quando cada um
// começa e termina (com a hora dele, para o app corrigir o relógio do
// aparelho) e guarda quem já viu, em qualquer aparelho. O desenho é do app
// (features/festas). ADR 0123.
package festa

import (
	"errors"
	"time"
)

// Os tipos de festa: o app escolhe a cena por eles.
const (
	KindNatal   = "natal"
	KindAnoNovo = "ano_novo"
)

// lead: quanto antes do começo a festa já pode ser marcada como vista: a
// contagem regressiva da virada do ano abre 10 s antes.
const lead = 30 * time.Second

// ahead: com quanta antecedência a festa aparece na lista (o app aberto desde
// a véspera agenda a hora certa).
const ahead = 7 * 24 * time.Hour

// Festa: um dia de festa, de Starts a Ends (exclusivo).
type Festa struct {
	ID     string
	Kind   string
	Starts time.Time
	Ends   time.Time
}

// View: a festa para quem pediu.
type View struct {
	ID       string    `json:"id"`
	Kind     string    `json:"kind"`
	StartsAt time.Time `json:"starts_at"`
	EndsAt   time.Time `json:"ends_at"`
	Seen     bool      `json:"seen"`
}

// ListView é o GET /festas. Now: a hora do servidor.
type ListView struct {
	Now    time.Time `json:"now"`
	Festas []View    `json:"festas"`
}

// SeenView é o POST /festas/:id/vista. First: esta foi a primeira vez da
// conta, em qualquer aparelho; só quem recebe first mostra a festa.
type SeenView struct {
	First bool `json:"first"`
}

var (
	ErrNotEligible = errors.New("festa é só para quem tem conta")
	ErrNotFound    = errors.New("festa não encontrada")
	ErrClosed      = errors.New("a festa não está aberta agora")
)
