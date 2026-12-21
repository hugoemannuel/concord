package call

import (
	"errors"
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"
)

// Limite do toque: ligar sem parar para a mesma pessoa, na DM ou no grupo, toca
// no máximo maxRings vezes a cada ringWindow. Conta por conversa e por quem é
// chamado (no grupo, várias pessoas ligando somam). Atender zera.

const (
	maxRings   = 5
	ringWindow = 10 * time.Minute
	// maxRingKeys: teto de memória do limite.
	maxRingKeys = 10_000
)

// ErrRingLimit: com maiúscula, o app mostra o texto como veio.
var ErrRingLimit = errors.New("Você já ligou várias vezes seguidas. Espere alguns minutos para ligar de novo.")

func newRingState() ringState {
	return ringState{
		limit:  ratelimit.New(maxRings, ringWindow, maxRingKeys),
		groups: make(map[string]*groupRoom),
	}
}

func ringKey(conversationID, userID string) string { return conversationID + ":" + userID }

// allow conta mais um toque; false se a pessoa já foi chamada demais.
func (r *ringState) allow(conversationID, userID string) bool {
	_, ok := r.limit.Allow(ringKey(conversationID, userID))
	return ok
}

// allowGroup: o toque mudo tem conta própria. Senão, quem foi bloqueado gastaria a
// de quem o bloqueou e o grupo inteiro ficaria sem poder chamá-lo.
func (r *ringState) allowGroup(conversationID string, t ringTarget) bool {
	if t.silent {
		return r.allow("mudo:"+conversationID, t.userID)
	}
	return r.allow(conversationID, t.userID)
}

func (r *ringState) limited(conversationID, userID string) bool {
	_, blocked := r.limit.Blocked(ringKey(conversationID, userID))
	return blocked
}

// answered: atendeu ou entrou, a conta recomeça.
func (r *ringState) answered(conversationID, userID string) {
	r.limit.Reset(ringKey(conversationID, userID))
}
