package creditos

import (
	"context"
	"encoding/json"
	"sync"
	"time"
)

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
	// onCreate roda durante o CreateCharge (ex.: o pedido HTTP é cancelado).
	onCreate func()
}

func newFakeProvider() *fakeProvider {
	return &fakeProvider{charges: map[string]ChargeState{}, gets: map[string]int{}}
}

func (p *fakeProvider) CreateCharge(_ context.Context, r ChargeRequest) (Charge, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.created = append(p.created, r)
	if p.onCreate != nil {
		p.onCreate()
	}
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
