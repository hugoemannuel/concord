package xpevent

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

const eventColumns = `id, kind, percent, starts_at, ends_at, manual`

func scanEvent(row pgx.Row) (Event, error) {
	var e Event
	err := row.Scan(&e.ID, &e.Kind, &e.Percent, &e.StartsAt, &e.EndsAt, &e.Manual)
	return e, err
}

// LatestDrawn: o último sorteado, cancelado ou não (nil = nenhum).
func (r *Repository) LatestDrawn(ctx context.Context) (*Event, error) {
	e, err := scanEvent(r.db.QueryRow(ctx,
		`SELECT `+eventColumns+` FROM xp_events WHERE NOT manual ORDER BY starts_at DESC LIMIT 1`))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &e, nil
}

// Pending: os não cancelados que ainda não acabaram, do mais cedo ao mais tarde.
func (r *Repository) Pending(ctx context.Context, now time.Time) ([]Event, error) {
	rows, err := r.db.Query(ctx,
		`SELECT `+eventColumns+` FROM xp_events
		WHERE cancelled_at IS NULL AND ends_at > $1 ORDER BY starts_at`, now)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Event
	for rows.Next() {
		e, err := scanEvent(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, e)
	}
	return out, rows.Err()
}

func (r *Repository) Insert(ctx context.Context, e Event) (Event, error) {
	err := r.db.QueryRow(ctx,
		`INSERT INTO xp_events (kind, percent, starts_at, ends_at, manual)
		VALUES ($1, $2, $3, $4, $5) RETURNING id`,
		e.Kind, e.Percent, e.StartsAt, e.EndsAt, e.Manual).Scan(&e.ID)
	return e, err
}

func (r *Repository) Cancel(ctx context.Context, id int64) error {
	_, err := r.db.Exec(ctx, `UPDATE xp_events SET cancelled_at = NOW() WHERE id = $1 AND cancelled_at IS NULL`, id)
	return err
}
