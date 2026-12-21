package agegate

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// Load: a data de nascimento e a declaração da pessoa.
func (r *Repository) Load(ctx context.Context, userID string) (Record, error) {
	var rec Record
	err := r.db.QueryRow(ctx, `
		SELECT u.birthday_day, u.birthday_month, u.birthday_year, g.confirmed_at, g.hold_until
		FROM users u LEFT JOIN user_age_gate g ON g.user_id = u.id
		WHERE u.id = $1`, userID,
	).Scan(&rec.BirthDay, &rec.BirthMonth, &rec.BirthYear, &rec.ConfirmedAt, &rec.HoldUntil)
	if err != nil {
		return Record{}, fmt.Errorf("ler o aviso de idade: %w", err)
	}
	return rec, nil
}

// Confirm guarda a declaração (confirmar de novo mantém a primeira data).
func (r *Repository) Confirm(ctx context.Context, userID string) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO user_age_gate (user_id, confirmed_at) VALUES ($1, NOW())
		ON CONFLICT (user_id) DO UPDATE SET confirmed_at = COALESCE(user_age_gate.confirmed_at, NOW())`, userID)
	return err
}

// Undo apaga a declaração. A linha fica se guarda a carência da data trocada:
// desfazer não pode servir de atalho.
func (r *Repository) Undo(ctx context.Context, userID string) error {
	_, err := r.db.Exec(ctx, `UPDATE user_age_gate SET confirmed_at = NULL WHERE user_id = $1`, userID)
	return err
}

// RestrictedServers: os servidores da pessoa que têm canal 18+.
func (r *Repository) RestrictedServers(ctx context.Context, userID string) ([]string, error) {
	rows, err := r.db.Query(ctx, `
		SELECT sm.server_id::text FROM server_members sm
		WHERE sm.user_id = $1
		AND EXISTS (SELECT 1 FROM channels c WHERE c.server_id = sm.server_id AND c.age_restricted)`, userID)
	if err != nil {
		return nil, fmt.Errorf("servidores com canal 18+: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
