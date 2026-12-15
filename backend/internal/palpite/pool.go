package palpite

import (
	"context"
	"sort"
)

// O que o palpite mostra além dos totais: as apostas sem dono (o app refaz
// com elas a conta do excesso para quem vai pôr mais), os totais se
// travasse agora e, para quem pediu, quanto ficaria e quanto voltaria.

// decorate: Auto, apostas sem dono, totais projetados, o pedido de
// cancelamento e a aposta de userID ("" = de ninguém, para a sala da call)
// em cada palpite.
func (s *Service) decorate(ctx context.Context, list []Palpite, userID string) ([]Palpite, error) {
	ids := make([]string, len(list))
	for i := range list {
		ids[i] = list[i].ID
	}
	pool, err := s.store.Pool(ctx, ids)
	if err != nil {
		return nil, err
	}
	cancels, err := s.store.CancelRequests(ctx, ids)
	if err != nil {
		return nil, err
	}
	mine := map[string]MyBet{}
	if userID != "" {
		if mine, err = s.store.MyBets(ctx, userID, ids); err != nil {
			return nil, err
		}
	}
	out := make([]Palpite, len(list))
	for i, p := range list {
		b, ok := mine[p.ID]
		out[i] = withMine(withPool(withAuto(p), pool[p.ID]), pool[p.ID], b, ok)
		var rec *CancelRecord
		if c, has := cancels[p.ID]; has {
			rec = &c
		}
		out[i] = withCancel(out[i], pool[p.ID], rec, userID)
	}
	return out, nil
}

// withPool: as apostas sem dono (lado, maior primeiro) e os totais
// projetados. Aberto: como ficariam se travasse agora; depois da trava a
// conta já foi feita e vale o total. Excess é a escolha que vale: fora do 1
// contra 1 ninguém retira, e o app antigo corta na conta dele toda aposta
// marcada withdraw.
func withPool(p Palpite, bets []Bet) Palpite {
	one := duel(bets)
	p.Stakes = make([]PoolStake, 0, len(bets))
	for _, b := range bets {
		if b.Points > 0 {
			p.Stakes = append(p.Stakes, PoolStake{Option: b.Option, Points: b.Points, Excess: excessOf(b.Keep || !one)})
		}
	}
	sort.Slice(p.Stakes, func(i, j int) bool {
		x, y := p.Stakes[i], p.Stakes[j]
		if x.Option != y.Option {
			return x.Option < y.Option
		}
		if x.Points != y.Points {
			return x.Points > y.Points
		}
		return x.Excess < y.Excess
	})
	p.ProjectedA, p.ProjectedB = p.TotalA, p.TotalB
	if p.Status == StatusOpen {
		p.ProjectedA, p.ProjectedB = Project(bets)
	}
	return p
}

// withMine põe a aposta de quem pediu; aberto, Kept e Returned são os de
// uma trava agora (com os totais de agora e a escolha dela). Só no 1 contra
// 1 algo voltaria (excess.go); fora dele, a escolha que vale é manter.
func withMine(p Palpite, bets []Bet, mine MyBet, ok bool) Palpite {
	if !ok {
		return p
	}
	one := duel(bets)
	if !one {
		mine.Excess = ExcessKeep
	}
	if p.Status == StatusOpen {
		side, heavy, light := heavierSide(int64(p.TotalA), int64(p.TotalB))
		mine.Kept = mine.Points
		if side == mine.Option && one {
			mine.Kept = keptAt(mine.Points, mine.Excess == ExcessKeep, heavy, light)
		}
		mine.Returned = mine.Points - mine.Kept
	}
	p.My = &mine
	return p
}
