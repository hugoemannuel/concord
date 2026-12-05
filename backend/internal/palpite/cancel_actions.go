package palpite

import (
	"context"
	"errors"
	"time"
)

// Cancel: aberto, quem abriu, quem transmite ou quem modera a call cancela
// direto e todo mundo recebe de volta (mayCancel). Travado, só quem modera
// sem ter palpitado cancela direto; quem abriu, transmite ou palpitou pede,
// e o palpite cancela quando o outro lado aceitar (cancel.go). Se o tick
// travar no meio, decide de novo.
func (s *Service) Cancel(ctx context.Context, id, userID string) (Palpite, error) {
	for attempt := 0; ; attempt++ {
		p, err := s.store.Get(ctx, id)
		if err != nil {
			return Palpite{}, err
		}
		direct, err := s.cancelMode(ctx, p, userID)
		if err != nil {
			return Palpite{}, err
		}
		if !direct {
			return s.answered(ctx, id, userID)(s.store.RequestCancel(ctx, id, userID, s.now()))
		}
		err = s.settle(ctx, p, p.Status, StatusCancelled, "")
		if errors.Is(err, ErrStale) && attempt == 0 {
			continue
		}
		if err != nil {
			return Palpite{}, closedIfStale(err)
		}
		return s.view(ctx, id, userID)
	}
}

// cancelMode: true cancela direto, false pede ao outro lado; quem não pode
// nenhum dos dois recebe ErrForbidden (encerrado: ErrClosed).
func (s *Service) cancelMode(ctx context.Context, p Palpite, userID string) (bool, error) {
	switch {
	case !p.Active():
		return false, ErrClosed
	case p.Status == StatusOpen:
		return true, s.mayCancel(ctx, p, userID)
	}
	staked, err := s.hasStake(ctx, p.ID, userID)
	if err != nil {
		return false, err
	}
	if !staked && s.calls.CanModerate(ctx, p.CallID, userID) {
		return true, nil
	}
	return false, s.mayRequestCancel(ctx, p, userID, staked)
}

// mayRequestCancel: quem abriu ou transmite (controls), ou quem palpitou e
// ainda está na call ou no lugar dela.
func (s *Service) mayRequestCancel(ctx context.Context, p Palpite, userID string, staked bool) error {
	err := s.controls(ctx, p, userID)
	if !errors.Is(err, ErrForbidden) || !staked {
		return err
	}
	if s.calls.IsParticipant(p.CallID, userID) || s.calls.BelongsToPlace(ctx, p.CallID, userID) {
		return nil
	}
	return ErrForbidden
}

// hasStake: a pessoa tem pontos neste palpite.
func (s *Service) hasStake(ctx context.Context, id, userID string) (bool, error) {
	mine, err := s.store.MyBets(ctx, userID, []string{id})
	return mine[id].Points > 0, err
}

// AcceptCancel: quem foi perguntado aceita; o último aceite cancela.
func (s *Service) AcceptCancel(ctx context.Context, id, userID string) (Palpite, error) {
	return s.answered(ctx, id, userID)(s.store.AnswerCancel(ctx, id, userID, true, s.now()))
}

// RefuseCancel: quem foi perguntado recusa e o pedido acaba.
func (s *Service) RefuseCancel(ctx context.Context, id, userID string) (Palpite, error) {
	return s.answered(ctx, id, userID)(s.store.AnswerCancel(ctx, id, userID, false, s.now()))
}

// answered: depois de pedir ou responder, avisa quem recebeu pontos e a
// call, e devolve o palpite como userID o vê.
func (s *Service) answered(ctx context.Context, id, userID string) func(CancelResult, error) (Palpite, error) {
	return func(res CancelResult, err error) (Palpite, error) {
		if err != nil {
			return Palpite{}, err
		}
		for u, bal := range res.Balances {
			s.publishPoints(u, bal)
		}
		return s.publishAndView(ctx, id, userID)
	}
}

// settleAgreed: o tick cancela o travado cujo pedido já tem o acordo de
// todo mundo que resta (quem faltava saiu). true se cancelou.
func (s *Service) settleAgreed(ctx context.Context, p Palpite, now time.Time) (bool, error) {
	if p.Status != StatusLocked {
		return false, nil
	}
	res, err := s.store.SettleAgreedCancel(ctx, p.ID, now)
	if err != nil || !res.Cancelled {
		return false, err
	}
	for u, bal := range res.Balances {
		s.publishPoints(u, bal)
	}
	s.publishUpdate(ctx, p.ID)
	return true, nil
}
