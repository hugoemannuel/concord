package invitelink

import "context"

// revokeStore: o pedaço do Repository usado por RevokeAll (nos testes, um fake).
type revokeStore interface {
	DeleteAllLinks(ctx context.Context, serverID string) (int64, error)
	ClearName(ctx context.Context, serverID string) (string, error)
}

// RevokeAll apaga todos os links temporários de convite do servidor, limpa o
// link próprio (se houver) e esquece o cache de prévias do servidor.
func (s *Service) RevokeAll(ctx context.Context, serverID string) (linksDeleted int64, nameCleared bool, err error) {
	return revokeAll(ctx, s.repo, s.previews, serverID)
}

func revokeAll(ctx context.Context, store revokeStore, previews Previews, serverID string) (linksDeleted int64, nameCleared bool, err error) {
	linksDeleted, err = store.DeleteAllLinks(ctx, serverID)
	if err != nil {
		return 0, false, err
	}
	before, err := store.ClearName(ctx, serverID)
	if err != nil {
		return linksDeleted, false, err
	}
	nameCleared = before != ""
	if previews != nil {
		previews.ForgetInvitePreviews(serverID)
	}
	return linksDeleted, nameCleared, nil
}

// DeleteAllLinks apaga todos os convites com validade/limite do servidor.
func (r *Repository) DeleteAllLinks(ctx context.Context, serverID string) (int64, error) {
	tag, err := r.db.Exec(ctx, `DELETE FROM server_invite_links WHERE server_id = $1`, serverID)
	return tag.RowsAffected(), err
}
