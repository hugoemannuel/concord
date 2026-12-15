package joinrequest

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// PendingRequester diz quem fez o pedido requestID, se ele é do servidor e
// está pendente (o histórico de má conduta só aparece nesse caso, ADR 0100).
func (r *Repository) PendingRequester(ctx context.Context, serverID, requestID string) (string, bool, error) {
	var userID string
	err := r.db.QueryRow(ctx, `
		SELECT user_id::text FROM server_join_requests
		WHERE id = $1 AND server_id = $2 AND status = 'pending'`, requestID, serverID).Scan(&userID)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", false, nil
	}
	if err != nil {
		return "", false, fmt.Errorf("pedido pendente: %w", err)
	}
	return userID, true, nil
}

// HasPending diz se userID tem pedido de entrada pendente no servidor.
func (r *Repository) HasPending(ctx context.Context, serverID, userID string) (bool, error) {
	req, err := r.FindPending(ctx, serverID, userID)
	return req != nil, err
}
