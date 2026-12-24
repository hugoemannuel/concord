package botapp

import (
	"context"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// MemberServers: os servidores da pessoa e se cada um já tem o bot.
func (r *Repository) MemberServers(ctx context.Context, userID, botID string) ([]Target, error) {
	rows, err := r.db.Query(ctx, `
		SELECT s.id::text, s.name, s.icon_url,
			EXISTS (SELECT 1 FROM bot_installs i WHERE i.server_id = s.id AND i.bot_id = $2)
		FROM server_members m JOIN servers s ON s.id = m.server_id
		WHERE m.user_id = $1 ORDER BY lower(s.name), s.id LIMIT $3`, userID, botID, maxTargets)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Target, error) {
		var t Target
		err := row.Scan(&t.ID, &t.Name, &t.IconURL, &t.Installed)
		return t, err
	})
}

// SharesServer: a pessoa está em algum servidor com este bot.
func (r *Repository) SharesServer(ctx context.Context, userID, botID string) (bool, error) {
	if uuid.Validate(userID) != nil {
		return false, nil
	}
	var shares bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM bot_installs i JOIN server_members m ON m.server_id = i.server_id
			WHERE i.bot_id = $2 AND m.user_id = $1)`, userID, botID).Scan(&shares)
	return shares, err
}
