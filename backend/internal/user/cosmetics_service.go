package user

import (
	"context"
	"strings"

	"gin-quickstart/backend/internal/cosmetics"
)

// Faixa e moldura (#482, #molduras-preset): a faixa (upload + modo) e o
// preset da moldura. Cada mudança avisa os outros clientes (user:update).

// SetNameplate grava a imagem própria da faixa (nil apaga) e devolve a antiga.
func (s *ProfileService) SetNameplate(ctx context.Context, userID string, url *string) (*User, *string, error) {
	return s.swap(ctx, userID, url, s.repo.SetNameplate)
}

// SetDecoration grava o preset da moldura do avatar (nil tira).
func (s *ProfileService) SetDecoration(ctx context.Context, userID string, presetID *string) (*User, error) {
	if presetID != nil {
		trimmed := strings.TrimSpace(*presetID)
		if trimmed == "" {
			presetID = nil
		} else {
			presetID = &trimmed
			if !cosmetics.ValidDecoration(trimmed) {
				return nil, invalid("moldura desconhecida")
			}
		}
	}
	u, err := s.repo.SetDecorationID(ctx, userID, presetID)
	if err != nil {
		return nil, notFound(err)
	}
	s.publish(u)
	return u, nil
}

// SetNameplateMode troca o modo da faixa. "custom" exige uma imagem própria
// guardada; "banner" vale mesmo sem banner (a faixa só fica vazia).
func (s *ProfileService) SetNameplateMode(ctx context.Context, userID, mode string) (*User, error) {
	if !cosmetics.ValidMode(mode) {
		return nil, invalid("modo da faixa desconhecido")
	}
	if mode == cosmetics.ModeCustom {
		u, err := s.repo.FindByID(ctx, userID)
		if err != nil {
			return nil, notFound(err)
		}
		if u.NameplateCustomURL == nil {
			return nil, invalid("envie uma imagem para a faixa")
		}
	}
	u, err := s.repo.SetNameplateMode(ctx, userID, mode)
	if err != nil {
		return nil, notFound(err)
	}
	s.publish(u)
	return u, nil
}
