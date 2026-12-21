package channel

import (
	"errors"

	"gin-quickstart/backend/internal/audit"
)

// Limite de pessoas no canal de voz (ADR 0111). Aqui só o valor; quem barra a
// entrada é o pacote call (call/capacity.go).

// MaxUserLimit: o maior limite que dá para escolher (0 = sem limite).
const MaxUserLimit = 99

// ErrInvalidUserLimit: fora de 0 a 99, ou limite num canal que não é de voz.
var ErrInvalidUserLimit = errors.New("invalid user limit")

// validUserLimit: 0 a 99 no canal de voz; nos outros, só 0.
func validUserLimit(chType string, limit int) bool {
	if chType != TypeVoice {
		return limit == 0
	}
	return limit >= 0 && limit <= MaxUserLimit
}

// limitChange: o limite com que o canal nasceu, para a auditoria (nada se é 0).
func limitChange(changes []audit.Change, ch *Channel) []audit.Change {
	if ch.UserLimit == 0 {
		return changes
	}
	return append(changes, audit.Change{Field: "user_limit", After: ch.UserLimit})
}
