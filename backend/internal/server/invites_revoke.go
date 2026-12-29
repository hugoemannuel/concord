package server

import "context"

// inviteRevokeStore: limpeza do código fixo e dos convites diretos pendentes.
type inviteRevokeStore interface {
	ClearInviteCode(ctx context.Context, serverID string) (bool, error)
	CancelPendingInvites(ctx context.Context, serverID string) (int64, error)
}

func (s *Service) inviteRevokeStore() inviteRevokeStore {
	if s.inviteRevoke != nil {
		return s.inviteRevoke
	}
	return s.repository
}

// RevokeServerInvites limpa o código fixo de convite do servidor, cancela os
// convites diretos pendentes e esquece o cache de prévias do servidor.
func (s *Service) RevokeServerInvites(ctx context.Context, serverID string) (codeCleared bool, invitesCancelled int64, err error) {
	store := s.inviteRevokeStore()
	codeCleared, err = store.ClearInviteCode(ctx, serverID)
	if err != nil {
		return false, 0, err
	}
	invitesCancelled, err = store.CancelPendingInvites(ctx, serverID)
	if err != nil {
		return codeCleared, 0, err
	}
	s.previews.forgetServer(serverID)
	return codeCleared, invitesCancelled, nil
}

// ClearInviteCode apaga o código fixo de convite do servidor (true se havia código).
func (r *Repository) ClearInviteCode(ctx context.Context, serverID string) (bool, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE servers SET invite_code = NULL, updated_at = NOW()
		WHERE id = $1 AND invite_code IS NOT NULL`, serverID)
	return tag.RowsAffected() > 0, err
}

// CancelPendingInvites marca como declined todos os convites pendentes do servidor.
func (r *Repository) CancelPendingInvites(ctx context.Context, serverID string) (int64, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE server_invites
		SET status = 'declined', responded_at = NOW()
		WHERE server_id = $1 AND status = 'pending'`, serverID)
	return tag.RowsAffected(), err
}
