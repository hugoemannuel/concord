package rankprivacy

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

func (r *Repository) ShowInRankings(ctx context.Context, userID string) (bool, error) {
	var show bool
	if err := r.db.QueryRow(ctx, `SELECT show_in_rankings FROM users WHERE id = $1`, userID).Scan(&show); err != nil {
		return false, fmt.Errorf("ler aparecer nos ranks: %w", err)
	}
	return show, nil
}

// SetShowInRankings grava a opção e devolve o valor de antes.
func (r *Repository) SetShowInRankings(ctx context.Context, userID string, show bool) (bool, error) {
	var before bool
	err := r.db.QueryRow(ctx, `
		UPDATE users u SET show_in_rankings = $2
		FROM (SELECT show_in_rankings FROM users WHERE id = $1 FOR UPDATE) prev
		WHERE u.id = $1
		RETURNING prev.show_in_rankings`, userID, show).Scan(&before)
	if err != nil {
		return false, fmt.Errorf("gravar aparecer nos ranks: %w", err)
	}
	return before, nil
}
