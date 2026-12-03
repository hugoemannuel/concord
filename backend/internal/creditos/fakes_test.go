package creditos

import (
	"context"
	"encoding/json"
	"sort"
	"sync"
	"time"
)

// fakeStore é o Repository em memória, com as mesmas regras do Commit
// (ErrStale, chave única, saldo só com dono).
type fakeStore struct {
	mu       sync.Mutex
	accounts map[string]Account
	topUps   map[string]TopUp
	entries  []Entry
	balances map[string]int64
	// staleOnce: o próximo Commit desta recarga devolve ErrStale.
	staleOnce map[string]bool
	nextID    int64
}

func newFakeStore() *fakeStore {
	return &fakeStore{accounts: map[string]Account{}, topUps: map[string]TopUp{}, balances: map[string]int64{}, staleOnce: map[string]bool{}}
}

func (f *fakeStore) Account(_ context.Context, userID string) (Account, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	a, ok := f.accounts[userID]
	if !ok {
		return Account{}, ErrNotFound
	}
	return a, nil
}

func (f *fakeStore) CreateTopUp(_ context.Context, t TopUp) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	t.Status = StatusPending
	f.topUps[t.ID] = t
	return nil
}

func (f *fakeStore) SetCharge(_ context.Context, id, ref, url string, pay *PayInfo, expiresAt time.Time) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	t := f.topUps[id]
	t.ProviderRef, t.URL, t.Pay, t.ExpiresAt = ref, url, pay, expiresAt
	f.topUps[id] = t
	return nil
}

func (f *fakeStore) TopUp(_ context.Context, id string) (TopUp, error) {
	return f.find(func(t TopUp) bool { return t.ID == id })
}

func (f *fakeStore) TopUpByProviderRef(_ context.Context, provider, ref string) (TopUp, error) {
	return f.find(func(t TopUp) bool { return t.Provider == provider && t.ProviderRef == ref })
}

func (f *fakeStore) TopUpByPaymentRef(_ context.Context, ref string) (TopUp, error) {
	return f.find(func(t TopUp) bool { return t.PaymentRef == ref })
}

func (f *fakeStore) find(match func(TopUp) bool) (TopUp, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, t := range f.topUps {
		if match(t) {
			return t, nil
		}
	}
	return TopUp{}, ErrNotFound
}

func (f *fakeStore) filter(match func(TopUp) bool) []TopUp {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []TopUp
	for _, t := range f.topUps {
		if match(t) {
			out = append(out, t)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].CreatedAt.Before(out[j].CreatedAt) })
	return out
}

func (f *fakeStore) CountPending(_ context.Context, userID string) (int, error) {
	return len(f.filter(func(t TopUp) bool { return t.UserID == userID && t.Status == StatusPending })), nil
}

func (f *fakeStore) PendingOf(_ context.Context, userID string) ([]TopUp, error) {
	return f.filter(func(t TopUp) bool { return t.UserID == userID && t.Status == StatusPending }), nil
}

func (f *fakeStore) DuePending(_ context.Context, now time.Time, window time.Duration, limit int) ([]TopUp, error) {
	out := f.filter(func(t TopUp) bool {
		return t.Status == StatusPending && t.ExpiresAt.Before(now) && t.CreatedAt.After(now.Add(-window))
	})
	if len(out) > limit {
		out = out[:limit]
	}
	return out, nil
}

func (f *fakeStore) Touch(_ context.Context, id string, at time.Time) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	t := f.topUps[id]
	t.CheckedAt = &at
	f.topUps[id] = t
	return nil
}

func (f *fakeStore) EntryKeys(_ context.Context, topUpID string) (map[string]bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	out := map[string]bool{}
	for _, e := range f.entries {
		if e.TopUpID == topUpID {
			out[e.Key] = true
		}
	}
	return out, nil
}

func (f *fakeStore) hasKey(key string) bool {
	for _, e := range f.entries {
		if e.Key == key {
			return true
		}
	}
	return false
}

func (f *fakeStore) Commit(_ context.Context, topUpID string, from Status, c Change) (Committed, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	t, ok := f.topUps[topUpID]
	if !ok {
		return Committed{}, ErrNotFound
	}
	if f.staleOnce[topUpID] || t.Status != from {
		delete(f.staleOnce, topUpID)
		return Committed{}, ErrStale
	}
	res := Committed{UserID: t.UserID, Status: t.Status}
	if c.Status != "" && c.Status != from {
		t.Status, res.Status, res.StatusChanged = c.Status, c.Status, true
	}
	if t.PaymentRef == "" {
		t.PaymentRef = c.PaymentRef
	}
	if t.Method == "" {
		t.Method = c.Method
	}
	t.RefundedCents = c.RefundedCents
	f.topUps[topUpID] = t
	for _, e := range c.Entries {
		if f.hasKey(e.Key) {
			continue
		}
		f.nextID++
		e.ID, e.UserID, e.TopUpID = f.nextID, t.UserID, topUpID
		f.entries = append(f.entries, e)
		res.Inserted = append(res.Inserted, e)
		if t.UserID != "" {
			f.balances[t.UserID] += int64(e.AmountCents)
		}
	}
	res.Balance = f.balances[t.UserID]
	return res, nil
}

func (f *fakeStore) Balance(_ context.Context, userID string) (int64, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.balances[userID], nil
}

func (f *fakeStore) Entries(_ context.Context, userID string, before int64, limit int) ([]Entry, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []Entry
	for i := len(f.entries) - 1; i >= 0 && len(out) < limit; i-- {
		e := f.entries[i]
		if e.UserID == userID && (before == 0 || e.ID < before) {
			out = append(out, e)
		}
	}
	return out, nil
}

func (f *fakeStore) Debit(_ context.Context, userID string, cents int, key, description string) (int64, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.balances[userID] < int64(cents) {
		return f.balances[userID], ErrInsufficient
	}
	f.nextID++
	f.entries = append(f.entries, Entry{ID: f.nextID, UserID: userID, Kind: KindSpend, AmountCents: -cents, Key: key, Description: description})
	f.balances[userID] -= int64(cents)
	return f.balances[userID], nil
}

// fakeProvider: cobranças programáveis por referência.
type fakeProvider struct {
	mu        sync.Mutex
	charges   map[string]ChargeState
	createErr error
	getErr    error
	expiresAt time.Time
	pay       *PayInfo
	created   []ChargeRequest
	gets      map[string]int
}

func newFakeProvider() *fakeProvider {
	return &fakeProvider{charges: map[string]ChargeState{}, gets: map[string]int{}}
}

func (p *fakeProvider) CreateCharge(_ context.Context, r ChargeRequest) (Charge, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.created = append(p.created, r)
	if p.createErr != nil {
		return Charge{}, p.createErr
	}
	ref := "ref_" + r.TopUpID
	return Charge{Ref: ref, URL: "https://pagar/" + ref, ExpiresAt: p.expiresAt, Pay: p.pay}, nil
}

func (p *fakeProvider) GetCharge(_ context.Context, ref string) (ChargeState, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.gets[ref]++
	if p.getErr != nil {
		return ChargeState{}, p.getErr
	}
	st, ok := p.charges[ref]
	if !ok {
		return ChargeState{Status: StatusPending}, nil
	}
	return st, nil
}

func (p *fakeProvider) set(ref string, st ChargeState) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.charges[ref] = st
}

func (p *fakeProvider) calls(ref string) int {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.gets[ref]
}

type sentEvent struct {
	user, typ string
	payload   map[string]any
}

type fakePublisher struct {
	mu     sync.Mutex
	events []sentEvent
}

func (p *fakePublisher) SendToUser(userID string, event []byte) {
	var env struct {
		Type    string         `json:"type"`
		Payload map[string]any `json:"payload"`
	}
	_ = json.Unmarshal(event, &env)
	p.mu.Lock()
	defer p.mu.Unlock()
	p.events = append(p.events, sentEvent{user: userID, typ: env.Type, payload: env.Payload})
}

func (p *fakePublisher) sent() []sentEvent {
	p.mu.Lock()
	defer p.mu.Unlock()
	return append([]sentEvent(nil), p.events...)
}

type clock struct {
	mu sync.Mutex
	t  time.Time
}

func (c *clock) now() time.Time {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.t
}

func (c *clock) advance(d time.Duration) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.t = c.t.Add(d)
}

// fakeMins: mínimo por moeda, com erro opcional, contando as chamadas.
type fakeMins struct {
	mu    sync.Mutex
	mins  map[string]int
	errs  map[string]error
	calls map[string]int
}

func (m *fakeMins) MinAmountBRL(_ context.Context, coin string) (int, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.calls[coin]++
	return m.mins[coin], m.errs[coin]
}

// env monta um serviço com store, provedores e relógio falsos.
type env struct {
	store  *fakeStore
	stripe *fakeProvider
	crypto *fakeProvider
	pub    *fakePublisher
	clock  *clock
	mins   *fakeMins
	svc    *Service
}

var t0 = time.Date(2026, 12, 3, 12, 0, 0, 0, time.UTC)

func newEnv(withStripe, withCrypto bool) *env {
	e := &env{store: newFakeStore(), stripe: newFakeProvider(), crypto: newFakeProvider(), pub: &fakePublisher{}, clock: &clock{t: t0},
		mins: &fakeMins{mins: map[string]int{}, errs: map[string]error{}, calls: map[string]int{}}}
	providers := map[string]Provider{}
	if withStripe {
		providers[ProviderStripe] = e.stripe
	}
	if withCrypto {
		providers[ProviderNowPayments] = e.crypto
	}
	e.svc = NewService(e.store, e.pub, providers, Options{AppURL: "https://app.salinha/", Now: e.clock.now, Mins: e.mins})
	return e
}

// verified: uma conta real que pode recarregar.
func (e *env) verified(userID string) string {
	e.store.accounts[userID] = Account{EmailVerified: true}
	return userID
}
