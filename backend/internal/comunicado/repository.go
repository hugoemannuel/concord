package comunicado

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// ActiveAccountIDs: toda conta de gente que ainda vale (sem bots, sem
// visitantes e sem contas desativadas), da mais antiga à mais nova.
func (r *Repository) ActiveAccountIDs(ctx context.Context) ([]string, error) {
	rows, err := r.db.Query(ctx, `SELECT id::text FROM users WHERE active AND NOT is_bot AND NOT is_guest ORDER BY created_at, id`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
