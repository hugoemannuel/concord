package palpite

import (
	"context"
	"errors"
	"testing"
	"time"
)

// Aberto, 1 contra 1: sem escolha o lado pesado aceitou (nada volta); ao
// escolher retirar, os totais projetados e o que fica e volta para ele são os
// de uma trava agora. A sala da call recebe a projeção sem a aposta de
// ninguém.
func TestViewProjetaOExcessoNoUmContraUm(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia", "caio")
	e.live("mugis", "ana", "bia", "caio")
	p := e.open(t, "ana")

	e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 500})
	got, err := e.svc.Stake(ctx, p.ID, "caio", StakeInput{Option: OptionB, Points: 100})
	if err != nil || got.ProjectedA != 500 || got.ProjectedB != 100 || got.TotalA != 500 {
		t.Fatalf("sem escolha, o pesado aceitou: %+v, %v", got, err)
	}
	if len(got.Stakes) != 2 || got.Stakes[0] != (PoolStake{Option: OptionA, Points: 500, Excess: ExcessKeep}) {
		t.Fatalf("apostas sem dono = %+v", got.Stakes)
	}
	view, _ := e.svc.List(ctx, "call-1", "bia")
	if m := view.Palpites[0].My; m.Kept != 500 || m.Returned != 0 || m.Staked != 500 || m.Excess != ExcessKeep {
		t.Fatalf("bia sem escolha = %+v", m)
	}
	e.pub.take()

	got, err = e.svc.SetExcess(ctx, p.ID, "bia", ExcessInput{Excess: ExcessWithdraw})
	if err != nil || got.ProjectedA != 100 || got.ProjectedB != 100 || got.TotalA != 500 {
		t.Fatalf("retirar = %+v, %v", got, err)
	}
	if m := got.My; m.Kept != 100 || m.Returned != 400 || m.Staked != 500 || m.Excess != ExcessWithdraw {
		t.Fatalf("bia retirando = %+v", m)
	}
	upd := eventsOf(e.pub.take(), EventUpdate)
	if len(upd) != 1 {
		t.Fatalf("trocar a escolha avisa a call: %+v", upd)
	}
	last := upd[0].payload["palpite"].(map[string]any)
	if last["projected_a"] != float64(100) || last["my"] != nil || len(last["stakes"].([]any)) != 2 {
		t.Fatalf("evento = %+v", last)
	}
	view, _ = e.svc.List(ctx, "call-1", "caio")
	if m := view.Palpites[0].My; m.Kept != 100 || m.Returned != 0 || m.Staked != 100 {
		t.Fatalf("o leve não muda: %+v", m)
	}
}

// Entrou uma terceira pessoa: não há mais regra nenhuma. A projeção volta
// aos totais e nada voltaria para quem tinha escolhido retirar.
func TestViewSemExcessoComMaisDeDuasPessoas(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia", "caio")
	e.live("mugis", "ana", "bia", "caio")
	p := e.open(t, "ana")
	e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionB, Points: 200})
	e.svc.Stake(ctx, p.ID, "caio", StakeInput{Option: OptionA, Points: 50})
	e.svc.SetExcess(ctx, p.ID, "bia", ExcessInput{Excess: ExcessWithdraw})

	got, err := e.svc.Stake(ctx, p.ID, "mugis", StakeInput{Option: OptionA, Points: 5})
	if err != nil || got.ProjectedA != 55 || got.ProjectedB != 200 {
		t.Fatalf("projeção com 3 pessoas = %+v, %v", got, err)
	}
	view, _ := e.svc.List(ctx, "call-1", "bia")
	if m := view.Palpites[0].My; m.Kept != 200 || m.Returned != 0 || m.Staked != 200 {
		t.Fatalf("bia = %+v", m)
	}
	// O app recebe a escolha que vale: fora do 1 contra 1, ninguém retira (o
	// app antigo corta na conta dele toda aposta marcada withdraw).
	if m := view.Palpites[0].My; m.Excess != ExcessKeep {
		t.Fatalf("escolha de bia com 3 pessoas = %q", m.Excess)
	}
	for _, st := range got.Stakes {
		if st.Excess != ExcessKeep {
			t.Fatalf("apostas sem dono com 3 pessoas = %+v", got.Stakes)
		}
	}
	// E retirar não é mais uma escolha possível; aceitar segue valendo.
	if _, err := e.svc.SetExcess(ctx, p.ID, "bia", ExcessInput{Excess: ExcessWithdraw}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("retirar com 3 pessoas: %v", err)
	}
	if _, err := e.svc.SetExcess(ctx, p.ID, "bia", ExcessInput{Excess: ExcessKeep}); err != nil {
		t.Fatalf("aceitar com 3 pessoas: %v", err)
	}
	e.pub.take()
	if _, err := e.svc.Lock(ctx, p.ID, "ana"); err != nil {
		t.Fatal(err)
	}
	if pts := eventsOf(e.pub.take(), EventPoints); len(pts) != 0 {
		t.Fatalf("a trava não devolve nada: %+v", pts)
	}
	// Ganha leva o bolo inteiro (255), na proporção: caio 50/55, mugis 5/55.
	e.svc.Resolve(ctx, p.ID, "ana", ResolveInput{Winner: OptionA})
	caio, _ := e.st.Points(ctx, "caio")
	mugis, _ := e.st.Points(ctx, "mugis")
	if caio != 1000-50+232 || mugis != 1000-5+23 {
		t.Fatalf("caio %d, mugis %d", caio, mugis)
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
		// Sozinha no palpite não é um 1 contra 1: não há o que retirar.
		{"bia", p.ID, ExcessInput{Excess: ExcessWithdraw}, ErrForbidden},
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

// 1 contra 1 com o pesado retirando: a trava à mão devolve o excesso e avisa
// o saldo novo; depois dela, a aposta mostra o que voltou e o que ficou.
func TestLockDevolveOExcessoEAvisa(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia", "caio")
	e.live("mugis", "ana", "bia", "caio")
	p := e.open(t, "ana")
	e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 500})
	e.svc.Stake(ctx, p.ID, "caio", StakeInput{Option: OptionB, Points: 100})
	e.svc.SetExcess(ctx, p.ID, "bia", ExcessInput{Excess: ExcessWithdraw})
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

// O tick que trava no fim da janela também devolve e avisa (1 contra 1, retirando).
func TestTickTravaEDevolveOExcesso(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia", "caio")
	e.live("mugis", "ana", "bia", "caio")
	p := e.open(t, "ana")
	e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionB, Points: 100})
	e.svc.Stake(ctx, p.ID, "caio", StakeInput{Option: OptionA, Points: 250})
	e.svc.SetExcess(ctx, p.ID, "caio", ExcessInput{Excess: ExcessWithdraw})
	e.pub.take()
	e.advance(DefaultWindow * time.Second)
	e.svc.tick(ctx)
	pts := eventsOf(e.pub.take(), EventPoints)
	if len(pts) != 1 || pts[0].room != "user:caio" || pts[0].payload["points"] != float64(900) {
		t.Fatalf("pontos = %+v", pts)
	}
}

// 1 contra 1 sem escolha até a trava: o pesado aceitou. Nada volta e quem
// acerta leva o bolo inteiro (o exemplo do dono: 50 contra 300).
func TestLockSemEscolhaAceitaADiferenca(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia", "caio")
	e.live("mugis", "ana", "bia", "caio")
	p := e.open(t, "ana")
	e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 50})
	e.svc.Stake(ctx, p.ID, "caio", StakeInput{Option: OptionB, Points: 300})
	e.pub.take()
	e.advance(DefaultWindow * time.Second)
	e.svc.tick(ctx)
	if pts := eventsOf(e.pub.take(), EventPoints); len(pts) != 0 {
		t.Fatalf("nada volta na trava: %+v", pts)
	}
	e.svc.Resolve(ctx, p.ID, "ana", ResolveInput{Winner: OptionA})
	bia, _ := e.st.Points(ctx, "bia")
	caio, _ := e.st.Points(ctx, "caio")
	if bia != 1000+300 || caio != 1000-300 {
		t.Fatalf("bia %d, caio %d", bia, caio)
	}
}
