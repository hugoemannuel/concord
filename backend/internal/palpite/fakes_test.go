package palpite

import (
	"context"
	"sort"
	"sync"
	"time"
)

// fakeStore é o Repository em memória, com as mesmas regras (um ativo por
// live, transição condicional, saldo nunca negativo).
type fakeStore struct {
	mu       sync.Mutex
	accounts map[string]Account
	palpites map[string]Palpite
	bets     map[string]map[string]Bet
	paid     map[string]map[string]int
	returned map[string]map[string]int
	cancels  map[string]*CancelRecord
	balances map[string]int64
	granted  map[string]bool
	// failSettle: o próximo Settle devolve este erro.
	failSettle error
	// accountErr: Account devolve este erro.
	accountErr error
}

func newFakeStore() *fakeStore {
	return &fakeStore{
		accounts: map[string]Account{}, palpites: map[string]Palpite{}, bets: map[string]map[string]Bet{},
		paid: map[string]map[string]int{}, returned: map[string]map[string]int{}, cancels: map[string]*CancelRecord{}, balances: map[string]int64{}, granted: map[string]bool{},
	}
}

func (f *fakeStore) Account(_ context.Context, userID string) (Account, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.accountErr != nil {
		return Account{}, f.accountErr
	}
	a, ok := f.accounts[userID]
	if !ok {
		return Account{}, ErrNotFound
	}
	return a, nil
}

func (f *fakeStore) Create(_ context.Context, p Palpite) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, o := range f.palpites {
		if o.CallID == p.CallID && o.SharerID == p.SharerID && o.Active() {
			return ErrAlreadyActive
		}
	}
	p.Status = StatusOpen
	f.palpites[p.ID] = p
	return nil
}

func (f *fakeStore) Get(_ context.Context, id string) (Palpite, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.getLocked(id)
}

func (f *fakeStore) getLocked(id string) (Palpite, error) {
	p, ok := f.palpites[id]
	if !ok {
		return Palpite{}, ErrNotFound
	}
	p.TotalA, p.TotalB, p.CountA, p.CountB = 0, 0, 0, 0
	for _, b := range f.bets[id] {
		if b.Points == 0 {
			continue
		}
		if b.Option == OptionA {
			p.TotalA += b.Points
			p.CountA++
		} else {
			p.TotalB += b.Points
			p.CountB++
		}
	}
	return p, nil
}

func (f *fakeStore) ListForCall(_ context.Context, callID string, since time.Time) ([]Palpite, error) {
	return f.filter(func(p Palpite) bool {
		return p.CallID == callID && (p.Active() || (p.SettledAt != nil && p.SettledAt.After(since)))
	}), nil
}

func (f *fakeStore) Active(_ context.Context) ([]Palpite, error) {
	return f.filter(Palpite.Active), nil
}

func (f *fakeStore) filter(keep func(Palpite) bool) []Palpite {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []Palpite
	for id := range f.palpites {
		p, _ := f.getLocked(id)
		if keep(p) {
			out = append(out, p)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].ID < out[j].ID })
	return out
}

func (f *fakeStore) MyBets(_ context.Context, userID string, ids []string) (map[string]MyBet, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	out := map[string]MyBet{}
	for _, id := range ids {
		if b, ok := f.bets[id][userID]; ok {
			back := f.returned[id][userID]
			out[id] = MyBet{Option: b.Option, Points: b.Points, Payout: f.paid[id][userID], Staked: b.Points + back,
				Excess: excessOf(b.Keep), Kept: b.Points, Returned: back}
		}
	}
	return out, nil
}

func (f *fakeStore) Pool(_ context.Context, ids []string) (map[string][]Bet, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	out := map[string][]Bet{}
	for _, id := range ids {
		for _, b := range f.bets[id] {
			if b.Points > 0 {
				out[id] = append(out[id], b)
			}
		}
		sort.Slice(out[id], func(i, j int) bool { return out[id][i].UserID < out[id][j].UserID })
	}
	return out, nil
}

// Lock trava e devolve o excesso (Returns), como o Repository.
func (f *fakeStore) Lock(_ context.Context, id string, at time.Time) (Locked, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	p, ok := f.palpites[id]
	if !ok || p.Status != StatusOpen {
		return Locked{}, nil
	}
	p.Status, p.LockedAt = StatusLocked, &at
	f.palpites[id] = p
	var bets []Bet
	for _, b := range f.bets[id] {
		bets = append(bets, b)
	}
	res := Locked{OK: true, Balances: map[string]int64{}}
	f.returned[id] = map[string]int{}
	for u, back := range Returns(bets) {
		b := f.bets[id][u]
		b.Points -= back
		f.bets[id][u] = b
		f.returned[id][u] = back
		f.balances[u] += toCents(back)
		res.Balances[u] = f.balances[u]
	}
	return res, nil
}

func (f *fakeStore) SetExcess(_ context.Context, palpiteID, userID string, keep bool, now time.Time) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	p, ok := f.palpites[palpiteID]
	switch {
	case !ok:
		return ErrNotFound
	case p.Status != StatusOpen || !now.Before(p.ClosesAt):
		return ErrClosed
	}
	b, ok := f.bets[palpiteID][userID]
	if !ok {
		return ErrNoBet
	}
	b.Keep = keep
	f.bets[palpiteID][userID] = b
	return nil
}

func (f *fakeStore) update(id string, fn func(*Palpite)) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	p := f.palpites[id]
	fn(&p)
	f.palpites[id] = p
	return nil
}

func (f *fakeStore) SetLiveEnded(_ context.Context, id string, at *time.Time) error {
	return f.update(id, func(p *Palpite) { p.LiveEndedAt = at })
}

func (f *fakeStore) SetMatch(_ context.Context, id, ref string, started, closesAt time.Time) error {
	return f.update(id, func(p *Palpite) {
		p.RiotMatch, p.RiotStarted = ref, &started
		if closesAt.Before(p.ClosesAt) {
			p.ClosesAt = closesAt
		}
	})
}

func (f *fakeStore) TouchRiot(_ context.Context, id string, at time.Time) error {
	return f.update(id, func(p *Palpite) { p.RiotChecked = &at })
}

func (f *fakeStore) WaitRiot(_ context.Context, id string, until time.Time, d time.Duration) error {
	return f.update(id, func(p *Palpite) { p.RiotWaitUntil, p.RiotWaited = &until, p.RiotWaited+d.Round(time.Second) })
}

func (f *fakeStore) GrantInitial(_ context.Context, userID string) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.granted[userID] {
		return false, nil
	}
	f.granted[userID] = true
	f.balances[userID] += toCents(InitialPoints)
	return true, nil
}

// Balance: o saldo em centavos, como a carteira de verdade.
func (f *fakeStore) Balance(_ context.Context, userID string) (int64, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.balances[userID], nil
}

// Points: o saldo em pontos (só para os testes).
func (f *fakeStore) Points(ctx context.Context, userID string) (int64, error) {
	b, err := f.Balance(ctx, userID)
	return b / CentsPerPoint, err
}

func (f *fakeStore) Stake(_ context.Context, palpiteID, userID string, in StakeInput, now time.Time) (int64, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	option, points := in.Option, in.Points
	keep, valid := parseExcess(in.Excess)
	if !valid {
		return 0, ErrInvalid
	}
	p, ok := f.palpites[palpiteID]
	if !ok {
		return 0, ErrNotFound
	}
	if p.Status != StatusOpen || !now.Before(p.ClosesAt) {
		return 0, ErrClosed
	}
	prev := f.bets[palpiteID][userID]
	if prev.Points > 0 && prev.Option != option {
		return 0, ErrWrongSide
	}
	if err := checkStake(points); err != nil {
		return 0, err
	}
	if f.balances[userID] < toCents(points) {
		return 0, ErrInsufficientPoints
	}
	f.balances[userID] -= toCents(points)
	if f.bets[palpiteID] == nil {
		f.bets[palpiteID] = map[string]Bet{}
	}
	next := Bet{UserID: userID, Option: option, Points: prev.Points + points, Keep: prev.Keep}
	if keep != nil {
		next.Keep = *keep
	}
	f.bets[palpiteID][userID] = next
	return f.balances[userID], nil
}

func (f *fakeStore) Settle(_ context.Context, palpiteID string, from, to Status, winner string, now time.Time) (Settled, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if err := f.failSettle; err != nil {
		f.failSettle = nil
		return Settled{}, err
	}
	return f.settleLocked(palpiteID, from, to, winner, now)
}

// settleLocked: o Settle com f.mu já travado (fecha o pedido de
// cancelamento pendente, como o Repository).
func (f *fakeStore) settleLocked(palpiteID string, from, to Status, winner string, now time.Time) (Settled, error) {
	p, ok := f.palpites[palpiteID]
	if !ok {
		return Settled{}, ErrNotFound
	}
	if p.Status != from {
		return Settled{}, ErrStale
	}
	p.Status, p.Winner, p.SettledAt = to, winner, &now
	f.palpites[palpiteID] = p
	if rec := f.cancels[palpiteID]; rec != nil && rec.Status == CancelPending {
		rec.Status = CancelClosed
	}
	var bets []Bet
	for _, b := range f.bets[palpiteID] {
		bets = append(bets, b)
	}
	res := Settled{Balances: map[string]int64{}}
	f.paid[palpiteID] = map[string]int{}
	for u, pts := range Payouts(bets, winner) {
		if pts > 0 {
			f.balances[u] += toCents(pts)
			f.paid[palpiteID][u] = pts
			res.Balances[u] = f.balances[u]
		}
	}
	return res, nil
}
