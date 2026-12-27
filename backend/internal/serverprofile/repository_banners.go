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

// serverBanner é uma linha de Banners: o servidor e o banner dele.
type serverBanner struct {
	serverID string
	banner   ServerBanner
}

// Banners devolve o banner dos servidores pedidos; quem usa o padrão fica de fora.
func (r *Repository) Banners(ctx context.Context, serverIDs []string) (map[string]ServerBanner, error) {
	// O erro da consulta também sai pelo CollectRows.
	rows, _ := r.db.Query(ctx, `
		SELECT server_id::text, banner_preset, banner_image, banner_colors, banner_angle, banner_animated, private
		FROM server_profiles
		WHERE server_id = ANY($1::uuid[])
		  AND (banner_preset <> '' OR banner_image <> '' OR cardinality(banner_colors) > 0)`, serverIDs)
	list, err := pgx.CollectRows(rows, scanBanner)
	if err != nil {
		return nil, fmt.Errorf("banners dos servidores: %w", err)
	}
	return bannersByServer(list), nil
}

func scanBanner(row pgx.CollectableRow) (serverBanner, error) {
	var b serverBanner
	art := &b.banner.Art
	err := row.Scan(&b.serverID, &art.Preset, &art.Image, &art.Colors, &art.Angle, &art.Animated, &b.banner.Private)
	art.Colors = colorsFromDB(art.Colors)
	return b, err
}

func bannersByServer(list []serverBanner) map[string]ServerBanner {
	out := make(map[string]ServerBanner, len(list))
	for _, b := range list {
		out[b.serverID] = b.banner
	}
	return out
}
