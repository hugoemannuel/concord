// Package agegate cuida do aviso de idade dos canais 18+: a pessoa declara, uma
// vez só, que tem 18 anos ou mais (docs/adr/0111). É declaração, não verificação
// de idade; a única coisa que o servidor confere é a data de nascimento que a
// própria pessoa cadastrou.
package agegate

import (
	"errors"
	"time"
)

// Status: onde a pessoa está no aviso. Só ela mesma recebe isto.
type Status string

const (
	// StatusNone: ainda não confirmou (ou desfez).
	StatusNone Status = "none"
	// StatusConfirmed: confirmou e entra nos canais 18+.
	StatusConfirmed Status = "confirmed"
	// StatusUnderage: a data de nascimento cadastrada diz menos de 18 anos.
	StatusUnderage Status = "underage"
	// StatusWaiting: trocou ou apagou uma data de menor há menos de 30 dias.
	StatusWaiting Status = "waiting"
)

var (
	ErrUnderage = errors.New("Sua data de nascimento diz que você tem menos de 18 anos.")
	ErrWaiting  = errors.New("Você mudou sua data de nascimento há pouco tempo. Dá para confirmar depois de 30 dias da mudança.")
)

// State é a resposta das rotas e do evento age_gate:update.
type State struct {
	Status Status `json:"status"`
	// AvailableAt: quando dá para confirmar (só em StatusWaiting).
	AvailableAt *time.Time `json:"available_at,omitempty"`
}

// Record: o que o banco guarda sobre a pessoa para esta regra.
type Record struct {
	BirthDay, BirthMonth, BirthYear *int
	ConfirmedAt                     *time.Time
	HoldUntil                       *time.Time
}
