package message

import (
	"context"

	"github.com/jackc/pgx/v5"
)

// DeletePending apaga, destes anexos do autor, os que ainda não são de mensagem
// nenhuma, e devolve os ids (para apagar os arquivos).
func (r *Repository) DeletePending(ctx context.Context, uploaderID string, ids []string) ([]string, error) {
	rows, err := r.db.Query(ctx,
		`DELETE FROM message_attachments WHERE id = ANY($1::uuid[]) AND uploader_id = $2 AND message_id IS NULL RETURNING id::text`,
		ids, uploaderID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
