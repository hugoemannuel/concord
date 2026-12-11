package apoio

import "context"

// publicTop é o top do jeito que todos veem: quem desligou "aparecer nos
// ranks" (rankprivacy) fica na posição como Pessoa oculta, sem id, nome e foto.
// Os nomes de verdade seguem só no resumo interno do fechamento.
func publicTop(top []RankEntry) []RankEntry {
	out := make([]RankEntry, len(top))
	for i, e := range top {
		if e.Hidden {
			e = RankEntry{Position: e.Position, Hidden: true}
		}
		out[i] = e
	}
	return out
}

// RefreshTop reenvia o top a todo mundo: alguém trocou "aparecer nos ranks"
// (rankprivacy.Listeners). Sem campanha (nem aberta nem fechada), não faz nada.
func (s *Service) RefreshTop(ctx context.Context) {
	closedAt, err := s.store.ClosedAt(ctx, CampaignKey)
	if err != nil || (s.endsAt == nil && closedAt == nil) {
		return
	}
	ranked, err := s.ranked(ctx)
	if err != nil {
		return
	}
	top, err := s.top(ctx, closedAt != nil, ranked)
	if err != nil {
		return
	}
	s.pub.BroadcastAll(s.updateEvent(top))
}
