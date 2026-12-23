package festa

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

func (r *Repository) Seen(ctx context.Context, userID string, festaIDs []string) (map[string]bool, error) {
	rows, err := r.db.Query(ctx, `SELECT festa_id FROM festas_vistas WHERE user_id = $1 AND festa_id = ANY($2)`, userID, festaIDs)
	if err != nil {
		return nil, err
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, err
	}
	seen := make(map[string]bool, len(ids))
	for _, id := range ids {
		seen[id] = true
	}
	return seen, nil
}

// MarkSeen: a chave (pessoa, festa) decide quem foi o primeiro.
func (r *Repository) MarkSeen(ctx context.Context, userID, festaID string, at time.Time) (bool, error) {
	tag, err := r.db.Exec(ctx, `
		INSERT INTO festas_vistas (user_id, festa_id, vista_em) VALUES ($1, $2, $3)
		ON CONFLICT (user_id, festa_id) DO NOTHING`, userID, festaID, at)
	return err == nil && tag.RowsAffected() == 1, err
}
