package gamesuggestion

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

func (r *Repository) Insert(ctx context.Context, s Suggestion) error {
	_, err := r.db.Exec(ctx, `INSERT INTO sugestoes_jogos (id, user_id, jogo, criado_em) VALUES ($1, $2, $3, $4)`,
		s.ID, s.UserID, s.Game, s.CreatedAt)
	return err
}

// Recent: as últimas sugestões com quem sugeriu, do mais novo ao mais antigo.
func (r *Repository) Recent(ctx context.Context, limit int) ([]Suggestion, error) {
	rows, err := r.db.Query(ctx, `
		SELECT s.id, s.jogo, s.user_id, u.username, u.display_name, s.criado_em
		FROM sugestoes_jogos s JOIN users u ON u.id = s.user_id
		ORDER BY s.criado_em DESC, s.id LIMIT $1`, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Suggestion, error) {
		var s Suggestion
		err := row.Scan(&s.ID, &s.Game, &s.UserID, &s.Username, &s.DisplayName, &s.CreatedAt)
		return s, err
	})
}
