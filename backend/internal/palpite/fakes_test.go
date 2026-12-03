package palpite

import (
	"context"
	"encoding/json"
	"sort"
	"sync"
	"time"

	"gin-quickstart/backend/internal/call"
)

// fakeStore é o Repository em memória, com as mesmas regras (um ativo por
// live, transição condicional, saldo nunca negativo).
type fakeStore struct {
	mu       sync.Mutex
	accounts map[string]Account
	palpites map[string]Palpite
	bets     map[string]map[string]Bet
	paid     map[string]map[string]int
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
		paid: map[string]map[string]int{}, balances: map[string]int64{}, granted: map[string]bool{},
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
			out[id] = MyBet{Option: b.Option, Points: b.Points, Payout: f.paid[id][userID]}
		}
	}
	return out, nil
}

func (f *fakeStore) Lock(_ context.Context, id string, at time.Time) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	p, ok := f.palpites[id]
	if !ok || p.Status != StatusOpen {
		return false, nil
	}
	p.Status, p.LockedAt = StatusLocked, &at
	f.palpites[id] = p
	return true, nil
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
	f.balances[userID] += InitialPoints
	return true, nil
}

func (f *fakeStore) Points(_ context.Context, userID string) (int64, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.balances[userID], nil
}

func (f *fakeStore) Stake(_ context.Context, palpiteID, userID, option string, points int, now time.Time) (int64, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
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
	if points <= 0 || prev.Points+points < MinStake || prev.Points+points > MaxStake {
		return 0, ErrStakeLimit
	}
	if f.balances[userID] < int64(points) {
		return 0, ErrInsufficientPoints
	}
	f.balances[userID] -= int64(points)
	if f.bets[palpiteID] == nil {
		f.bets[palpiteID] = map[string]Bet{}
	}
	f.bets[palpiteID][userID] = Bet{UserID: userID, Option: option, Points: prev.Points + points}
	return f.balances[userID], nil
}

func (f *fakeStore) Settle(_ context.Context, palpiteID string, from, to Status, winner string, now time.Time) (Settled, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if err := f.failSettle; err != nil {
		f.failSettle = nil
		return Settled{}, err
	}
	p, ok := f.palpites[palpiteID]
	if !ok {
		return Settled{}, ErrNotFound
	}
	if p.Status != from {
		return Settled{}, ErrStale
	}
	p.Status, p.Winner, p.SettledAt = to, winner, &now
	f.palpites[palpiteID] = p
	var bets []Bet
	for _, b := range f.bets[palpiteID] {
		bets = append(bets, b)
	}
	res := Settled{Balances: map[string]int64{}}
	f.paid[palpiteID] = map[string]int{}
	for u, pts := range Payouts(bets, winner) {
		if pts > 0 {
			f.balances[u] += int64(pts)
			f.paid[palpiteID][u] = pts
			res.Balances[u] = f.balances[u]
		}
	}
	return res, nil
}

// fakeCalls: participantes, quem transmite e quem modera, por call.
type fakeCalls struct {
	mu           sync.Mutex
	participants map[string]map[string]bool
	sharing      map[string]map[string]bool
	moderators   map[string]bool
	// place: quem pertence ao lugar da call ("<call>|<pessoa>"): vê o canal
	// do servidor ou é da DM, mesmo fora da call.
	place map[string]bool
	snaps []call.CallSnapshot
}

func newFakeCalls() *fakeCalls {
	return &fakeCalls{participants: map[string]map[string]bool{}, sharing: map[string]map[string]bool{},
		moderators: map[string]bool{}, place: map[string]bool{}}
}

// leave tira a pessoa da call (ela pode seguir no lugar da call).
func (f *fakeCalls) leave(callID, userID string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.participants[callID], userID)
}

func (f *fakeCalls) BelongsToPlace(_ context.Context, callID, userID string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.place[callID+"|"+userID]
}

func (f *fakeCalls) join(callID string, users ...string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.participants[callID] == nil {
		f.participants[callID] = map[string]bool{}
	}
	for _, u := range users {
		f.participants[callID][u] = true
	}
}

func (f *fakeCalls) share(callID, userID string, on bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.sharing[callID] == nil {
		f.sharing[callID] = map[string]bool{}
	}
	f.sharing[callID][userID] = on
}

func (f *fakeCalls) IsParticipant(callID, userID string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.participants[callID][userID]
}

func (f *fakeCalls) ParticipantIDs(callID string) []string {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []string
	for u := range f.participants[callID] {
		out = append(out, u)
	}
	sort.Strings(out)
	return out
}

func (f *fakeCalls) IsSharing(callID, userID string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.sharing[callID][userID]
}

func (f *fakeCalls) Sharers(callID string) []string {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []string
	for u, on := range f.sharing[callID] {
		if on && f.participants[callID][u] {
			out = append(out, u)
		}
	}
	sort.Strings(out)
	return out
}

func (f *fakeCalls) CanModerate(_ context.Context, callID, userID string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.moderators[callID+"|"+userID]
}

func (f *fakeCalls) CallSnapshots() []call.CallSnapshot {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.snaps
}

// fakePub guarda os eventos publicados.
type fakePub struct {
	mu     sync.Mutex
	events []sentEvent
}

type sentEvent struct {
	room    string
	typ     string
	payload map[string]any
}

func (f *fakePub) record(room string, event []byte) {
	var env struct {
		Type    string         `json:"type"`
		Payload map[string]any `json:"payload"`
	}
	json.Unmarshal(event, &env)
	f.mu.Lock()
	defer f.mu.Unlock()
	f.events = append(f.events, sentEvent{room: room, typ: env.Type, payload: env.Payload})
}

func (f *fakePub) SendToUser(userID string, event []byte)      { f.record("user:"+userID, event) }
func (f *fakePub) BroadcastToCall(callID string, event []byte) { f.record("call:"+callID, event) }

func (f *fakePub) take() []sentEvent {
	f.mu.Lock()
	defer f.mu.Unlock()
	out := f.events
	f.events = nil
	return out
}
