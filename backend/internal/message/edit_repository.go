package message

import "context"

// ContentUpdate é o que uma edição grava na mensagem do autor.
type ContentUpdate struct {
	ID              string
	AuthorID        string
	Content         string
	MentionEveryone *string
	MentionRoles    []RoleMention
}

// UpdateContent troca o texto (e o mention_everyone e o mention_roles) de uma
// mensagem do autor e marca edited_at. Mensagem de outro autor (ou que sumiu) não muda e
// dá ErrMessageNotFound.
func (r *Repository) UpdateContent(ctx context.Context, u ContentUpdate) error {
	tag, err := r.db.Exec(
		ctx,
		`
		UPDATE messages
		SET content = $3, mention_everyone = $4, mention_roles = $5, edited_at = NOW()
		WHERE id = $1 AND author_id = $2
		`,
		u.ID, u.AuthorID, u.Content, u.MentionEveryone, mentionRolesJSON(u.MentionRoles),
	)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrMessageNotFound
	}
	return nil
}
