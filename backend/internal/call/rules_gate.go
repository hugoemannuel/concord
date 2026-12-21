package call

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/permission"
)

// rulesError: entrar em call sem ter aceitado as regras do servidor (ADR 0119).
// Para o resto do app é um "sem CONNECT" (403), com a mensagem própria.
type rulesError struct{}

func (rulesError) Error() string { return permission.ErrRulesPending.Error() }

func (rulesError) Unwrap() error { return ErrNoConnect }

// ErrRulesPending: a pessoa ainda não aceitou as regras do servidor.
var ErrRulesPending error = rulesError{}

// connectRefusal: por que a pessoa não entra no canal de voz.
func connectRefusal(ctx context.Context, perms PermissionSource, channelID, userID string) error {
	if errors.Is(permission.Refusal(ctx, perms, channelID, userID), permission.ErrRulesPending) {
		return ErrRulesPending
	}
	return ErrNoConnect
}
