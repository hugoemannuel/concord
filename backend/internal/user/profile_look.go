package user

import (
	"context"

	"gin-quickstart/backend/internal/cosmetics"
	"gin-quickstart/backend/internal/namestyle"
	"gin-quickstart/backend/internal/profiletheme"

	"github.com/jackc/pgx/v5"
)

// ProfileLook é só a personalização do perfil: o que "Copiar perfil" leva de
// uma pessoa para outra (ADR 0140). Nome, foto, banner, textos, links e sons
// ficam de fora.
type ProfileLook struct {
	BannerColor  *string
	NameStyle    namestyle.Style
	ProfileTheme profiletheme.Theme
	// NameplateURL: a imagem que aparece na faixa (nil = sem faixa).
	NameplateURL       *string
	AvatarDecorationID *string
}

// ApplyLook veste a personalização e avisa todo mundo, como qualquer edição.
// Devolve a imagem de faixa que saiu (nil = nenhuma), para quem chama apagar o
// arquivo se ninguém mais usar.
func (s *ProfileService) ApplyLook(ctx context.Context, userID string, look ProfileLook) (*User, *string, error) {
	u, old, err := s.repo.ApplyLook(ctx, userID, look)
	if err != nil {
		return nil, nil, notFound(err)
	}
	s.publish(u)
	if old != nil && sameURL(old, u.NameplateCustomURL) {
		old = nil
	}
	return u, old, nil
}

// ApplyLook grava a personalização numa transação e devolve a imagem de faixa
// que estava antes. Sem faixa para vestir, a pessoa fica sem faixa e a imagem
// própria dela continua guardada.
func (r *Repository) ApplyLook(ctx context.Context, id string, look ProfileLook) (*User, *string, error) {
	var (
		u   *User
		old *string
	)
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if err := tx.QueryRow(ctx, `SELECT nameplate_url FROM users WHERE id = $1 FOR UPDATE`, id).Scan(&old); err != nil {
			return err
		}
		var err error
		u, err = scanUser(tx.QueryRow(ctx, applyLookSQL,
			id,
			look.BannerColor,
			look.NameStyle.Font,
			look.NameStyle.Effect,
			look.NameStyle.Colors,
			look.ProfileTheme.Border,
			look.ProfileTheme.BorderColors,
			look.ProfileTheme.Background,
			look.ProfileTheme.BackgroundColors,
			look.ProfileTheme.Effect,
			&look.ProfileTheme.Extras,
			look.NameplateURL,
			nameplateModeOf(look),
			look.AvatarDecorationID,
		))
		return err
	})
	if err != nil {
		return nil, nil, err
	}
	return u, old, nil
}

const applyLookSQL = `
	UPDATE users
	SET banner_color = $2,
		name_font = $3, name_effect = $4, name_colors = COALESCE($5::text[], '{}'),
		profile_border = $6, profile_border_colors = COALESCE($7::text[], '{}'),
		profile_background = $8, profile_background_colors = COALESCE($9::text[], '{}'),
		profile_effect = $10, profile_theme_extras = $11,
		nameplate_url = COALESCE($12, nameplate_url), nameplate_mode = $13,
		avatar_decoration_id = $14,
		updated_at = NOW()
	WHERE id = $1
	RETURNING ` + userColumns

// nameplateModeOf: a faixa copiada vira imagem própria de quem copiou, mesmo
// quando a outra pessoa usa o banner como faixa.
func nameplateModeOf(look ProfileLook) string {
	if look.NameplateURL == nil {
		return cosmetics.ModeOff
	}
	return cosmetics.ModeCustom
}
