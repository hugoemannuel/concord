package topic

import (
	"context"

	"gin-quickstart/backend/internal/channel"

	"github.com/jackc/pgx/v5"
)

// Quem participa do tópico, e o que muda nele a cada mensagem.

func (r *Repository) ids(ctx context.Context, sql string, args ...any) ([]string, error) {
	rows, err := r.db.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}

// Members: os participantes, de quem entrou primeiro para o último.
func (r *Repository) Members(ctx context.Context, id string, limit int) ([]string, error) {
	return r.ids(ctx, `SELECT user_id::text FROM topic_members WHERE topic_id = $1 ORDER BY joined_at, user_id LIMIT $2`, id, limit)
}

// AllMembers: todos os participantes (para entregar a mensagem).
func (r *Repository) AllMembers(ctx context.Context, id string) ([]string, error) {
	return r.ids(ctx, `SELECT user_id::text FROM topic_members WHERE topic_id = $1`, id)
}

// Join põe as pessoas no tópico e devolve só as que não estavam.
func (r *Repository) Join(ctx context.Context, id string, userIDs ...string) ([]string, error) {
	return r.ids(ctx, `INSERT INTO topic_members (topic_id, user_id) SELECT $1, u::uuid FROM unnest($2::text[]) u
		ON CONFLICT DO NOTHING RETURNING user_id::text`, id, userIDs)
}

// Leave tira a pessoa; diz se ela estava.
func (r *Repository) Leave(ctx context.Context, id, userID string) (bool, error) {
	tag, err := r.db.Exec(ctx, `DELETE FROM topic_members WHERE topic_id = $1 AND user_id = $2`, id, userID)
	return tag.RowsAffected() > 0, err
}

// Touch conta a mensagem nova e reabre o tópico arquivado (menos o fechado por
// moderador). reopened: ele estava fora da lista e voltou.
func (r *Repository) Touch(ctx context.Context, id string) (reopened bool, err error) {
	err = r.db.QueryRow(ctx, `
		WITH antes AS (SELECT `+channel.TopicArchivedSQL+` AND NOT t.locked AS volta FROM topics t WHERE t.channel_id = $1 FOR UPDATE)
		UPDATE topics SET message_count = message_count + 1, last_activity_at = now(),
			closed_at = CASE WHEN locked THEN closed_at END
		FROM antes WHERE channel_id = $1 RETURNING antes.volta`, id).Scan(&reopened)
	return reopened, err
}

// Untouch desconta a mensagem apagada.
func (r *Repository) Untouch(ctx context.Context, id string) error {
	_, err := r.db.Exec(ctx, `UPDATE topics SET message_count = GREATEST(message_count - 1, 0) WHERE channel_id = $1`, id)
	return err
}
