package agenda

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Repository: scheduled_messages (repository_scheduled.go) e message_reminders
// (repository_reminders.go).
type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// notInDND: a pessoa pode receber o aviso agora; em Não perturbe ele espera.
const notInDND = `NOT EXISTS (SELECT 1 FROM users u WHERE u.id = t.user_id AND u.status = 'dnd')`

const (
	// keepSeen: quanto a mensagem que falhou e o lembrete ficam depois de vistos.
	keepSeen = 30 * 24 * time.Hour
	// keepUnseen: quanto a que falhou fica se a pessoa nunca abrir.
	keepUnseen = 90 * 24 * time.Hour
)

// Purge apaga o que já foi visto há tempo (e o texto que falhou e ninguém abriu).
func (r *Repository) Purge(ctx context.Context, now time.Time) error {
	if _, err := r.db.Exec(ctx, `
		DELETE FROM scheduled_messages
		WHERE status = 'failed' AND (seen_at < $1 OR failed_at < $2)`,
		now.Add(-keepSeen), now.Add(-keepUnseen)); err != nil {
		return err
	}
	_, err := r.db.Exec(ctx, `DELETE FROM message_reminders WHERE seen_at < $1`, now.Add(-keepSeen))
	return err
}

// affected roda o comando e diz se mudou alguma linha.
func (r *Repository) affected(ctx context.Context, sql string, args ...any) (bool, error) {
	tag, err := r.db.Exec(ctx, sql, args...)
	return err == nil && tag.RowsAffected() > 0, err
}

func collect[T any](rows pgx.Rows, err error, scan func(pgx.CollectableRow) (T, error)) ([]T, error) {
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, scan)
}
