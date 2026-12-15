package palpite

import (
	"context"
	"time"
)

// ExcessInput: POST /palpites/:id/excedente (withdraw ou keep).
type ExcessInput struct {
	Excess string `json:"excess"`
}

// SetExcess: quem palpitou troca a escolha do excesso enquanto os palpites
// estão abertos. Retirar só existe no 1 contra 1: com mais gente a escolha
// não vale nada (e o app antigo prometeria pontos de volta).
func (s *Service) SetExcess(ctx context.Context, id, userID string, in ExcessInput) (Palpite, error) {
	keep, ok := parseExcess(in.Excess)
	if !ok || keep == nil {
		return Palpite{}, ErrInvalid
	}
	p, err := s.store.Get(ctx, id)
	if err != nil {
		return Palpite{}, err
	}
	if !s.calls.IsParticipant(p.CallID, userID) {
		return Palpite{}, ErrNotParticipant
	}
	if !*keep && !p.oneOnOne() {
		return Palpite{}, ErrForbidden
	}
	if err := s.store.SetExcess(ctx, id, userID, *keep, s.now()); err != nil {
		return Palpite{}, err
	}
	return s.publishAndView(ctx, id, userID)
}

// lock trava o palpite (a trava devolve o excesso: Repository.Lock) e avisa
// o saldo novo de quem recebeu pontos de volta. false: já não estava aberto.
func (s *Service) lock(ctx context.Context, id string, now time.Time) (bool, error) {
	res, err := s.store.Lock(ctx, id, now)
	if err != nil {
		return false, err
	}
	for userID, bal := range res.Balances {
		s.publishPoints(userID, bal)
	}
	return res.OK, nil
}
