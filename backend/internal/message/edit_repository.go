package message

import (
	"context"

	"github.com/jackc/pgx/v5"
)

// ContentUpdate é o que uma edição grava na mensagem do autor.
type ContentUpdate struct {
	ID              string
	AuthorID        string
	Content         string
	MentionEveryone *string
	MentionRoles    []RoleMention
	// Rich: como a parte rica fica (o nome, a foto e a interação não mudam).
	Rich Rich
}

// UpdateContent troca o conteúdo de uma mensagem do autor e marca edited_at.
// Mensagem de outro autor (ou que sumiu) não muda e dá ErrMessageNotFound.
func (r *Repository) UpdateContent(ctx context.Context, u ContentUpdate) error {
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		tag, err := tx.Exec(
			ctx,
			`
			UPDATE messages
			SET content = $3, mention_everyone = $4, mention_roles = $5, edited_at = NOW(),
				embeds = $6, components = $7, content_is_fallback = $8, suppress_mentions = $9
			WHERE id = $1 AND author_id = $2
			`,
			u.ID, u.AuthorID, u.Content, u.MentionEveryone, mentionRolesJSON(u.MentionRoles),
			jsonOrNull(u.Rich.Embeds, len(u.Rich.Embeds) > 0), jsonOrNull(u.Rich.Components, len(u.Rich.Components) > 0),
			u.Rich.ContentIsFallback, u.Rich.SuppressMentions,
		)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			return ErrMessageNotFound
		}
		return relinkImages(ctx, tx, u.ID, u.Rich)
	})
}

// relinkImages solta as imagens que saíram na edição e prende as novas.
func relinkImages(ctx context.Context, tx pgx.Tx, messageID string, r Rich) error {
	keep := r.imageIDs()
	if keep == nil {
		keep = []string{}
	}
	if _, err := tx.Exec(ctx, `DELETE FROM message_external_images WHERE message_id = $1 AND image_id <> ALL($2::uuid[])`, messageID, keep); err != nil {
		return err
	}
	return linkImages(ctx, tx, messageID, r)
}
