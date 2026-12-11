package apoio

import (
	"context"
	"encoding/json"
	"fmt"
	"sync"
	"time"
)

var t0 = time.Date(2026, 12, 10, 12, 0, 0, 0, time.UTC)

type fakeUser struct {
	blocked, email, name string
	hidden               bool
}

type fakeStore struct {
	mu        sync.Mutex
	users     map[string]fakeUser
	donations map[string]*Donation
	closedAt  *time.Time
	winners   []RankEntry
}

func newFakeStore() *fakeStore {
	return &fakeStore{users: map[string]fakeUser{}, donations: map[string]*Donation{}}
}

func (f *fakeStore) Eligibility(_ context.Context, userID string) (string, error) {
	u, ok := f.users[userID]
	if !ok {
		return "", ErrNotEligible
	}
	return u.blocked, nil
}

func (f *fakeStore) CountPending(_ context.Context, campaign, userID string, now time.Time) (int, error) {
	n := 0
	for _, d := range f.donations {
		if d.Campaign == campaign && d.UserID == userID && d.Status == StatusPending && d.ExpiresAt.After(now) {
			n++
		}
	}
	return n, nil
}

func (f *fakeStore) InsertDonation(_ context.Context, d Donation) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.donations[d.ID] = &d
	return nil
}

func (f *fakeStore) Donation(_ context.Context, id string) (Donation, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	d, ok := f.donations[id]
	if !ok {
		return Donation{}, ErrNotFound
	}
	return *d, nil
}

func (f *fakeStore) DonationByPayment(_ context.Context, paymentID string) (Donation, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, d := range f.donations {
		if d.PaymentID == paymentID {
			return *d, nil
		}
	}
	return Donation{}, ErrNotFound
}

func (f *fakeStore) UpdateStatus(_ context.Context, id, status string, paidAt *time.Time) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	d := f.donations[id]
	if d == nil || !CanMove(d.Status, status) {
		return false, nil
	}
	d.Status = status
	if d.PaidAt == nil && paidAt != nil {
		at := *paidAt
		d.PaidAt = &at
	}
	return true, nil
}

func (f *fakeStore) Totals(_ context.Context, campaign string, until *time.Time) ([]Total, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	byUser := map[string]*Total{}
	for _, d := range f.donations {
		if d.Campaign != campaign || d.Status != StatusApproved || d.PaidAt == nil || d.UserID == "" {
			continue
		}
		if until != nil && d.PaidAt.After(*until) {
			continue
		}
		t := byUser[d.UserID]
		if t == nil {
			t = &Total{UserID: d.UserID}
			byUser[d.UserID] = t
		}
		t.TotalCents += d.AmountCents
		if d.PaidAt.After(t.ReachedAt) {
			t.ReachedAt = *d.PaidAt
		}
	}
	var out []Total
	for _, t := range byUser {
		out = append(out, *t)
	}
	return out, nil
}

func (f *fakeStore) Profiles(_ context.Context, ids []string) (map[string]RankEntry, error) {
	out := map[string]RankEntry{}
	for _, id := range ids {
		out[id] = RankEntry{UserID: id, Username: f.users[id].name, Hidden: f.users[id].hidden}
	}
	return out, nil
}

func (f *fakeStore) PendingSince(_ context.Context, campaign string, since time.Time) ([]Donation, error) {
	var out []Donation
	for _, d := range f.donations {
		if d.Campaign == campaign && d.Status == StatusPending && !d.CreatedAt.Before(since) {
			out = append(out, *d)
		}
	}
	return out, nil
}

func (f *fakeStore) ClosedAt(context.Context, string) (*time.Time, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.closedAt, nil
}

func (f *fakeStore) MarkClosed(_ context.Context, _ string, at time.Time) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.closedAt != nil {
		return false, nil
	}
	f.closedAt = &at
	return true, nil
}

func (f *fakeStore) Winners(context.Context, string) ([]RankEntry, error) { return f.winners, nil }

// add grava uma doação já com status (atalho dos testes).
func (f *fakeStore) add(id, user string, cents int, status string, paidAt *time.Time) {
	f.donations[id] = &Donation{ID: id, Campaign: CampaignKey, UserID: user, AmountCents: cents, Status: status,
		PaymentID: "ORD-" + id, ExpiresAt: t0.Add(ChargeTTL), CreatedAt: t0, PaidAt: paidAt}
}

type fakeProvider struct {
	gets     int
	created  []ChargeRequest
	payments map[string]ProviderPayment
	err      error
}

func (p *fakeProvider) CreateCharge(_ context.Context, in ChargeRequest) (ChargeResult, error) {
	if p.err != nil {
		return ChargeResult{}, p.err
	}
	p.created = append(p.created, in)
	return ChargeResult{PaymentID: "ORD-" + in.ExternalRef, QRCode: "copia-" + in.ExternalRef, QRBase64: "b64"}, nil
}

func (p *fakeProvider) GetPayment(_ context.Context, id string) (ProviderPayment, error) {
	p.gets++
	pay, ok := p.payments[id]
	if !ok {
		return ProviderPayment{}, fmt.Errorf("sem pagamento %s", id)
	}
	return pay, nil
}

type sentEvent struct {
	to, typ string
	payload json.RawMessage
}

type fakePub struct{ events []sentEvent }

func (p *fakePub) record(to string, raw []byte) {
	var ev struct {
		Type    string          `json:"type"`
		Payload json.RawMessage `json:"payload"`
	}
	_ = json.Unmarshal(raw, &ev)
	p.events = append(p.events, sentEvent{to: to, typ: ev.Type, payload: ev.Payload})
}
func (p *fakePub) BroadcastAll(raw []byte)               { p.record("*", raw) }
func (p *fakePub) SendToUser(userID string, raw []byte) { p.record(userID, raw) }

func (p *fakePub) count(typ string) int {
	n := 0
	for _, e := range p.events {
		if e.typ == typ {
			n++
		}
	}
	return n
}

type fakeNotifier struct{ dms map[string][]string }

func (n *fakeNotifier) Notify(_ context.Context, userID, text string) error {
	if n.dms == nil {
		n.dms = map[string][]string{}
	}
	n.dms[userID] = append(n.dms[userID], text)
	return nil
}

type fakeBadge struct {
	calls [][]string
	held  []string
}

func (b *fakeBadge) SetCoracao(_ context.Context, _ string, ranked []string) ([]string, []string, error) {
	b.calls = append(b.calls, ranked)
	gained, lost := diffIDs(b.held, ranked)
	b.held = append([]string{}, ranked...)
	return gained, lost, nil
}

func diffIDs(before, after []string) (gained, lost []string) {
	in := func(list []string, id string) bool {
		for _, x := range list {
			if x == id {
				return true
			}
		}
		return false
	}
	for _, id := range after {
		if !in(before, id) {
			gained = append(gained, id)
		}
	}
	for _, id := range before {
		if !in(after, id) {
			lost = append(lost, id)
		}
	}
	return gained, lost
}

type env struct {
	svc   *Service
	store *fakeStore
	prov  *fakeProvider
	pub   *fakePub
	dm    *fakeNotifier
	badge *fakeBadge
	now   *time.Time
}

// newEnv: campanha aberta até t0 + 24h, com "ana" e "bia" contas reais.
func newEnv() *env {
	st := newFakeStore()
	st.users["ana"] = fakeUser{email: "ana@x.com", name: "ana"}
	st.users["bia"] = fakeUser{email: "bia@x.com", name: "bia"}
	ends := t0.Add(24 * time.Hour)
	now := t0
	e := &env{store: st, prov: &fakeProvider{payments: map[string]ProviderPayment{}}, pub: &fakePub{}, dm: &fakeNotifier{}, badge: &fakeBadge{}, now: &now}
	e.svc = NewService(st, e.pub, e.prov, &ends, []string{"tech"}).WithNotifier(e.dm).WithBadge(e.badge)
	e.svc.now = func() time.Time { return *e.now }
	seq := 0
	e.svc.newID = func() string { seq++; return fmt.Sprintf("d%d", seq) }
	return e
}
