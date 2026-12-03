package palpite

import (
	"context"
	"errors"
	"testing"
	"time"

	"gin-quickstart/backend/internal/call"
)

// onAir: call-1 no ar com mugis transmitindo (ou sem live, com nil).
func (e *env) onAir(sharers ...string) {
	e.calls.mu.Lock()
	defer e.calls.mu.Unlock()
	e.calls.snaps = []call.CallSnapshot{{CallID: "call-1", Participants: []string{"ana", "bia", "mugis"}, ScreenSharers: sharers}}
}

func (e *env) offAir() {
	e.calls.mu.Lock()
	defer e.calls.mu.Unlock()
	e.calls.snaps = nil
}

func (e *env) status(t *testing.T, id string) Palpite {
	t.Helper()
	p, err := e.st.Get(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	return p
}

func TestTickTravaQuandoAJanelaAcaba(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana")
	e.live("mugis", "ana")
	e.onAir("mugis")
	p := e.open(t, "ana")
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status != StatusOpen || len(e.pub.take()) != 0 {
		t.Fatal("travou antes da hora")
	}
	e.advance(DefaultWindow * time.Second)
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status != StatusLocked {
		t.Fatal("não travou")
	}
	if evs := eventsOf(e.pub.take(), EventUpdate); len(evs) != 1 || evs[0].payload["palpite"].(map[string]any)["status"] != "locked" {
		t.Fatalf("eventos = %+v", evs)
	}
}

// Review Focus 3: quem transmite sai e volta; os 30 min contam do último
// fim da live.
func TestTickFimDaLiveContaDoUltimoFim(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia")
	e.live("mugis", "ana", "bia")
	e.onAir("mugis")
	p := e.open(t, "ana")
	e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 100})

	e.onAir()
	e.svc.tick(ctx)
	if got := e.status(t, p.ID); got.LiveEndedAt == nil || !got.LiveEndedAt.Equal(e.now) {
		t.Fatalf("fim da live = %v", got.LiveEndedAt)
	}
	e.advance(20 * time.Minute)
	e.onAir("mugis")
	e.svc.tick(ctx)
	if got := e.status(t, p.ID); got.LiveEndedAt != nil || got.Status != StatusLocked {
		t.Fatalf("voltou = %+v", got)
	}
	e.advance(5 * time.Minute)
	e.offAir() // a call acabou
	e.svc.tick(ctx)
	ended := e.now
	e.advance(LiveGrace - time.Second)
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status != StatusLocked {
		t.Fatal("cancelou antes dos 30 min do último fim")
	}
	e.advance(time.Second)
	e.svc.tick(ctx)
	got := e.status(t, p.ID)
	if got.Status != StatusCancelled || !e.now.Equal(ended.Add(LiveGrace)) {
		t.Fatalf("depois dos 30 min = %+v", got)
	}
	if b, _ := e.st.Points(ctx, "bia"); b != InitialPoints {
		t.Fatalf("bia = %d", b)
	}
}

func TestTickCancelaManualTravadoHa6h(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana")
	e.live("mugis", "ana")
	e.onAir("mugis")
	p := e.open(t, "ana")
	e.svc.Lock(ctx, p.ID, "ana")
	e.advance(ManualTimeout - time.Minute)
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status != StatusLocked {
		t.Fatal("cancelou antes de 6 h")
	}
	e.advance(time.Minute)
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status != StatusCancelled {
		t.Fatal("não cancelou em 6 h")
	}
}

func TestTickErroNumPalpiteNaoParaOsOutros(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "duda", "ana")
	e.calls.join("call-1", "mugis", "duda", "ana")
	e.calls.share("call-1", "mugis", true)
	e.calls.share("call-1", "duda", true)
	p1 := e.open(t, "ana")
	p2, err := e.svc.Open(ctx, "call-1", "ana", OpenInput{SharerID: "duda", Question: "q", OptionA: "a", OptionB: "b"})
	if err != nil {
		t.Fatal(err)
	}
	e.offAir()
	e.svc.tick(ctx)
	e.advance(LiveGrace)
	e.st.failSettle = errors.New("banco fora")
	e.svc.tick(ctx)
	cancelled := 0
	for _, id := range []string{p1.ID, p2.ID} {
		if e.status(t, id).Status == StatusCancelled {
			cancelled++
		}
	}
	if cancelled != 1 {
		t.Fatalf("cancelados = %d", cancelled)
	}
	e.svc.tick(ctx)
	if e.status(t, p1.ID).Status != StatusCancelled || e.status(t, p2.ID).Status != StatusCancelled {
		t.Fatal("o próximo tick não pegou o que falhou")
	}
}

func TestRunParaComOContexto(t *testing.T) {
	e := newEnv(t)
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() {
		e.svc.Run(ctx)
		close(done)
	}()
	cancel()
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatal("Run não parou")
	}
}
