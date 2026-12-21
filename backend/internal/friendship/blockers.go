package friendship

import (
	"context"

	"github.com/jackc/pgx/v5"
)

// BlockersOf: quem, entre userIDs, bloqueou targetID (a chamada em grupo não toca
// para quem bloqueou quem está ligando).
func (s *Service) BlockersOf(ctx context.Context, targetID string, userIDs []string) ([]string, error) {
	return s.repository.BlockersOf(ctx, targetID, userIDs)
}

func (r *Repository) BlockersOf(ctx context.Context, targetID string, userIDs []string) ([]string, error) {
	rows, err := r.db.Query(
		ctx,
		`SELECT blocker_id::text FROM user_blocks WHERE blocked_id = $1 AND blocker_id = ANY($2::uuid[])`,
		targetID,
		userIDs,
	)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
