package palpite

import (
	"context"
	"errors"
	"testing"
	"time"
)

// waitingWindow: a janela do openWaiting.
const waitingWindow = 10 * time.Minute

// openWaiting: palpite lol aberto (janela de 10 min), com bia na opção a e
// caio na b.
func openWaiting(t *testing.T, e *env, r *fakeResolver) Palpite {
	t.Helper()
	r.set(func(r *fakeResolver) { r.labels["mugis"] = "Mugis#BR1" })
	p, err := openLoL(e, int(waitingWindow/time.Second))
	if err != nil {
		t.Fatal(err)
	}
	e.real("caio")
	e.calls.join("call-1", "caio")
	ctx := context.Background()
	if _, err := e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 100}); err != nil {
		t.Fatal(err)
	}
	if _, err := e.svc.Stake(ctx, p.ID, "caio", StakeInput{Option: OptionB, Points: 100}); err != nil {
		t.Fatal(err)
	}
	e.onAir("mugis")
	e.pub.take()
	return p
}

func TestAutoAchaAPartidaDepoisEFechaNaJanela(t *testing.T) {
	e, r := newAutoEnv(t)
	ctx := context.Background()
	p := openWaiting(t, e, r)
	e.svc.tick(ctx)
	if r.finds != 2 || e.status(t, p.ID).RiotMatch != "" {
		t.Fatalf("procuras = %d", r.finds)
	}
	e.advance(AutoEvery)
	r.set(func(r *fakeResolver) {
		r.match["mugis"] = LiveMatch{Ref: "BR1_7", StartedAt: e.now.Add(-20 * time.Second), LengthSeconds: 20}
	})
	e.svc.tick(ctx)
	got := e.status(t, p.ID)
	if got.RiotMatch != "BR1_7" || !got.ClosesAt.Equal(p.ClosesAt) || got.Status != StatusOpen {
		t.Fatalf("achou = %+v", got)
	}
	upd := eventsOf(e.pub.take(), EventUpdate)
	if len(upd) != 1 || upd[0].payload["palpite"].(map[string]any)["auto"].(map[string]any)["state"] != AutoInGame {
		t.Fatalf("update = %+v", upd)
	}
	// O 5º minuto do jogo não fecha nada: só a janela escolhida.
	e.advance(MaxGameAge)
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status != StatusOpen {
		t.Fatal("travou no 5º minuto do jogo")
	}
	e.advance(waitingWindow - MaxGameAge)
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status != StatusLocked {
		t.Fatal("não travou no fim da janela")
	}
}

func TestAutoResultadoVitoriaDerrotaERemake(t *testing.T) {
	cases := []struct {
		out    Outcome
		status Status
		winner string
		bia    int64
	}{
		{OutcomeWin, StatusResolved, OptionA, 1100},
		{OutcomeLoss, StatusResolved, OptionB, 900},
		{OutcomeVoid, StatusCancelled, "", 1000},
	}
	for _, c := range cases {
		e, r := newAutoEnv(t)
		ctx := context.Background()
		r.set(func(r *fakeResolver) { r.match["mugis"] = LiveMatch{Ref: "BR1_7", StartedAt: e.now} })
		p := openWaiting(t, e, r)
		e.advance(waitingWindow)
		e.svc.tick(ctx) // trava e confere: ainda sem resultado
		if e.status(t, p.ID).Status != StatusLocked {
			t.Fatalf("%v: pendente = %+v", c.out, e.status(t, p.ID))
		}
		r.set(func(r *fakeResolver) { r.outcome["BR1_7"] = c.out })
		e.advance(AutoEvery)
		e.svc.tick(ctx)
		got := e.status(t, p.ID)
		bia, _ := e.st.Points(ctx, "bia")
		if got.Status != c.status || got.Winner != c.winner || bia != c.bia {
			t.Fatalf("%v: %+v, bia = %d", c.out, got, bia)
		}
	}
}

// Remake que acaba com os palpites ainda abertos: anula sem travar antes.
func TestAutoResultadoComPalpiteAindaAberto(t *testing.T) {
	e, r := newAutoEnv(t)
	ctx := context.Background()
	r.set(func(r *fakeResolver) {
		r.match["mugis"] = LiveMatch{Ref: "BR1_7", StartedAt: e.now}
		r.outcome["BR1_7"] = OutcomeWin
	})
	p := openWaiting(t, e, r)
	e.svc.tick(ctx)
	if got := e.status(t, p.ID); got.Status != StatusResolved || got.Winner != OptionA {
		t.Fatalf("resolvido = %+v", got)
	}
}

// Review Focus 4: Riot fora do ar ou 429 só adia; o tick dos outros segue
// e a próxima conferência (30 s depois) resolve.
func TestAutoRiotForaDoArSoAdia(t *testing.T) {
	e, r := newAutoEnv(t)
	ctx := context.Background()
	r.set(func(r *fakeResolver) { r.match["mugis"] = LiveMatch{Ref: "BR1_7", StartedAt: e.now} })
	p := openWaiting(t, e, r)
	e.real("duda")
	e.calls.join("call-1", "duda")
	e.calls.share("call-1", "duda", true)
	manual, err := e.svc.Open(ctx, "call-1", "ana", OpenInput{SharerID: "duda", Question: "q", OptionA: "a", OptionB: "b"})
	if err != nil {
		t.Fatal(err)
	}
	// A live de duda acabou: o manual vence 30 min depois, no mesmo tick
	// em que a Riot devolve erro.
	e.onAir("mugis")
	e.svc.tick(ctx)
	r.set(func(r *fakeResolver) {
		r.outcome["BR1_7"] = OutcomeWin
		r.resultErr = errors.New("riot: limite de pedidos (espere 7s)")
	})
	e.advance(LiveGrace)
	e.svc.tick(ctx)
	if got := e.status(t, p.ID); got.Status != StatusLocked || got.Winner != "" {
		t.Fatalf("com erro resolveu: %+v", got)
	}
	if e.status(t, manual.ID).Status != StatusCancelled {
		t.Fatal("o erro da Riot travou o tick do manual")
	}
	calls := r.results
	e.advance(AutoEvery / 2)
	e.svc.tick(ctx)
	if r.results != calls {
		t.Fatal("conferiu antes de 30 s")
	}
	r.set(func(r *fakeResolver) { r.resultErr = nil })
	e.advance(AutoEvery / 2)
	e.svc.tick(ctx)
	if got := e.status(t, p.ID); got.Status != StatusResolved || got.Winner != OptionA {
		t.Fatalf("depois de voltar: %+v", got)
	}
}

func TestAutoSemPartidaEm15MinCancela(t *testing.T) {
	e, r := newAutoEnv(t)
	ctx := context.Background()
	p := openWaiting(t, e, r)
	e.advance(MatchWait - time.Second)
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status == StatusCancelled {
		t.Fatal("cancelou antes de 15 min")
	}
	e.advance(time.Second)
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status != StatusCancelled {
		t.Fatal("não cancelou em 15 min")
	}
}

// A partida apareceu tarde (a Riot ficou fora), com o jogo já adiantado e os
// palpites abertos: vale do mesmo jeito, sem cancelar nem encurtar a janela.
func TestAutoPartidaQueApareceTardeVale(t *testing.T) {
	e, r := newAutoEnv(t)
	ctx := context.Background()
	p := openWaiting(t, e, r)
	e.advance(8 * time.Minute)
	r.set(func(r *fakeResolver) {
		r.match["mugis"] = LiveMatch{Ref: "BR1_7", StartedAt: e.now.Add(-6 * time.Minute), LengthSeconds: 360}
	})
	e.svc.tick(ctx)
	got := e.status(t, p.ID)
	if got.Status != StatusOpen || got.RiotMatch != "BR1_7" || !got.ClosesAt.Equal(p.ClosesAt) {
		t.Fatalf("partida adiantada: %+v", got)
	}
}

// O palpite esperava a partida e ela começou numa fila sem resultado no
// match-v5: cancela já e devolve os pontos (não fica preso 3 h).
func TestAutoPartidaEmFilaSemResultadoCancelaEDevolve(t *testing.T) {
	e, r := newAutoEnv(t)
	ctx := context.Background()
	p := openWaiting(t, e, r)
	e.advance(AutoEvery)
	r.set(func(r *fakeResolver) {
		r.match["mugis"] = LiveMatch{Ref: "BR1_7", StartedAt: e.now, Queue: 0, GameType: "CUSTOM_GAME", Unsupported: true}
	})
	e.svc.tick(ctx)
	got := e.status(t, p.ID)
	bia, _ := e.st.Points(ctx, "bia")
	caio, _ := e.st.Points(ctx, "caio")
	if got.Status != StatusCancelled || got.RiotMatch != "" || bia != 1000 || caio != 1000 {
		t.Fatalf("fila sem resultado: %+v, bia = %d, caio = %d", got, bia, caio)
	}
}

func TestAutoDesiste3hDepoisDoInicioESegueSemLive(t *testing.T) {
	e, r := newAutoEnv(t)
	ctx := context.Background()
	r.set(func(r *fakeResolver) { r.match["mugis"] = LiveMatch{Ref: "BR1_7", StartedAt: e.now} })
	p := openWaiting(t, e, r)
	e.onAir() // a live acabou: o lol segue até a partida terminar
	e.svc.tick(ctx)
	e.advance(LiveGrace + time.Minute)
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status != StatusLocked {
		t.Fatalf("lol cancelado pelo fim da live: %+v", e.status(t, p.ID))
	}
	e.advance(AutoGiveUp)
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status != StatusCancelled {
		t.Fatal("não desistiu em 3 h")
	}
}

func TestAutoSemResolverSoCancelaPeloPrazo(t *testing.T) {
	e, r := newAutoEnv(t)
	ctx := context.Background()
	p := openWaiting(t, e, r)
	e.svc.resolvers = nil
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status != StatusOpen {
		t.Fatal("mexeu sem Resolver")
	}
	e.advance(MatchWait)
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status != StatusCancelled {
		t.Fatal("ficou preso sem Resolver")
	}
}
