package palpite

import (
	"context"
	"errors"
	"testing"
	"time"
)

// Aberto: os totais projetados e, para quem pediu, quanto fica e quanto
// volta se travasse agora; a sala da call recebe a projeção sem a aposta
// de ninguém.
func TestViewProjetaOExcesso(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia", "caio")
	e.live("mugis", "ana", "bia", "caio")
	p := e.open(t, "ana")

	if _, err := e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 500, Excess: "tudo"}); !errors.Is(err, ErrInvalid) {
		t.Fatalf("escolha torta: %v", err)
	}
	e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 500})
	got, err := e.svc.Stake(ctx, p.ID, "caio", StakeInput{Option: OptionB, Points: 100})
	if err != nil || got.ProjectedA != 100 || got.ProjectedB != 100 || got.TotalA != 500 {
		t.Fatalf("projeção = %+v, %v", got, err)
	}
	if m := got.My; m.Kept != 100 || m.Returned != 0 || m.Staked != 100 {
		t.Fatalf("o leve não muda: %+v", m)
	}
	if len(got.Stakes) != 2 || got.Stakes[0] != (PoolStake{Option: OptionA, Points: 500, Excess: ExcessWithdraw}) {
		t.Fatalf("apostas sem dono = %+v", got.Stakes)
	}
	upd := eventsOf(e.pub.take(), EventUpdate)
	last := upd[len(upd)-1].payload["palpite"].(map[string]any)
	if last["projected_a"] != float64(100) || last["my"] != nil || len(last["stakes"].([]any)) != 2 {
		t.Fatalf("evento = %+v", last)
	}
	view, _ := e.svc.List(ctx, "call-1", "bia")
	if m := view.Palpites[0].My; m.Kept != 100 || m.Returned != 400 || m.Staked != 500 || m.Excess != ExcessWithdraw {
		t.Fatalf("bia = %+v", m)
	}

	got, err = e.svc.SetExcess(ctx, p.ID, "bia", ExcessInput{Excess: ExcessKeep})
	if err != nil || got.ProjectedA != 500 || got.My.Kept != 500 || got.My.Returned != 0 || got.My.Excess != ExcessKeep {
		t.Fatalf("manter = %+v, %v", got, err)
	}
	if upd := eventsOf(e.pub.take(), EventUpdate); len(upd) != 1 || upd[0].payload["palpite"].(map[string]any)["projected_a"] != float64(500) {
		t.Fatalf("trocar a escolha avisa a call: %+v", upd)
	}
}

func TestSetExcessRegras(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia", "fora")
	e.live("mugis", "ana", "bia")
	p := e.open(t, "ana")
	e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 50})

	cases := []struct {
		user, id string
		in       ExcessInput
		want     error
	}{
		{"bia", p.ID, ExcessInput{}, ErrInvalid},
		{"bia", p.ID, ExcessInput{Excess: "tudo"}, ErrInvalid},
		{"bia", "nao-existe", ExcessInput{Excess: ExcessKeep}, ErrNotFound},
		{"fora", p.ID, ExcessInput{Excess: ExcessKeep}, ErrNotParticipant},
		{"ana", p.ID, ExcessInput{Excess: ExcessKeep}, ErrNoBet},
	}
	for _, c := range cases {
		if _, err := e.svc.SetExcess(ctx, c.id, c.user, c.in); !errors.Is(err, c.want) {
			t.Fatalf("%+v: %v", c, err)
		}
	}
	e.svc.Lock(ctx, p.ID, "ana")
	if _, err := e.svc.SetExcess(ctx, p.ID, "bia", ExcessInput{Excess: ExcessKeep}); !errors.Is(err, ErrClosed) {
		t.Fatalf("depois da trava: %v", err)
	}
}

// A trava à mão devolve o excesso e avisa o saldo novo; depois dela, a
// aposta mostra o que voltou e o que ficou.
func TestLockDevolveOExcessoEAvisa(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia", "caio")
	e.live("mugis", "ana", "bia", "caio")
	p := e.open(t, "ana")
	e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 500})
	e.svc.Stake(ctx, p.ID, "caio", StakeInput{Option: OptionB, Points: 100})
	e.pub.take()

	if _, err := e.svc.Lock(ctx, p.ID, "ana"); err != nil {
		t.Fatal(err)
	}
	pts := eventsOf(e.pub.take(), EventPoints)
	if len(pts) != 1 || pts[0].room != "user:bia" || pts[0].payload["points"] != float64(900) {
		t.Fatalf("pontos = %+v", pts)
	}
	view, _ := e.svc.List(ctx, "call-1", "bia")
	got := view.Palpites[0]
	if m := got.My; m.Points != 100 || m.Kept != 100 || m.Returned != 400 || m.Staked != 500 {
		t.Fatalf("bia = %+v", m)
	}
	if got.ProjectedA != 100 || got.TotalA != 100 || got.ProjectedB != 100 {
		t.Fatalf("depois da trava = %+v", got)
	}
	e.svc.Resolve(ctx, p.ID, "ana", ResolveInput{Winner: OptionA})
	if b, _ := e.st.Points(ctx, "bia"); b != 1100 {
		t.Fatalf("bia = %d", b)
	}
}

// O tick que trava no fim da janela também devolve e avisa.
func TestTickTravaEDevolveOExcesso(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia", "caio")
	e.live("mugis", "ana", "bia", "caio")
	p := e.open(t, "ana")
	e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionB, Points: 100})
	e.svc.Stake(ctx, p.ID, "caio", StakeInput{Option: OptionA, Points: 250})
	e.pub.take()
	e.advance(DefaultWindow * time.Second)
	e.svc.tick(ctx)
	pts := eventsOf(e.pub.take(), EventPoints)
	if len(pts) != 1 || pts[0].room != "user:caio" || pts[0].payload["points"] != float64(900) {
		t.Fatalf("pontos = %+v", pts)
	}
}
