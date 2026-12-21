package message

import (
	"context"
	"fmt"
	"slices"

	"github.com/jackc/pgx/v5"
)

// Reações: pôr, tirar e agrupar por mensagem (emoji, quantos, quem).

// AddReaction põe a reação, ou troca a forma (normal/super) da que a pessoa já
// tem com esse emoji; diz se algo mudou. Uma 21ª reação diferente volta ErrTooManyReactions
// (MaxDistinctReactions). A linha da mensagem fica travada na transação para
// duas reações novas ao mesmo tempo não passarem juntas do limite.
func (r *Repository) AddReaction(ctx context.Context, messageID string, userID string, in ReactionInput) (bool, error) {
	var changed bool
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		var err error
		changed, err = addReactionTx(ctx, tx, messageID, userID, in)
		return err
	})
	return changed, err
}

func addReactionTx(ctx context.Context, tx pgx.Tx, messageID string, userID string, in ReactionInput) (bool, error) {
	distinct, present, err := lockedReactionCount(ctx, tx, messageID, in.Emoji)
	if err != nil {
		return false, err
	}
	if !canAddReaction(distinct, present) {
		return false, ErrTooManyReactions
	}
	return upsertReaction(ctx, tx, messageID, userID, in)
}

// lockedReactionCount trava a mensagem e conta os emojis distintos dela, e se
// `emoji` já é um deles.
func lockedReactionCount(ctx context.Context, tx pgx.Tx, messageID string, emoji string) (int, bool, error) {
	if _, err := tx.Exec(ctx, `SELECT 1 FROM messages WHERE id = $1 FOR UPDATE`, messageID); err != nil {
		return 0, false, fmt.Errorf("travar mensagem: %w", err)
	}
	var distinct int
	var present bool
	err := tx.QueryRow(ctx, `
		SELECT COUNT(DISTINCT emoji), COALESCE(BOOL_OR(emoji = $2), FALSE)
		FROM message_reactions
		WHERE message_id = $1
	`, messageID, emoji).Scan(&distinct, &present)
	return distinct, present, err
}

// upsertReaction: uma linha por pessoa e emoji. A outra forma pedida troca a
// coluna; a mesma forma, ou sem forma (app antigo), não muda nada.
func upsertReaction(ctx context.Context, tx pgx.Tx, messageID string, userID string, in ReactionInput) (bool, error) {
	tag, err := tx.Exec(
		ctx,
		`
		INSERT INTO message_reactions AS r (message_id, user_id, emoji, super)
		VALUES ($1, $2, $3, COALESCE($4::boolean, FALSE))
		ON CONFLICT (message_id, user_id, emoji) DO UPDATE
		SET super = EXCLUDED.super
		WHERE $4::boolean IS NOT NULL AND r.super <> EXCLUDED.super
		`,
		messageID,
		userID,
		in.Emoji,
		in.Super,
	)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}

// HasReaction: alguém já reagiu com este emoji nesta mensagem?
func (r *Repository) HasReaction(ctx context.Context, messageID string, emoji string) (bool, error) {
	var present bool
	err := r.db.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM message_reactions WHERE message_id = $1 AND emoji = $2)`,
		messageID, emoji,
	).Scan(&present)
	return present, err
}

func (r *Repository) RemoveReaction(ctx context.Context, messageID string, userID string, emoji string) (bool, error) {
	tag, err := r.db.Exec(
		ctx,
		`DELETE FROM message_reactions WHERE message_id = $1 AND user_id = $2 AND emoji = $3`,
		messageID,
		userID,
		emoji,
	)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}

// attachReactions preenche as reações das mensagens (lista vazia em quem não tem).
func (r *Repository) attachReactions(ctx context.Context, messages []Message) error {
	if len(messages) == 0 {
		return nil
	}
	rows, err := r.reactionRows(ctx, messageIDs(messages))
	if err != nil {
		return err
	}
	fillReactions(messages, GroupReactions(rows))
	return nil
}

func (r *Repository) reactionRows(ctx context.Context, ids []string) ([]ReactionRow, error) {
	rows, err := r.db.Query(ctx, `
		SELECT message_id, user_id, emoji, super
		FROM message_reactions
		WHERE message_id = ANY($1::uuid[])
		ORDER BY created_at ASC
	`, ids)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (ReactionRow, error) {
		var out ReactionRow
		err := row.Scan(&out.MessageID, &out.UserID, &out.Emoji, &out.Super)
		return out, err
	})
}

func messageIDs(messages []Message) []string {
	ids := make([]string, len(messages))
	for i, m := range messages {
		ids[i] = m.ID
	}
	return ids
}

func fillReactions(messages []Message, grouped map[string][]ReactionSummary) {
	for i := range messages {
		if summaries, ok := grouped[messages[i].ID]; ok {
			messages[i].Reactions = summaries
		} else if messages[i].Reactions == nil {
			messages[i].Reactions = []ReactionSummary{}
		}
	}
}

// GroupReactions junta as linhas por mensagem e emoji, na ordem em que chegaram.
func GroupReactions(rows []ReactionRow) map[string][]ReactionSummary {
	byMessage := make(map[string][]ReactionSummary)
	for _, row := range rows {
		summaries := byMessage[row.MessageID]
		i := slices.IndexFunc(summaries, func(s ReactionSummary) bool { return s.Emoji == row.Emoji })
		if i < 0 {
			i = len(summaries)
			summaries = append(summaries, ReactionSummary{Emoji: row.Emoji})
		}
		summaries[i].include(row)
		byMessage[row.MessageID] = summaries
	}
	return byMessage
}

// include soma a pessoa ao emoji, uma vez só; super é só a forma dela.
func (s *ReactionSummary) include(row ReactionRow) {
	if slices.Contains(s.UserIDs, row.UserID) {
		return
	}
	s.UserIDs = append(s.UserIDs, row.UserID)
	s.Count = len(s.UserIDs)
	if row.Super {
		s.SuperUserIDs = append(s.SuperUserIDs, row.UserID)
	}
}
