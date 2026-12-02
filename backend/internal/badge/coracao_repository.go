package badge

import (
	"context"

	"github.com/jackc/pgx/v5"
)

// ReplaceCoracao troca, numa transação, o top 10 da campanha em badge_coracao
// pela lista ranked (posição = ordem) e devolve quem estava antes.
func (r *Repository) ReplaceCoracao(ctx context.Context, campaign string, ranked []string) ([]string, error) {
	var before []string
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		rows, err := tx.Query(ctx, `DELETE FROM badge_coracao WHERE campanha = $1 RETURNING user_id::text`, campaign)
		if err != nil {
			return err
		}
		before, err = pgx.CollectRows(rows, pgx.RowTo[string])
		if err != nil {
			return err
		}
		for i, id := range ranked {
			if _, err := tx.Exec(ctx, `INSERT INTO badge_coracao (campanha, posicao, user_id) VALUES ($1, $2, $3)`, campaign, i+1, id); err != nil {
				return err
			}
		}
		return nil
	})
	return before, err
}
