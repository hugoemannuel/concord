package creditos

import (
	"context"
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
	// peers: como o extrato mostra cada conta (Entry.Peer); seen: os
	// presentes já vistos (fakes_gifts_test.go).
	peers map[string]Peer
	seen  map[int64]bool
}

func newFakeStore() *fakeStore {
	return &fakeStore{accounts: map[string]Account{}, topUps: map[string]TopUp{}, balances: map[string]int64{}, staleOnce: map[string]bool{},
		peers: map[string]Peer{}, seen: map[int64]bool{}}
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

// SetCharge e Commit falham com o contexto cancelado, como o pgx.
func (f *fakeStore) SetCharge(c context.Context, id string, ch Charge) error {
	if err := c.Err(); err != nil {
		return err
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	t := f.topUps[id]
	t.ProviderRef, t.URL, t.Pay, t.ExpiresAt, t.InvoiceRef, t.Pix = ch.Ref, ch.URL, ch.Pay, ch.ExpiresAt, ch.InvoiceRef, ch.Pix
	f.topUps[id] = t
	return nil
}

func (f *fakeStore) SetProviderRef(_ context.Context, id, ref string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	t := f.topUps[id]
	t.ProviderRef = ref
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

func (f *fakeStore) CountPending(_ context.Context, userID string, now time.Time) (int, error) {
	return len(f.filter(func(t TopUp) bool { return t.UserID == userID && t.Status == StatusPending && t.ExpiresAt.After(now) })), nil
}

func (f *fakeStore) PendingOf(_ context.Context, userID string) ([]TopUp, error) {
	return f.filter(func(t TopUp) bool { return t.UserID == userID && t.Status == StatusPending }), nil
}

// PartialOf: as mesmas regras do SQL do Repository.
func (f *fakeStore) PartialOf(_ context.Context, userID string, since time.Time) ([]TopUp, error) {
	return f.filter(func(t TopUp) bool {
		halfPaid := t.Status == StatusPaid && t.CreditedCents < t.AmountCents
		return t.UserID == userID && (t.Status == StatusFailed || halfPaid) && t.Reason == ReasonPartial && t.CreatedAt.After(since)
	}), nil
}

// checkedBefore: nunca conferida ou conferida antes de limit.
func checkedBefore(t TopUp, limit time.Time) bool {
	return t.CheckedAt == nil || t.CheckedAt.Before(limit)
}

// sortByCheck: a nunca conferida primeiro, depois a conferida há mais tempo
// (ORDER BY conferido_em NULLS FIRST); a ordem de criação desempata.
func sortByCheck(list []TopUp) {
	sort.SliceStable(list, func(i, j int) bool {
		a, b := list[i].CheckedAt, list[j].CheckedAt
		if a == nil || b == nil {
			return a == nil && b != nil
		}
		return a.Before(*b)
	})
}

// DueSettled: as mesmas regras do SQL do Repository.
func (f *fakeStore) DueSettled(_ context.Context, now time.Time, limit int) ([]TopUp, error) {
	out := f.filter(func(t TopUp) bool {
		return (t.Status == StatusPaid || t.Status == StatusDisputed) && t.PaidAt != nil &&
			t.PaidAt.After(now.Add(-settledWindow)) && checkedBefore(t, now.Add(-settledEvery))
	})
	sortByCheck(out)
	return out[:min(len(out), limit)], nil
}

// DuePartial: as mesmas regras do SQL do Repository.
func (f *fakeStore) DuePartial(_ context.Context, now time.Time, limit int) ([]TopUp, error) {
	out := f.filter(func(t TopUp) bool {
		return t.Status == StatusFailed && t.Reason == ReasonPartial && t.Provider == ProviderNowPayments &&
			t.CreatedAt.After(now.Add(-slowWindow)) && checkedBefore(t, now.Add(-slowEvery))
	})
	sortByCheck(out)
	return out[:min(len(out), limit)], nil
}

// DuePending: as mesmas regras do SQL do Repository.
func (f *fakeStore) DuePending(_ context.Context, now time.Time, limit int) ([]TopUp, error) {
	out := f.filter(func(t TopUp) bool {
		recent := t.CreatedAt.After(now.Add(-reconcileWindow))
		slow := (t.Provider == ProviderNowPayments || t.ProviderRef == "") && t.CreatedAt.After(now.Add(-slowWindow)) &&
			checkedBefore(t, now.Add(-slowEvery))
		return t.Status == StatusPending && t.ExpiresAt.Before(now) && (recent || slow)
	})
	sortByCheck(out)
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

func (f *fakeStore) Commit(cx context.Context, topUpID string, from Status, c Change) (Committed, error) {
	if err := cx.Err(); err != nil {
		return Committed{}, err
	}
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
	// Presente sem quem ganhou antes do crédito vira recarga de quem pagou
	// (como payerIfGiftless).
	credited := t.UserID
	if t.Gift && (t.BeneficiaryID != "" || settled(from) || len(c.Entries) == 0) {
		credited = t.BeneficiaryID
	} else {
		t.Gift = false
	}
	res := Committed{UserID: t.UserID, CreditedTo: credited, Status: t.Status}
	if c.Status != "" && c.Status != from {
		t.Status, res.Status, res.StatusChanged = c.Status, c.Status, true
		t.Reason, res.Reason = c.Reason, c.Reason
	}
	if t.PaymentRef == "" {
		t.PaymentRef = c.PaymentRef
	}
	if t.Method == "" {
		t.Method = c.Method
	}
	if t.PaidAt == nil {
		t.PaidAt = c.PaidAt
	}
	t.RefundedCents = c.RefundedCents
	f.topUps[topUpID] = t
	for _, e := range c.Entries {
		if f.hasKey(e.Key) {
			continue
		}
		f.nextID++
		e.ID, e.UserID, e.TopUpID = f.nextID, credited, topUpID
		f.entries = append(f.entries, e)
		res.Inserted = append(res.Inserted, e)
		if credited != "" {
			f.balances[credited] += int64(e.AmountCents)
		}
		if e.Kind == KindTopUp || e.Kind == KindGift {
			t.CreditedCents += e.AmountCents
		}
	}
	f.topUps[topUpID] = t
	res.Balance, res.CreditedCents = f.balances[credited], t.CreditedCents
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

// env monta um serviço com store, provedores e relógio falsos. Com o
// Stripe ligado, vêm os dois: a página hospedada (stripe) e o Pix no app
// (pix); a cripto não cancela na API (noCancel).
type env struct {
	store  *fakeStore
	stripe *fakeProvider
	pix    *fakeProvider
	crypto *fakeProvider
	pub    *fakePublisher
	clock  *clock
	mins   *fakeMins
	svc    *Service
}

var t0 = time.Date(2026, 12, 3, 12, 0, 0, 0, time.UTC)

func newEnv(withStripe, withCrypto bool) *env {
	e := &env{store: newFakeStore(), stripe: newFakeProvider(), pix: newFakeProvider(), crypto: newFakeProvider(), pub: &fakePublisher{}, clock: &clock{t: t0},
		mins: &fakeMins{mins: map[string]int{}, errs: map[string]error{}, calls: map[string]int{}}}
	providers := map[string]Provider{}
	if withStripe {
		providers[ProviderStripe] = e.stripe
		providers[ProviderStripePix] = e.pix
	}
	if withCrypto {
		providers[ProviderNowPayments] = noCancel{e.crypto}
	}
	e.svc = NewService(e.store, e.pub, providers, Options{AppURL: "https://app.salinha/", Now: e.clock.now, Mins: e.mins})
	return e
}

// verified: uma conta real que pode recarregar.
func (e *env) verified(userID string) string {
	e.store.accounts[userID] = Account{EmailVerified: true}
	return userID
}
