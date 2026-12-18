package palpite

import (
	"context"
	"errors"
	"testing"
	"time"
)

// Limite de taxa com Retry-After: o palpite não consulta a Riot até lá, e
// esse tempo não conta nos 15 min de espera da partida.
func TestAutoLimiteDeTaxaEsperaENaoContaNaEspera(t *testing.T) {
	e, r := newAutoEnv(t)
	ctx := context.Background()
	p := openWaiting(t, e, r)
	limited := &RateLimitedError{RetryAfter: 2 * time.Minute, Err: errors.New("429")}
	r.set(func(r *fakeResolver) { r.findErr = limited })
	e.svc.tick(ctx)
	finds := r.finds
	for i := 0; i < 3; i++ {
		e.advance(AutoEvery)
		e.svc.tick(ctx)
	}
	if r.finds != finds {
		t.Fatalf("consultou a Riot na espera: %d → %d", finds, r.finds)
	}
	r.set(func(r *fakeResolver) { r.findErr = nil })
	e.advance(AutoEvery) // 2 min depois do 429
	e.svc.tick(ctx)
	if r.finds != finds+1 {
		t.Fatalf("não voltou a consultar depois da espera: %d", r.finds)
	}
	// 15 min desde a abertura: os 2 min de espera não contam.
	e.advance(MatchWait - 2*time.Minute)
	e.svc.tick(ctx)
	if got := e.status(t, p.ID); got.Status == StatusCancelled {
		t.Fatal("contou a espera do limite nos 15 min")
	}
	e.advance(2 * time.Minute)
	e.svc.tick(ctx)
	if got := e.status(t, p.ID); got.Status != StatusCancelled {
		t.Fatalf("não cancelou depois de 15 min + espera: %+v", got)
	}
}

// Com a partida achada, o limite no resultado também segura as consultas.
func TestAutoLimiteDeTaxaNoResultado(t *testing.T) {
	e, r := newAutoEnv(t)
	ctx := context.Background()
	r.set(func(r *fakeResolver) { r.match["mugis"] = LiveMatch{Ref: "BR1_7", StartedAt: e.now} })
	p := openWaiting(t, e, r)
	r.set(func(r *fakeResolver) {
		r.resultErr = &RateLimitedError{RetryAfter: 90 * time.Second, Err: errors.New("429")}
	})
	e.svc.tick(ctx)
	results := r.results
	e.advance(AutoEvery)
	e.svc.tick(ctx)
	e.advance(AutoEvery)
	e.svc.tick(ctx)
	if r.results != results {
		t.Fatalf("conferiu na espera: %d → %d", results, r.results)
	}
	r.set(func(r *fakeResolver) { r.resultErr = nil; r.outcome["BR1_7"] = OutcomeWin })
	e.advance(AutoEvery)
	e.svc.tick(ctx)
	if got := e.status(t, p.ID); got.Status != StatusResolved {
		t.Fatalf("depois da espera: %+v", got)
	}
}

// Chave recusada pela Riot ou Riot fora do ar só adiam: o erro vale mais
// que a partida ou o resultado que viesse junto, e o palpite nem encerra
// nem cancela por conta própria.
func TestAutoChaveRecusadaOuRiotForaSoAdiam(t *testing.T) {
	for _, riotErr := range []error{errors.New("riot: chave recusada"), errors.New("riot partida: status 503: riot: fora do ar")} {
		e, r := newAutoEnv(t)
		ctx := context.Background()
		p := openWaiting(t, e, r)
		r.set(func(r *fakeResolver) {
			r.findErr = riotErr
			r.match["mugis"] = LiveMatch{Ref: "BR1_7", StartedAt: e.now, Unsupported: true}
		})
		e.advance(AutoEvery)
		e.svc.tick(ctx)
		if got := e.status(t, p.ID); got.Status != StatusOpen || got.RiotMatch != "" {
			t.Fatalf("%v na procura: %+v", riotErr, got)
		}
		r.set(func(r *fakeResolver) {
			r.findErr = nil
			r.match["mugis"] = LiveMatch{Ref: "BR1_7", StartedAt: e.now}
		})
		e.advance(AutoEvery)
		e.svc.tick(ctx)
		r.set(func(r *fakeResolver) { r.resultErr = riotErr; r.outcome["BR1_7"] = OutcomeVoid })
		e.advance(waitingWindow)
		e.svc.tick(ctx)
		if got := e.status(t, p.ID); got.Status != StatusLocked || got.RiotMatch != "BR1_7" {
			t.Fatalf("%v no resultado: %+v", riotErr, got)
		}
	}
}

func TestRetryAfterOf(t *testing.T) {
	err := &RateLimitedError{RetryAfter: 7 * time.Second, Err: errors.New("429")}
	if retryAfterOf(err) != 7*time.Second || retryAfterOf(errors.New("x")) != 0 || retryAfterOf(nil) != 0 {
		t.Fatal("retryAfterOf")
	}
	if err.Error() == "" || !errors.Is(err, err.Err) {
		t.Fatal("erro")
	}
}
