package report

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// As imagens que são prova: trocar o avatar, o ícone ou a capa depois da
// denúncia não pode apagar a evidência.

// MediaInUse: a imagem (ou a música da nota) é prova de uma denúncia de perfil ou de servidor
// (user.MediaKeeper). O ícone do servidor mora junto das mídias de perfil.
func (r *Repository) MediaInUse(ctx context.Context, url string) (bool, error) {
	var used bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM reports WHERE target_type IN ('profile', 'server') AND $1 IN (
				evidence_snapshot->'profile'->>'avatar_url',
				evidence_snapshot->'profile'->>'banner_url',
				evidence_snapshot->'profile'->'server_profile'->>'avatar_url',
				evidence_snapshot->'profile'->'server_profile'->>'banner_url',
				evidence_snapshot->'profile'->'note_music'->>'url',
				evidence_snapshot->'profile'->'server_profile'->'note_music'->>'url',
				evidence_snapshot->'server'->>'icon_url'))`, url).Scan(&used)
	return used, err
}

// ImagesInUse: a capa, a faixa e o fundo dos servidores denunciados. A faxina
// das imagens de perfil de servidor não apaga estas.
func (r *Repository) ImagesInUse(ctx context.Context) ([]string, error) {
	rows, err := r.db.Query(ctx, `
		SELECT DISTINCT image FROM reports, LATERAL (VALUES
			(evidence_snapshot->'server'->>'banner_url'),
			(evidence_snapshot->'server'->>'strip_url'),
			(evidence_snapshot->'server'->>'theme_url')) AS used(image)
		WHERE target_type = 'server' AND image <> ''`)
	if err != nil {
		return nil, fmt.Errorf("imagens das denúncias de servidor: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
