package badge

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// counterColumn: a coluna de user_badge_stats da categoria (só as de
// counterColumns; o nome nunca vem de quem chama).
func counterColumn(category string) (string, error) {
	column, ok := counterColumns[category]
	if !ok {
		return "", fmt.Errorf("badge %q não tem contador", category)
	}
	return column, nil
}

// CountOf lê a contagem da categoria de uma pessoa (0 se ela nunca somou).
func (r *Repository) CountOf(ctx context.Context, userID, category string) (int64, error) {
	column, err := counterColumn(category)
	if err != nil {
		return 0, err
	}
	var total int64
	err = r.db.QueryRow(ctx, `SELECT `+column+` FROM user_badge_stats WHERE user_id = $1`, userID).Scan(&total)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, nil
	}
	return total, err
}

// CountsAtLeast: entre userIDs, quem tem a contagem da categoria em min ou
// mais (uma consulta só, pela chave de user_badge_stats).
func (r *Repository) CountsAtLeast(ctx context.Context, category string, userIDs []string, min int64) (map[string]bool, error) {
	column, err := counterColumn(category)
	if err != nil {
		return nil, err
	}
	// Erro do Query volta pelo CollectRows (idioma do pgx).
	rows, _ := r.db.Query(ctx, `
		SELECT user_id::text FROM user_badge_stats
		WHERE user_id = ANY($1::uuid[]) AND `+column+` >= $2`, userIDs, min)
	ids, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, fmt.Errorf("contagem de %s: %w", category, err)
	}
	return idSet(ids), nil
}
