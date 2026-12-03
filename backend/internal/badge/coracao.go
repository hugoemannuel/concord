package badge

import (
	"context"
	"fmt"
)

// CoracaoSlots: quantas pessoas da campanha ganham a Coração da Salinha.
const CoracaoSlots = 10

// SetCoracao grava o top 10 da campanha de apoio (internal/apoio chama no
// fechamento e quando um estorno muda o ranking): ranked em ordem, cortado em
// 10. Devolve quem entrou e quem saiu e reavalia todo mundo envolvido, com o
// aviso de badge nova para quem ganhou.
func (s *Service) SetCoracao(ctx context.Context, campaign string, ranked []string) (gained, lost []string, err error) {
	if len(ranked) > CoracaoSlots {
		ranked = ranked[:CoracaoSlots]
	}
	before, err := s.store.ReplaceCoracao(ctx, campaign, ranked)
	if err != nil {
		return nil, nil, fmt.Errorf("coração da salinha (%s): %w", campaign, err)
	}
	gained, lost = diff(before, ranked)
	for _, id := range union(before, ranked) {
		s.Refresh(ctx, id)
	}
	return gained, lost, nil
}

// diff: quem está em after e não em before (gained) e o contrário (lost).
func diff(before, after []string) (gained, lost []string) {
	return missing(after, before), missing(before, after)
}

func missing(from, in []string) []string {
	set := make(map[string]bool, len(in))
	for _, id := range in {
		set[id] = true
	}
	var out []string
	for _, id := range from {
		if !set[id] {
			out = append(out, id)
		}
	}
	return out
}

func union(a, b []string) []string {
	return append(append([]string{}, a...), missing(b, a)...)
}
