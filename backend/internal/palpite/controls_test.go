package palpite

import (
	"context"
	"errors"
	"testing"
	"time"
)

// No LoL, depois que a partida foi achada, só quem modera a call cancela:
// quem abriu ou transmite não pode desfazer o palpite ao ver a derrota.
// Antes da partida (esperando), os dois ainda cancelam.
func TestCancelLoLComPartidaSoQuemModera(t *testing.T) {
	e, r := newAutoEnv(t)
	ctx := context.Background()
	e.real("mod")
	e.calls.join("call-1", "mod")
	e.calls.moderators["call-1|mod"] = true
	r.set(func(r *fakeResolver) {
		r.match["mugis"] = LiveMatch{Ref: "BR1_7", StartedAt: e.now.Add(-time.Minute), LengthSeconds: 60}
	})
	p := openWaiting(t, e, r)
	for _, who := range []string{"ana", "mugis"} {
		if _, err := e.svc.Cancel(ctx, p.ID, who); !errors.Is(err, ErrForbidden) {
			t.Fatalf("%s cancelou com a partida achada: %v", who, err)
		}
	}
	if got, err := e.svc.Cancel(ctx, p.ID, "mod"); err != nil || got.Status != StatusCancelled {
		t.Fatalf("moderador = %+v, %v", got, err)
	}
}

func TestCancelLoLEsperandoAPartida(t *testing.T) {
	for _, who := range []string{"ana", "mugis"} {
		e, r := newAutoEnv(t)
		p := openWaiting(t, e, r)
		if got, err := e.svc.Cancel(context.Background(), p.ID, who); err != nil || got.Status != StatusCancelled {
			t.Fatalf("%s esperando = %+v, %v", who, got, err)
		}
	}
}
