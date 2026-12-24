package plugin

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// SetReview grava a decisão do time sobre a ficha como ela estava em cur: se o
// autor mudou algo no meio, ErrVersionChanged. Aprovar um hospedado põe no ar a
// versão pedida; recusar a atualização de um aprovado deixa a antiga no ar.
func (r *Repository) SetReview(ctx context.Context, cur Plugin, d Decision, reviewerID string) (Plugin, error) {
	status := d.Status
	if cur.Status == StatusApproved && cur.ReviewVersion != nil && d.Status == StatusRejected {
		status = StatusApproved
	}
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `
			UPDATE plugins SET status = $2, review_note = $3, reviewed_by = $4, review_version = NULL, updated_at = NOW()
			WHERE id = $1 AND status = $5 AND review_version IS NOT DISTINCT FROM $6`,
			cur.ID, status, d.Note, reviewerID, cur.Status, cur.ReviewVersion)
		if err != nil {
			return fmt.Errorf("plugin: revisar: %w", err)
		}
		if tag.RowsAffected() == 0 {
			return ErrVersionChanged
		}
		// Saiu da vitrine: quem ligou confiando no time volta a decidir, agora com o
		// aviso de não verificado. Senão o autor publicaria direto para eles.
		if cur.Source == SourceHosted && cur.Status == StatusApproved && status != StatusApproved {
			if _, err := tx.Exec(ctx, `DELETE FROM member_plugins WHERE plugin_id = $1`, cur.ID); err != nil {
				return fmt.Errorf("plugin: desligar dos membros: %w", err)
			}
		}
		if d.Status == StatusApproved && cur.ReviewVersion != nil {
			return goLive(ctx, tx, cur.ID, *cur.ReviewVersion)
		}
		return nil
	})
	if err != nil {
		return Plugin{}, err
	}
	return r.Get(ctx, cur.ID)
}

// queueSQL: o que espera o time, em pending ou com versão nova de um aprovado.
const queueSQL = `(p.status = 'pending' OR p.review_version IS NOT NULL)`

// ReviewQueue: do pedido mais antigo para o mais novo.
func (r *Repository) ReviewQueue(ctx context.Context) ([]Plugin, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+pluginCols+` FROM plugins p JOIN users u ON u.id = p.author_id
		WHERE `+queueSQL+` ORDER BY p.updated_at, p.id LIMIT $1`, maxListed)
	if err != nil {
		return nil, fmt.Errorf("plugin: fila: %w", err)
	}
	return collectPlugins(rows)
}

// Search acha por nome do plugin ou @ do autor, em qualquer estado; vazio traz
// os mexidos por último.
func (r *Repository) Search(ctx context.Context, q string) ([]Plugin, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+pluginCols+` FROM plugins p JOIN users u ON u.id = p.author_id
		WHERE $1 = '' OR strpos(lower(p.name), lower($1)) > 0 OR lower(u.username) = lower($1)
		ORDER BY p.updated_at DESC, p.id LIMIT 50`, q)
	if err != nil {
		return nil, fmt.Errorf("plugin: procurar: %w", err)
	}
	return collectPlugins(rows)
}

// ServersWith devolve os servidores que instalaram o plugin.
func (r *Repository) ServersWith(ctx context.Context, pluginID string) ([]string, error) {
	rows, err := r.db.Query(ctx, `SELECT server_id::text FROM server_plugins WHERE plugin_id = $1`, pluginID)
	if err != nil {
		return nil, fmt.Errorf("plugin: servidores: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
