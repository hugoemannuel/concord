package riot

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Repository guarda as contas informadas (riot_contas).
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
	err := r.db.QueryRow(ctx, `SELECT riot_id, puuid, plataforma, criado_em FROM riot_contas WHERE user_id = $1`, userID).
		Scan(&a.RiotID, &a.PUUID, &a.Platform, &a.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return Account{}, false, nil
	}
	return a, err == nil, err
}

// Save grava (ou troca) a conta da pessoa.
func (r *Repository) Save(ctx context.Context, a Account) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO riot_contas (user_id, riot_id, puuid, plataforma) VALUES ($1, $2, $3, $4)
		ON CONFLICT (user_id) DO UPDATE SET riot_id = EXCLUDED.riot_id, puuid = EXCLUDED.puuid,
			plataforma = EXCLUDED.plataforma, criado_em = NOW()`,
		a.UserID, a.RiotID, a.PUUID, a.Platform)
	return err
}

// Delete apaga a conta da pessoa (sem conta, nada acontece).
func (r *Repository) Delete(ctx context.Context, userID string) error {
	_, err := r.db.Exec(ctx, `DELETE FROM riot_contas WHERE user_id = $1`, userID)
	return err
}
