package message

import (
	"context"

	"github.com/jackc/pgx/v5"
)

// Preview: as mensagens pedidas com a origem, como na lista de favoritas, sem
// precisar estar nela (lembretes, ADR 0116). A de sala que a pessoa não lê
// mais vem com Unavailable; a apagada (ou vencida) não vem.
func (s *FavoriteService) Preview(ctx context.Context, userID string, messageIDs []string) ([]Favorite, error) {
	if len(messageIDs) == 0 {
		return nil, nil
	}
	favs, err := s.store.FindWithOrigin(ctx, userID, messageIDs)
	if err != nil {
		return nil, err
	}
	return favs, s.reveal(ctx, userID, favs)
}

// FindWithOrigin: as mensagens com a origem vista por userID (na DM, a outra pessoa).
func (r *Repository) FindWithOrigin(ctx context.Context, userID string, messageIDs []string) ([]Favorite, error) {
	rows, err := r.db.Query(ctx,
		`SELECT `+favoriteColumns+`
		FROM (SELECT $1::uuid AS user_id, id AS message_id, created_at FROM messages WHERE id = ANY($2::uuid[])) mf`+favoriteJoins+`
		WHERE `+notExpired,
		userID, messageIDs,
	)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Favorite, error) { return scanFavorite(row) })
}

// Exists diz se a mensagem já foi gravada (mesmo vencida).
func (r *Repository) Exists(ctx context.Context, messageID string) (bool, error) {
	var found bool
	err := r.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM messages WHERE id = $1)`, messageID).Scan(&found)
	return found, err
}
