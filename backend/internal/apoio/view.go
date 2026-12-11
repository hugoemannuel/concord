package apoio

import "context"

// View monta a campanha para quem pede: ranking sem valores e, só dela, a
// própria soma. Funciona com a campanha desligada depois de fechar (o top 10
// final vem da badge, sem precisar do provedor).
func (s *Service) View(ctx context.Context, userID string) (View, error) {
	closedAt, err := s.store.ClosedAt(ctx, CampaignKey)
	if err != nil {
		return View{}, err
	}
	if s.endsAt == nil && closedAt == nil {
		return View{}, ErrDisabled
	}
	ranked, err := s.ranked(ctx)
	if err != nil {
		return View{}, err
	}
	v := View{EndsAt: s.endsAt, Closed: closedAt != nil, MyPosition: PositionOf(ranked, userID), MyTotalCents: totalOf(ranked, userID)}
	if v.Top, err = s.top(ctx, v.Closed, ranked); err != nil {
		return View{}, err
	}
	if v.Closed {
		v.MyPosition = winnerPosition(v.Top, userID)
	}
	v.Top = publicTop(v.Top)
	v.Open = s.canDonate(ctx) == nil
	v.Blocked, _ = s.store.Eligibility(ctx, userID)
	v.CanDonate = v.Open && v.Blocked == ""
	return v, nil
}

// ranked: as somas aprovadas até o fim da campanha, em ordem.
func (s *Service) ranked(ctx context.Context) ([]Total, error) {
	totals, err := s.store.Totals(ctx, CampaignKey, s.endsAt)
	if err != nil {
		return nil, err
	}
	return Rank(totals), nil
}

// top: fechada, o top 10 gravado na badge; aberta, o das somas.
func (s *Service) top(ctx context.Context, closed bool, ranked []Total) ([]RankEntry, error) {
	if closed {
		return s.store.Winners(ctx, CampaignKey)
	}
	return s.entries(ctx, TopIDs(ranked))
}

func (s *Service) entries(ctx context.Context, ids []string) ([]RankEntry, error) {
	profiles, err := s.store.Profiles(ctx, ids)
	if err != nil {
		return nil, err
	}
	out := make([]RankEntry, 0, len(ids))
	for i, id := range ids {
		e := profiles[id]
		e.UserID, e.Position = id, i+1
		out = append(out, e)
	}
	return out, nil
}

func (s *Service) positionOf(ctx context.Context, userID string) int {
	ranked, err := s.ranked(ctx)
	if err != nil {
		return 0
	}
	return PositionOf(ranked, userID)
}

func totalOf(ranked []Total, userID string) int {
	for _, t := range ranked {
		if t.UserID == userID {
			return t.TotalCents
		}
	}
	return 0
}

func winnerPosition(top []RankEntry, userID string) int {
	for _, e := range top {
		if e.UserID == userID {
			return e.Position
		}
	}
	return 0
}
