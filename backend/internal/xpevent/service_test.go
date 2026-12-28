package xpevent

import (
	"context"
	"encoding/json"
	"errors"
	"testing"
	"time"
)

type fakeStore struct {
	events []Event
	nextID int64
	err    error
}

func (f *fakeStore) LatestNonCancelledDrawn(_ context.Context) (*Event, error) {
	var last *Event
	for i := range f.events {
		e := f.events[i]
		if !e.Manual && e.CancelledAt == nil && (last == nil || e.StartsAt.After(last.StartsAt)) {
			c := e
			last = &c
		}
	}
	return last, f.err
}

func (f *fakeStore) LatestStartedDrawn(_ context.Context, now time.Time) (*Event, error) {
	var last *Event
	for i := range f.events {
		e := f.events[i]
		if !e.Manual && !e.StartsAt.After(now) && (last == nil || e.StartsAt.After(last.StartsAt)) {
			c := e
			last = &c
		}
	}
	return last, f.err
}

func (f *fakeStore) FindByID(_ context.Context, id int64) (*Event, error) {
	if f.err != nil {
		return nil, f.err
	}
	for i := range f.events {
		if f.events[i].ID == id {
			c := f.events[i]
			return &c, nil
		}
	}
	return nil, nil
}

func (f *fakeStore) Pending(_ context.Context, now time.Time) ([]Event, error) {
	var out []Event
	for _, e := range f.events {
		if e.EndsAt.After(now) && e.CancelledAt == nil && e.ID > 0 {
			out = append(out, e)
		}
	}
	return out, f.err
}

func (f *fakeStore) History(_ context.Context, now time.Time, limit int) ([]Event, error) {
	if f.err != nil {
		return nil, f.err
	}
	var out []Event
	for i := len(f.events) - 1; i >= 0; i-- {
		e := f.events[i]
		if !e.EndsAt.After(now) || e.CancelledAt != nil {
			out = append(out, e)
			if len(out) == limit {
				break
			}
		}
	}
	return out, nil
}

func (f *fakeStore) Insert(_ context.Context, e Event) (Event, error) {
	if f.err != nil {
		return Event{}, f.err
	}
	f.nextID++
	e.ID = f.nextID
	f.events = append(f.events, e)
	return e, nil
}

func (f *fakeStore) Update(_ context.Context, e Event) (Event, error) {
	if f.err != nil {
		return Event{}, f.err
	}
	for i := range f.events {
		if f.events[i].ID == e.ID && f.events[i].CancelledAt == nil {
			f.events[i] = e
			return e, nil
		}
	}
	return Event{}, ErrNotFound
}

func (f *fakeStore) Cancel(_ context.Context, id int64) error {
	if f.err != nil {
		return f.err
	}
	now := time.Now()
	for i, e := range f.events {
		if e.ID == id && e.CancelledAt == nil {
			f.events[i].CancelledAt = &now
		}
	}
	return nil
}

type fakePub struct{ sent []ActiveView }

func (p *fakePub) BroadcastAll(event []byte) {
	var msg struct {
		Type    string     `json:"type"`
		Payload ActiveView `json:"payload"`
	}
	_ = json.Unmarshal(event, &msg)
	if msg.Type == "xp:event" {
		p.sent = append(p.sent, msg.Payload)
	}
}

func newTestService(now *time.Time) (*Service, *fakeStore, *fakePub) {
	st, pub := &fakeStore{}, &fakePub{}
	s := NewService(st, pub, &fixedRNG{vals: []int{kindIndex(KindHappyHour), 0}})
	s.now = func() time.Time { return *now }
	return s, st, pub
}

// Sem nada agendado, o serviço sorteia um e grava; não sorteia outro enquanto
// esse não começar.
func TestRefreshSorteiaUmPorVez(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	s, st, _ := newTestService(&now)
	ctx := context.Background()

	if err := s.Refresh(ctx); err != nil {
		t.Fatal(err)
	}
	if err := s.Refresh(ctx); err != nil {
		t.Fatal(err)
	}
	if len(st.events) != 1 {
		t.Fatalf("eventos gravados = %d, quero 1", len(st.events))
	}
	if st.events[0].Kind != KindHappyHour || !st.events[0].StartsAt.Equal(time.Date(2026, 10, 8, 19, 0, 0, 0, loc)) {
		t.Errorf("sorteado = %+v", st.events[0])
	}

	// Começou: o próximo vem pelo menos 10 dias depois do fim.
	now = time.Date(2026, 10, 8, 19, 0, 0, 0, loc)
	if err := s.Refresh(ctx); err != nil {
		t.Fatal(err)
	}
	if len(st.events) != 2 || st.events[1].StartsAt.Before(st.events[0].EndsAt.Add(minGap)) {
		t.Fatalf("segundo sorteio = %+v", st.events)
	}
}

// Multiplier: 100 fora de evento, o do evento dentro; o futuro sorteado não
// aparece no Active antes da hora.
func TestMultiplierEActive(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	s, _, _ := newTestService(&now)
	if err := s.Refresh(context.Background()); err != nil {
		t.Fatal(err)
	}
	if got := s.Multiplier(now); got != 100 {
		t.Errorf("antes = %d", got)
	}
	if s.Active().Active != nil {
		t.Error("o evento futuro vazou no Active")
	}
	now = time.Date(2026, 10, 8, 20, 0, 0, 0, loc)
	if got := s.Multiplier(now); got != 200 {
		t.Errorf("durante = %d", got)
	}
	if a := s.Active().Active; a == nil || a.Kind != KindHappyHour {
		t.Errorf("active = %+v", a)
	}
}

// Feriado vale 3x sem nada gravado; Start bloqueia colisão com feriado, mas
// current() mantém a prioridade defensiva manual > feriado > sorteado em memória.
func TestCurrentPrioridade(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 12, 25, 15, 0, 0, 0, loc)
	s, _, _ := newTestService(&now)
	ctx := context.Background()
	if got := s.Multiplier(now); got != 300 {
		t.Errorf("Natal = %d, quero 300", got)
	}
	if _, err := s.Start(ctx, KindMaratona, time.Hour); !errors.Is(err, ErrConflict) {
		t.Errorf("start no feriado = %v, quero ErrConflict", err)
	}
	s.mu.Lock()
	s.pending = []Event{
		{ID: 1, Kind: KindHappyHour, Percent: 200, StartsAt: now.Add(-time.Hour), EndsAt: now.Add(time.Hour)},
		{ID: 2, Kind: KindMaratona, Percent: 200, StartsAt: now.Add(-time.Minute), EndsAt: now.Add(time.Hour), Manual: true},
	}
	s.mu.Unlock()
	if cur, ok := s.current(now); !ok || cur.Kind != KindMaratona || !cur.Manual {
		t.Errorf("atual = %+v", cur)
	}
}

// O aviso sai uma vez quando começa e uma quando acaba; o primeiro tick depois
// do boot só registra o estado (quem reconecta busca pelo GET).
func TestTickAvisaInicioEFim(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	s, _, pub := newTestService(&now)
	ctx := context.Background()

	s.tick(ctx)
	s.tick(ctx)
	if len(pub.sent) != 0 {
		t.Fatalf("avisos antes do evento = %d", len(pub.sent))
	}
	now = time.Date(2026, 10, 8, 19, 0, 30, 0, loc)
	s.tick(ctx)
	s.tick(ctx)
	if len(pub.sent) != 1 || pub.sent[0].Active == nil || pub.sent[0].Active.Kind != KindHappyHour {
		t.Fatalf("aviso de início = %+v", pub.sent)
	}
	now = time.Date(2026, 10, 8, 22, 0, 0, 0, loc)
	s.tick(ctx)
	if len(pub.sent) != 2 || pub.sent[1].Active != nil {
		t.Fatalf("aviso de fim = %+v", pub.sent)
	}
}

// Boot no meio de um evento não avisa de novo.
func TestPrimeiroTickNaoAvisa(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 12, 25, 10, 0, 0, 0, loc)
	s, _, pub := newTestService(&now)
	s.tick(context.Background())
	if len(pub.sent) != 0 {
		t.Errorf("avisou no boot: %+v", pub.sent)
	}
}

// Disparo e cancelamento manuais avisam na hora; feriado não se cancela.
func TestStartECancel(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	s, _, pub := newTestService(&now)
	ctx := context.Background()
	s.tick(ctx)

	if _, err := s.Start(ctx, KindFeriado, time.Hour); !errors.Is(err, ErrInvalid) {
		t.Errorf("feriado manual: err = %v", err)
	}
	if _, err := s.Start(ctx, KindSurpresa, 0); !errors.Is(err, ErrInvalid) {
		t.Errorf("duração zero: err = %v", err)
	}
	if _, err := s.Start(ctx, KindSurpresa, 7*24*time.Hour+time.Hour); !errors.Is(err, ErrInvalid) {
		t.Errorf("duração longa: err = %v", err)
	}
	if err := s.CancelActive(ctx); !errors.Is(err, ErrNoActive) {
		t.Errorf("cancelar sem evento: err = %v", err)
	}
	ev, err := s.Start(ctx, KindSurpresa, 30*time.Minute)
	if err != nil || ev.Percent != 200 || !ev.EndsAt.Equal(now.Add(30*time.Minute)) {
		t.Fatalf("start = %+v, %v", ev, err)
	}
	if len(pub.sent) != 1 || pub.sent[0].Active == nil {
		t.Fatalf("aviso do disparo = %+v", pub.sent)
	}
	if err := s.CancelActive(ctx); err != nil {
		t.Fatal(err)
	}
	if s.Multiplier(now) != 100 || len(pub.sent) != 2 || pub.sent[1].Active != nil {
		t.Errorf("depois de cancelar: %d, %+v", s.Multiplier(now), pub.sent)
	}

	now = time.Date(2026, 12, 25, 10, 0, 0, 0, loc)
	if err := s.CancelActive(ctx); !errors.Is(err, ErrHoliday) {
		t.Errorf("cancelar feriado: err = %v", err)
	}
}

// Banco fora: o erro sobe e o multiplicador segue com o que já estava na memória.
func TestRefreshComErro(t *testing.T) {
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, time.UTC)
	s, st, _ := newTestService(&now)
	st.err = errors.New("banco fora")
	if err := s.Refresh(context.Background()); err == nil {
		t.Error("quero o erro do banco")
	}
	if _, err := s.Start(context.Background(), KindSurpresa, time.Hour); err == nil {
		t.Error("start: quero o erro do banco")
	}
	s.tick(context.Background()) // só loga
	if s.Multiplier(now) != 100 {
		t.Error("multiplicador sem dados deveria ser 100")
	}
}

// Run confere logo no começo, de novo a cada intervalo e para quando ctx acaba.
func TestRunAteOContextoAcabar(t *testing.T) {
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, saoPaulo())
	s, st, _ := newTestService(&now)
	s.every = time.Millisecond
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() {
		s.Run(ctx)
		close(done)
	}()
	time.Sleep(20 * time.Millisecond)
	cancel()
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("Run não parou com o contexto")
	}
	s.tickMu.Lock()
	defer s.tickMu.Unlock()
	if len(st.events) != 1 {
		t.Errorf("eventos sorteados = %d, quero 1", len(st.events))
	}
}
