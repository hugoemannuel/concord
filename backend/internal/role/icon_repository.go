package role

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
)

// SetIcon grava o ícone e devolve o cargo e a imagem que ele tinha (para quem
// chama apagar o arquivo). A linha fica travada entre ler e gravar: duas trocas
// ao mesmo tempo não esquecem um arquivo.
func (r *Repository) SetIcon(ctx context.Context, serverID, roleID string, icon Icon) (*Role, *string, error) {
	var updated Role
	var old *string
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if err := tx.QueryRow(ctx, `SELECT icon_url FROM roles WHERE id = $1 AND server_id = $2 FOR UPDATE`, roleID, serverID).Scan(&old); err != nil {
			return err
		}
		return scan(tx.QueryRow(ctx, `
			UPDATE roles SET icon_url = $3, icon_emoji = $4, updated_at = NOW()
			WHERE id = $1 AND server_id = $2
			RETURNING `+columns, roleID, serverID, icon.URL, icon.Emoji), &updated)
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil, ErrRoleNotFound
	}
	if err != nil {
		return nil, nil, err
	}
	return &updated, old, nil
}

// ImagesInUse: as imagens de ícone que algum cargo usa (a faxina apaga as outras,
// como as de um servidor apagado).
func (r *Repository) ImagesInUse(ctx context.Context) ([]string, error) {
	rows, err := r.db.Query(ctx, `SELECT icon_url FROM roles WHERE icon_url IS NOT NULL`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
