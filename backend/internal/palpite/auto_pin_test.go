package palpite

import (
	"context"
	"testing"
	"time"
)

// A conta da Riot fica fixa no palpite desde que ele abre: trocar o vínculo
// por outra conta da mesma partida (o adversário de rota, por exemplo) ou
// desvincular depois não muda o resultado.
func TestAutoContaDaRiotFixaNoPalpite(t *testing.T) {
	changes := map[string]func(r *fakeResolver){
		"revincula com outra conta da partida": func(r *fakeResolver) { r.puuids["mugis"] = "p-9" },
		"desvincula": func(r *fakeResolver) {
			delete(r.labels, "mugis")
			delete(r.puuids, "mugis")
		},
	}
	for name, change := range changes {
		e, r := newAutoEnv(t)
		ctx := context.Background()
		r.set(func(r *fakeResolver) {
			r.puuids["mugis"] = "p-1"
			r.match["p-1"] = LiveMatch{Ref: "BR1_7", StartedAt: e.now}
			r.match["p-9"] = LiveMatch{Ref: "BR1_7", StartedAt: e.now}
		})
		p := openWaiting(t, e, r)
		e.advance(waitingWindow)
		e.svc.tick(ctx) // trava; ainda sem resultado
		if got := e.status(t, p.ID); got.Status != StatusLocked {
			t.Fatalf("%s: antes da troca = %+v", name, got)
		}
		r.set(func(r *fakeResolver) {
			change(r)
			r.outcomeOf["p-1|BR1_7"] = OutcomeLoss
			r.outcomeOf["p-9|BR1_7"] = OutcomeWin
		})
		e.advance(AutoEvery)
		e.svc.tick(ctx)
		if got := e.status(t, p.ID); got.Status != StatusResolved || got.Winner != OptionB {
			t.Errorf("%s: %+v", name, got)
		}
	}
}

// Achar a partida também usa a conta fixa: depois de revincular, o palpite
// não passa a seguir o jogo de outra pessoa.
func TestAutoAchaAPartidaDaContaFixa(t *testing.T) {
	e, r := newAutoEnv(t)
	ctx := context.Background()
	r.set(func(r *fakeResolver) { r.puuids["mugis"] = "p-1" })
	p := openWaiting(t, e, r)
	r.set(func(r *fakeResolver) {
		r.puuids["mugis"] = "p-9"
		r.match["p-9"] = LiveMatch{Ref: "BR1_8", StartedAt: e.now.Add(-time.Minute), LengthSeconds: 60}
	})
	e.advance(AutoEvery)
	e.svc.tick(ctx)
	if got := e.status(t, p.ID); got.RiotMatch != "" {
		t.Fatalf("seguiu a conta nova: %+v", got)
	}
}
