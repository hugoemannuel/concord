package serverprofile

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// ServerBanner é o banner de um servidor para mostrar numa lista (rank global).
// Private: o perfil é privado, então só quem é membro pode ver.
type ServerBanner struct {
	Art     Art
	Private bool
}

// Banners devolve o banner dos servidores pedidos; quem usa o padrão fica de fora.
func (r *Repository) Banners(ctx context.Context, serverIDs []string) (map[string]ServerBanner, error) {
	out := map[string]ServerBanner{}
	if len(serverIDs) == 0 {
		return out, nil
	}
	rows, err := r.db.Query(ctx, `
		SELECT server_id::text, banner_preset, banner_image, banner_colors, banner_angle, banner_animated, private
		FROM server_profiles
		WHERE server_id = ANY($1::uuid[])
		  AND (banner_preset <> '' OR banner_image <> '' OR cardinality(banner_colors) > 0)`, serverIDs)
	if err != nil {
		return nil, fmt.Errorf("banners dos servidores: %w", err)
	}
	var id string
	var b ServerBanner
	_, err = pgx.ForEachRow(rows, []any{&id, &b.Art.Preset, &b.Art.Image, &b.Art.Colors, &b.Art.Angle, &b.Art.Animated, &b.Private}, func() error {
		b.Art.Colors = colorsFromDB(b.Art.Colors)
		out[id] = b
		b = ServerBanner{} // a próxima linha não pode reaproveitar a lista de cores
		return nil
	})
	if err != nil {
		return nil, fmt.Errorf("banners dos servidores: %w", err)
	}
	return out, nil
}
