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

const eventColumns = `id, kind, title, percent, starts_at, ends_at, manual, cancelled_at`

func scanEvent(row pgx.Row) (Event, error) {
	var e Event
	err := row.Scan(&e.ID, &e.Kind, &e.Title, &e.Percent, &e.StartsAt, &e.EndsAt, &e.Manual, &e.CancelledAt)
	return e, err
}

func (r *Repository) queryOne(ctx context.Context, sql string, args ...any) (*Event, error) {
	e, err := scanEvent(r.db.QueryRow(ctx, sql, args...))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &e, nil
}

// LatestNonCancelledDrawn: o último sorteado não cancelado (nil = nenhum).
func (r *Repository) LatestNonCancelledDrawn(ctx context.Context) (*Event, error) {
	return r.queryOne(ctx,
		`SELECT `+eventColumns+` FROM xp_events WHERE NOT manual AND cancelled_at IS NULL ORDER BY starts_at DESC LIMIT 1`)
}

// LatestStartedDrawn: o último sorteado que já começou (cancelado ou não),
// usado como âncora do minGap quando o futuro é cancelado.
func (r *Repository) LatestStartedDrawn(ctx context.Context, now time.Time) (*Event, error) {
	return r.queryOne(ctx,
		`SELECT `+eventColumns+` FROM xp_events WHERE NOT manual AND starts_at <= $1 ORDER BY starts_at DESC LIMIT 1`, now)
}

// FindByID busca um evento pelo ID (cancelado ou não; nil = não existe).
func (r *Repository) FindByID(ctx context.Context, id int64) (*Event, error) {
	return r.queryOne(ctx, `SELECT `+eventColumns+` FROM xp_events WHERE id = $1`, id)
}

// Pending: os não cancelados que ainda não acabaram, do mais cedo ao mais tarde.
func (r *Repository) Pending(ctx context.Context, now time.Time) ([]Event, error) {
	rows, err := r.db.Query(ctx,
		`SELECT `+eventColumns+` FROM xp_events
		WHERE cancelled_at IS NULL AND ends_at > $1 ORDER BY starts_at`, now)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Event, error) { return scanEvent(row) })
}

// History: os encerrados ou cancelados, do mais novo para o mais antigo.
func (r *Repository) History(ctx context.Context, now time.Time, limit int) ([]Event, error) {
	rows, err := r.db.Query(ctx,
		`SELECT `+eventColumns+` FROM xp_events
		WHERE ends_at <= $1 OR cancelled_at IS NOT NULL ORDER BY starts_at DESC LIMIT $2`, now, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Event, error) { return scanEvent(row) })
}

func (r *Repository) Insert(ctx context.Context, e Event) (Event, error) {
	err := r.db.QueryRow(ctx,
		`INSERT INTO xp_events (kind, title, percent, starts_at, ends_at, manual)
		VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
		e.Kind, e.Title, e.Percent, e.StartsAt, e.EndsAt, e.Manual).Scan(&e.ID)
	return e, err
}

// Update atualiza tipo, título, multiplicador e janela de um evento não cancelado.
func (r *Repository) Update(ctx context.Context, e Event) (Event, error) {
	updated, err := scanEvent(r.db.QueryRow(ctx,
		`UPDATE xp_events SET kind = $2, title = $3, percent = $4, starts_at = $5, ends_at = $6
		WHERE id = $1 AND cancelled_at IS NULL RETURNING `+eventColumns,
		e.ID, e.Kind, e.Title, e.Percent, e.StartsAt, e.EndsAt))
	if errors.Is(err, pgx.ErrNoRows) {
		return Event{}, ErrNotFound
	}
	return updated, err
}

func (r *Repository) Cancel(ctx context.Context, id int64) error {
	_, err := r.db.Exec(ctx, `UPDATE xp_events SET cancelled_at = NOW() WHERE id = $1 AND cancelled_at IS NULL`, id)
	return err
}
