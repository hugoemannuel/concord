package cs2

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Repository guarda as contas informadas (cs2_contas).
type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// Get: a conta da pessoa; false se ela não informou.
func (r *Repository) Get(ctx context.Context, userID string) (Account, bool, error) {
	if uuid.Validate(userID) != nil {
		return Account{}, false, nil
	}
	a := Account{UserID: userID}
	err := r.db.QueryRow(ctx, `SELECT faceit_nickname, faceit_player_id, criado_em FROM cs2_contas WHERE user_id = $1`, userID).
		Scan(&a.Nickname, &a.PlayerID, &a.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return Account{}, false, nil
	}
	return a, err == nil, err
}

// Linked: quais destas pessoas informaram uma conta (só o banco). Id que
// não é uuid fica de fora.
func (r *Repository) Linked(ctx context.Context, userIDs []string) ([]string, error) {
	ids := make([]string, 0, len(userIDs))
	for _, id := range userIDs {
		if uuid.Validate(id) == nil {
			ids = append(ids, id)
		}
	}
	if len(ids) == 0 {
		return nil, nil
	}
	rows, _ := r.db.Query(ctx, `SELECT user_id::text FROM cs2_contas WHERE user_id = ANY($1::uuid[]) ORDER BY user_id`, ids)
	return pgx.CollectRows(rows, pgx.RowTo[string])
}

// Save grava (ou troca) a conta da pessoa.
func (r *Repository) Save(ctx context.Context, a Account) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO cs2_contas (user_id, faceit_nickname, faceit_player_id) VALUES ($1, $2, $3)
		ON CONFLICT (user_id) DO UPDATE SET faceit_nickname = EXCLUDED.faceit_nickname,
			faceit_player_id = EXCLUDED.faceit_player_id, criado_em = NOW()`,
		a.UserID, a.Nickname, a.PlayerID)
	return err
}

// Delete apaga a conta da pessoa (sem conta, nada acontece).
func (r *Repository) Delete(ctx context.Context, userID string) error {
	_, err := r.db.Exec(ctx, `DELETE FROM cs2_contas WHERE user_id = $1`, userID)
	return err
}
