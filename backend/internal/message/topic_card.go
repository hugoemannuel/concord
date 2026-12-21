package message

import (
	"context"
	"time"

	"gin-quickstart/backend/internal/channel"

	"github.com/jackc/pgx/v5"
)

// TopicCard: o cartão do tópico na mensagem que o abriu.
type TopicCard struct {
	ID             string    `json:"id"`
	Name           string    `json:"name"`
	MessageCount   int       `json:"message_count"`
	LastActivityAt time.Time `json:"last_activity_at"`
	Archived       bool      `json:"archived"`
	Locked         bool      `json:"locked"`
}

// AttachTopics preenche Topic nas mensagens que abriram um tópico (uma query
// por página).
func (r *Repository) AttachTopics(ctx context.Context, messages []Message) error {
	if len(messages) == 0 {
		return nil
	}
	ids := make([]string, len(messages))
	index := make(map[string]int, len(messages))
	for i, m := range messages {
		ids[i], index[m.ID] = m.ID, i
	}
	rows, err := r.db.Query(ctx, `
		SELECT t.source_message_id::text, c.id::text, c.name, t.message_count, t.last_activity_at, `+channel.TopicArchivedSQL+`, t.locked
		FROM topics t JOIN channels c ON c.id = t.channel_id
		WHERE t.source_message_id = ANY($1::uuid[])`, ids)
	if err != nil {
		return err
	}
	var source string
	var card TopicCard
	_, err = pgx.ForEachRow(rows, []any{&source, &card.ID, &card.Name, &card.MessageCount, &card.LastActivityAt, &card.Archived, &card.Locked}, func() error {
		found := card
		messages[index[source]].Topic = &found
		return nil
	})
	return err
}
