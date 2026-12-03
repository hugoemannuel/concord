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

// Linked: quais destas pessoas informaram uma conta (só o banco, sem a
// Riot). Id que não é uuid fica de fora.
func (r *Repository) Linked(ctx context.Context, userIDs []string) ([]string, error) {
	ids := validIDs(userIDs)
	if len(ids) == 0 {
		return nil, nil
	}
	rows, _ := r.db.Query(ctx, `SELECT user_id::text FROM riot_contas WHERE user_id = ANY($1::uuid[]) ORDER BY user_id`, ids)
	return pgx.CollectRows(rows, pgx.RowTo[string])
}

// validIDs: só os ids que são uuid (o resto quebraria o ::uuid[]).
func validIDs(ids []string) []string {
	out := make([]string, 0, len(ids))
	for _, id := range ids {
		if uuid.Validate(id) == nil {
			out = append(out, id)
		}
	}
	return out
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
