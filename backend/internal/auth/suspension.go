package auth

import (
	"context"
	"fmt"
)

// Suspensão de conta pelo painel do time (docs/adr/0097-painel-do-time-em-admin.md).
// Vale num ponto só: a consulta da versão da sessão (TokenVersion) devolve
// ErrAccountSuspended, que também é ErrSessionRevoked. Assim o token de acesso,
// o WebSocket, o refresh e a emissão de tokens novos recusam a conta; o login
// responde 403 com o código account_suspended (só depois da senha certa).

// ErrAccountSuspended: a conta está suspensa (users.suspended_at).
var ErrAccountSuspended = fmt.Errorf("conta suspensa: %w", ErrSessionRevoked)

// Suspend suspende a conta e encerra todas as sessões dela na hora (tokens e
// WebSocket). changed = false se já estava suspensa ou não existe.
func (s *Service) Suspend(ctx context.Context, userID string) (bool, error) {
	changed, err := s.repository.SetSuspended(ctx, userID, true)
	if err != nil || !changed {
		return false, err
	}
	return true, s.RevokeAllSessions(ctx, userID)
}

// Reactivate tira a suspensão; a pessoa volta a entrar pelo login.
func (s *Service) Reactivate(ctx context.Context, userID string) (bool, error) {
	changed, err := s.repository.SetSuspended(ctx, userID, false)
	if err != nil {
		return false, err
	}
	s.ForgetSession(userID)
	return changed, nil
}
