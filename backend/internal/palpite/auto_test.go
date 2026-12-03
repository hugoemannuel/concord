package palpite

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"
)

// fakeResolver: a conta e a partida de cada pessoa, com erros programáveis.
type fakeResolver struct {
	mu        sync.Mutex
	labels    map[string]string
	labelErr  error
	match     map[string]LiveMatch
	findErr   error
	outcome   map[string]Outcome
	resultErr error
	linkedErr error
	finds     int
	results   int
}

func newFakeResolver() *fakeResolver {
	return &fakeResolver{labels: map[string]string{}, match: map[string]LiveMatch{}, outcome: map[string]Outcome{}}
}

func (f *fakeResolver) Label(_ context.Context, userID string) (string, bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	l, ok := f.labels[userID]
	return l, ok, f.labelErr
}

func (f *fakeResolver) Linked(_ context.Context, userIDs []string) ([]string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []string
	for _, id := range userIDs {
		if _, ok := f.labels[id]; ok {
			out = append(out, id)
		}
	}
	return out, f.linkedErr
}

func (f *fakeResolver) Find(_ context.Context, userID string) (LiveMatch, bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.finds++
	m, ok := f.match[userID]
	return m, ok, f.findErr
}

func (f *fakeResolver) Result(_ context.Context, _ string, ref string) (Outcome, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.results++
	return f.outcome[ref], f.resultErr
}

func (f *fakeResolver) set(fn func(*fakeResolver)) {
	f.mu.Lock()
	defer f.mu.Unlock()
	fn(f)
}

func newAutoEnv(t *testing.T) (*env, *fakeResolver) {
	e := newEnv(t)
	r := newFakeResolver()
	e.svc = NewService(e.st, e.calls, e.pub, Options{Now: e.clock, Resolver: r})
	e.real("mugis", "ana", "bia")
	e.live("mugis", "ana", "bia")
	return e, r
}

func openLoL(e *env, window int) (Palpite, error) {
	return e.svc.Open(context.Background(), "call-1", "ana", OpenInput{SharerID: "mugis", Question: "Mugis ganha?", OptionA: "Ganha", OptionB: "Perde", Mode: ModeLoL, WindowSeconds: window})
}

func TestOpenLoLSemContaVinculada(t *testing.T) {
	e, r := newAutoEnv(t)
	if _, err := openLoL(e, 180); !errors.Is(err, ErrAutoUnavailable) {
		t.Fatalf("sem conta: %v", err)
	}
	r.set(func(r *fakeResolver) { r.labels["mugis"] = "Mugis#BR1"; r.labelErr = errors.New("banco fora") })
	if _, err := openLoL(e, 180); !errors.Is(err, ErrAutoUnavailable) {
		t.Fatalf("erro na conta: %v", err)
	}
}

func TestOpenLoLComPartidaNoComeco(t *testing.T) {
	e, r := newAutoEnv(t)
	started := e.now.Add(-2 * time.Minute)
	r.set(func(r *fakeResolver) {
		r.labels["mugis"] = "Mugis#BR1"
		r.match["mugis"] = LiveMatch{Ref: "BR1_1", StartedAt: started, LengthSeconds: 120}
	})
	p, err := openLoL(e, 600)
	if err != nil {
		t.Fatal(err)
	}
	// Fecha no 5º minuto do jogo (3 min daqui), antes da janela de 10.
	if !p.ClosesAt.Equal(started.Add(MaxGameAge)) || p.RiotMatch != "BR1_1" || p.Auto == nil ||
		p.Auto.RiotID != "Mugis#BR1" || p.Auto.State != AutoInGame {
		t.Fatalf("aberto = %+v auto = %+v", p, p.Auto)
	}
}

func TestOpenLoLJanelaAntesDoQuintoMinuto(t *testing.T) {
	e, r := newAutoEnv(t)
	r.set(func(r *fakeResolver) {
		r.labels["mugis"] = "Mugis#BR1"
		r.match["mugis"] = LiveMatch{Ref: "BR1_1", StartedAt: e.now, LengthSeconds: 0}
	})
	p, err := openLoL(e, 60)
	if err != nil || !p.ClosesAt.Equal(e.now.Add(time.Minute)) {
		t.Fatalf("aberto = %+v, %v", p, err)
	}
}

func TestOpenLoLPartidaAdiantadaRecusa(t *testing.T) {
	e, r := newAutoEnv(t)
	r.set(func(r *fakeResolver) {
		r.labels["mugis"] = "Mugis#BR1"
		r.match["mugis"] = LiveMatch{Ref: "BR1_1", StartedAt: e.now.Add(-6 * time.Minute), LengthSeconds: 301}
	})
	if _, err := openLoL(e, 180); !errors.Is(err, ErrGameTooOld) {
		t.Fatalf("adiantada: %v", err)
	}
}

func TestOpenLoLSemPartidaOuRiotForaEspera(t *testing.T) {
	for _, findErr := range []error{nil, errors.New("429")} {
		e, r := newAutoEnv(t)
		r.set(func(r *fakeResolver) { r.labels["mugis"] = "Mugis#BR1"; r.findErr = findErr })
		p, err := openLoL(e, 180)
		if err != nil || p.RiotMatch != "" || p.Auto == nil || p.Auto.State != AutoWaiting {
			t.Fatalf("%v: aberto = %+v, %v", findErr, p, err)
		}
	}
}

func TestWithAutoEstados(t *testing.T) {
	p := Palpite{Mode: ModeLoL, Status: StatusLocked, RiotLabel: "M#BR1"}
	if withAuto(p).Auto.State != AutoWaiting {
		t.Fatal("sem partida")
	}
	p.RiotMatch = "BR1_1"
	if withAuto(p).Auto.State != AutoInGame {
		t.Fatal("em jogo")
	}
	p.Status = StatusResolved
	if withAuto(p).Auto.State != AutoFinished {
		t.Fatal("terminada")
	}
	p.RiotMatch = ""
	p.Status = StatusCancelled
	if withAuto(p).Auto.State != AutoFinished {
		t.Fatal("cancelado sem partida")
	}
	if withAuto(Palpite{Mode: ModeManual, Auto: &Auto{}}).Auto != nil {
		t.Fatal("manual sem auto")
	}
}
