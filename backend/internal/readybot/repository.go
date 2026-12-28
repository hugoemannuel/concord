package readybot

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

func (r *Repository) Official(ctx context.Context) (o Official, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT s.id::text, s.owner_id::text FROM servers s JOIN users u ON u.id = s.owner_id
		WHERE s.official AND u.active AND u.suspended_at IS NULL`).Scan(&o.ServerID, &o.OwnerID)
	if errors.Is(err, pgx.ErrNoRows) {
		return Official{}, nil
	}
	return o, err
}

func (r *Repository) State(ctx context.Context, key string) (botID string, finished bool, err error) {
	err = r.db.QueryRow(ctx, `SELECT COALESCE(bot_id::text, ''), finished_at IS NOT NULL FROM ready_bots WHERE key = $1`, key).Scan(&botID, &finished)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", false, nil
	}
	return botID, finished, err
}

func (r *Repository) Started(ctx context.Context, key, botID string) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO ready_bots (key, bot_id) VALUES ($1, $2)
		ON CONFLICT (key) DO UPDATE SET bot_id = EXCLUDED.bot_id`, key, botID)
	return err
}

func (r *Repository) Finished(ctx context.Context, key string) error {
	_, err := r.db.Exec(ctx, `UPDATE ready_bots SET finished_at = now() WHERE key = $1`, key)
	return err
}
