package serverprofile

import "context"

// AdminClean limpa descrição, banner, faixa e/ou tag do perfil do servidor em
// uma única transação, sem checar permissão de membro (uso do painel do time).
// Imagens órfãs de banner/faixa são removidas pelo ImageJanitor (preservando
// provas de denúncias).
func (s *Service) AdminClean(ctx context.Context, serverID string, items []string) (bool, error) {
	if len(items) == 0 {
		return false, nil
	}
	var changed, tagReset bool
	_, after, err := s.store.Edit(ctx, serverID, func(current Profile) (Profile, bool, error) {
		next, c, reset := cleanProfileItems(current, items)
		changed, tagReset = c, reset
		return next, reset, nil
	})
	if err != nil || !changed {
		return false, err
	}
	s.announce(serverID, after, Change{TagChanged: tagReset, TagReset: tagReset})
	return true, nil
}

func cleanProfileItems(current Profile, items []string) (next Profile, changed, tagReset bool) {
	next = current
	for _, item := range items {
		c, reset := cleanSingleItem(&next, item)
		changed = changed || c
		tagReset = tagReset || reset
	}
	return next, changed, tagReset
}

func cleanSingleItem(p *Profile, item string) (changed, tagReset bool) {
	switch item {
	case "descricao":
		if p.Description != "" {
			p.Description = ""
			return true, false
		}
	case "banner":
		if !artEmpty(p.Banner) {
			p.Banner = Art{}
			return true, false
		}
	case "faixa":
		if !artEmpty(p.Strip) {
			p.Strip = Art{}
			return true, false
		}
	case "tag":
		if p.Tag != nil {
			p.Tag = nil
			return true, true
		}
	}
	return false, false
}

func artEmpty(a Art) bool {
	return a.Preset == "" && a.Image == "" && len(a.Colors) == 0 && a.Angle == 0 && !a.Animated
}
