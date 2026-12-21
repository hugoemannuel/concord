package forum

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// Settings lê os ajustes; fórum que nunca foi ajustado tem os padrões.
func (r *Repository) Settings(ctx context.Context, channelID string) (Settings, error) {
	s := Settings{ChannelID: channelID, DefaultSort: SortActivity}
	err := r.db.QueryRow(ctx, `SELECT guidelines, default_sort, require_tag FROM forum_settings WHERE channel_id = $1`, channelID).
		Scan(&s.Guidelines, &s.DefaultSort, &s.RequireTag)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return s, err
	}
	rows, _ := r.db.Query(ctx, `SELECT id::text, name, emoji FROM forum_tags WHERE channel_id = $1 ORDER BY position, id`, channelID)
	s.Tags, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Tag])
	return s, err
}

// SaveSettings grava os ajustes e troca as etiquetas: a que veio com id
// continua (os posts dela ficam), a que não veio some, a sem id é nova.
func (r *Repository) SaveSettings(ctx context.Context, s Settings) error {
	ids := make([]string, len(s.Tags))
	names := make([]string, len(s.Tags))
	emojis := make([]string, len(s.Tags))
	for i, tag := range s.Tags {
		ids[i], names[i], emojis[i] = tagID(tag.ID), tag.Name, tag.Emoji
	}
	batch := &pgx.Batch{}
	batch.Queue(`INSERT INTO forum_settings (channel_id, guidelines, default_sort, require_tag) VALUES ($1, $2, $3, $4)
		ON CONFLICT (channel_id) DO UPDATE SET guidelines = EXCLUDED.guidelines, default_sort = EXCLUDED.default_sort, require_tag = EXCLUDED.require_tag`,
		s.ChannelID, s.Guidelines, s.DefaultSort, s.RequireTag)
	batch.Queue(`DELETE FROM forum_tags WHERE channel_id = $1 AND NOT (id::text = ANY($2))`, s.ChannelID, ids)
	batch.Queue(`INSERT INTO forum_tags (id, channel_id, name, emoji, position)
		SELECT t.id::uuid, $1, t.name, t.emoji, t.n - 1 FROM unnest($2::text[], $3::text[], $4::text[]) WITH ORDINALITY AS t(id, name, emoji, n)
		ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, emoji = EXCLUDED.emoji, position = EXCLUDED.position
		WHERE forum_tags.channel_id = EXCLUDED.channel_id`, s.ChannelID, ids, names, emojis)
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error { return tx.SendBatch(ctx, batch).Close() })
}

// tagID: o id que veio, ou um novo.
func tagID(id string) string {
	if uuid.Validate(id) != nil {
		return uuid.NewString()
	}
	return id
}

// MoveAttachments passa os anexos ainda sem mensagem de uma sala para a outra (o
// upload de um post é feito no fórum, antes de o tópico existir). Diz quantos.
func (r *Repository) MoveAttachments(ctx context.Context, userID, from, to string, ids []string) (int, error) {
	tag, err := r.db.Exec(ctx, `UPDATE message_attachments SET channel_id = $3
		WHERE id::text = ANY($4) AND uploader_id = $1 AND channel_id = $2 AND message_id IS NULL`, userID, from, to, ids)
	return int(tag.RowsAffected()), err
}

// SetFirstMessage guarda a mensagem que a lista mostra.
func (r *Repository) SetFirstMessage(ctx context.Context, topicID, messageID string) error {
	_, err := r.db.Exec(ctx, `UPDATE topics SET first_message_id = $2 WHERE channel_id = $1`, topicID, messageID)
	return err
}
