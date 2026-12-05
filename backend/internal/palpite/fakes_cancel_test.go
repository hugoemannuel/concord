package palpite

import (
	"context"
	"time"
)

// Pedidos de cancelamento no fakeStore, com as regras do Repository.

func (f *fakeStore) betsLocked(id string) []Bet {
	var out []Bet
	for _, b := range f.bets[id] {
		if b.Points > 0 {
			out = append(out, b)
		}
	}
	return out
}

// lockedLocked: o palpite existe e está travado.
func (f *fakeStore) lockedLocked(id string) error {
	p, ok := f.palpites[id]
	switch {
	case !ok:
		return ErrNotFound
	case p.Status != StatusLocked:
		return ErrClosed
	}
	return nil
}

func (f *fakeStore) RequestCancel(_ context.Context, id, userID string, now time.Time) (CancelResult, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if err := f.lockedLocked(id); err != nil {
		return CancelResult{}, err
	}
	last := f.cancels[id]
	if last != nil && last.Status == CancelPending {
		return CancelResult{}, nil
	}
	if mustWait(last, now) {
		return CancelResult{}, ErrCancelWait
	}
	side := ""
	if b, ok := f.bets[id][userID]; ok && b.Points > 0 {
		side = b.Option
	}
	f.cancels[id] = &CancelRecord{By: userID, Side: side, Status: CancelPending, Answers: map[string]bool{}}
	return f.settleIfAgreedLocked(id, now)
}

func (f *fakeStore) AnswerCancel(_ context.Context, id, userID string, accept bool, now time.Time) (CancelResult, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if err := f.lockedLocked(id); err != nil {
		return CancelResult{}, err
	}
	rec := f.cancels[id]
	if rec == nil || rec.Status != CancelPending {
		return CancelResult{}, ErrNoRequest
	}
	if mine := cancelMine(f.betsLocked(id), *rec, userID); mine == MineNone || mine == MineRequested {
		return CancelResult{}, ErrForbidden
	}
	rec.Answers[userID] = accept
	if !accept {
		rec.Status, rec.ClosedAt = CancelRefused, &now
		return CancelResult{}, nil
	}
	return f.settleIfAgreedLocked(id, now)
}

func (f *fakeStore) SettleAgreedCancel(_ context.Context, id string, now time.Time) (CancelResult, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.lockedLocked(id) != nil {
		return CancelResult{}, nil
	}
	return f.settleIfAgreedLocked(id, now)
}

func (f *fakeStore) settleIfAgreedLocked(id string, now time.Time) (CancelResult, error) {
	rec := f.cancels[id]
	if rec == nil || rec.Status != CancelPending {
		return CancelResult{}, nil
	}
	if acc, need := agreement(f.betsLocked(id), *rec); acc < need {
		return CancelResult{}, nil
	}
	rec.Status, rec.ClosedAt = CancelAccepted, &now
	res, err := f.settleLocked(id, StatusLocked, StatusCancelled, "", now)
	return CancelResult{Cancelled: err == nil, Balances: res.Balances}, err
}

func (f *fakeStore) CancelRequests(_ context.Context, ids []string) (map[string]CancelRecord, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	out := map[string]CancelRecord{}
	for _, id := range ids {
		if rec := f.cancels[id]; rec != nil {
			out[id] = *rec
		}
	}
	return out, nil
}

// dropBet: a aposta sai do palpite (conta apagada).
func (f *fakeStore) dropBet(id, userID string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.bets[id], userID)
}
