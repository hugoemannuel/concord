package palpite

import (
	"context"
	"errors"
	"testing"
)

// Palpite travado com ana (abriu), mugis (transmite), bia no a, caio e
// duda no b, e mod e modbet moderando (modbet palpitou no a).
func lockedEnv(t *testing.T) (*env, Palpite) {
	t.Helper()
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia", "caio", "duda", "mod", "modbet", "fora")
	e.live("mugis", "ana", "bia", "caio", "duda", "mod", "modbet")
	e.calls.moderators["call-1|mod"] = true
	e.calls.moderators["call-1|modbet"] = true
	p := e.open(t, "ana")
	for u, in := range map[string]StakeInput{
		"bia": {Option: OptionA, Points: 100}, "modbet": {Option: OptionA, Points: 50},
		"caio": {Option: OptionB, Points: 100}, "duda": {Option: OptionB, Points: 50},
	} {
		if _, err := e.svc.Stake(ctx, p.ID, u, in); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := e.svc.Lock(ctx, p.ID, "ana"); err != nil {
		t.Fatal(err)
	}
	e.pub.take()
	return e, p
}

// Aberto: quem abriu, quem transmite ou quem modera cancela direto (como
// sempre foi).
func TestCancelAbertoSegueDireto(t *testing.T) {
	for _, who := range []string{"ana", "mugis", "mod", "modbet"} {
		e := newEnv(t)
		e.real("mugis", "ana", "mod", "modbet")
		e.live("mugis", "ana", "mod", "modbet")
		e.calls.moderators["call-1|mod"] = true
		e.calls.moderators["call-1|modbet"] = true
		p := e.open(t, "ana")
		e.svc.Stake(context.Background(), p.ID, "modbet", StakeInput{Option: OptionA, Points: 50})
		if got, err := e.svc.Cancel(context.Background(), p.ID, who); err != nil || got.Status != StatusCancelled {
			t.Fatalf("%s aberto = %+v, %v", who, got, err)
		}
	}
}

// Travado: quem modera sem palpite cancela direto; quem abriu, transmite ou
// palpitou (moderador com palpite também) só pede; quem não tem nada com o
// palpite não pode.
func TestCancelTravadoPedeAoOutroLado(t *testing.T) {
	ctx := context.Background()
	e, p := lockedEnv(t)
	if _, err := e.svc.Cancel(ctx, p.ID, "fora"); !errors.Is(err, ErrForbidden) {
		t.Fatalf("de fora: %v", err)
	}
	got, err := e.svc.Cancel(ctx, p.ID, "modbet")
	if err != nil || got.Status != StatusLocked || got.CancelRequest == nil {
		t.Fatalf("moderador com palpite pede = %+v, %v", got, err)
	}
	if r := got.CancelRequest; r.By != "modbet" || r.Needed != 2 || r.Accepted != 0 || r.Mine != MineRequested {
		t.Fatalf("pedido = %+v", r)
	}
	upd := eventsOf(e.pub.take(), EventUpdate)
	req := upd[len(upd)-1].payload["palpite"].(map[string]any)["cancel_request"].(map[string]any)
	if _, ok := req["mine"]; ok || req["by"] != "modbet" || req["needed"] != float64(2) {
		t.Fatalf("a sala recebe o pedido sem o mine: %v", req)
	}
	view, _ := e.svc.List(ctx, "call-1", "caio")
	if view.Palpites[0].CancelRequest.Mine != MinePending {
		t.Fatalf("caio = %+v", view.Palpites[0].CancelRequest)
	}
	if _, err := e.svc.AcceptCancel(ctx, p.ID, "bia"); !errors.Is(err, ErrForbidden) {
		t.Fatalf("o mesmo lado não responde: %v", err)
	}
	got, err = e.svc.AcceptCancel(ctx, p.ID, "caio")
	if err != nil || got.CancelRequest.Accepted != 1 || got.CancelRequest.Mine != MineAccepted {
		t.Fatalf("caio aceita = %+v, %v", got.CancelRequest, err)
	}
	e.pub.take()
	got, err = e.svc.AcceptCancel(ctx, p.ID, "duda")
	if err != nil || got.Status != StatusCancelled || got.CancelRequest != nil {
		t.Fatalf("duda aceita = %+v, %v", got, err)
	}
	if pts := eventsOf(e.pub.take(), EventPoints); len(pts) != 4 {
		t.Fatalf("todo mundo recebe de volta: %+v", pts)
	}
	if b, _ := e.st.Points(ctx, "bia"); b != InitialPoints {
		t.Fatalf("bia = %d", b)
	}
}

func TestCancelTravadoModeradorSemPalpiteDireto(t *testing.T) {
	e, p := lockedEnv(t)
	if got, err := e.svc.Cancel(context.Background(), p.ID, "mod"); err != nil || got.Status != StatusCancelled {
		t.Fatalf("moderador sem palpite = %+v, %v", got, err)
	}
}

func TestCancelTravadoRecusaEEspera(t *testing.T) {
	ctx := context.Background()
	e, p := lockedEnv(t)
	// Quem transmite (sem palpite) pergunta aos dois lados.
	got, _ := e.svc.Cancel(ctx, p.ID, "mugis")
	if got.CancelRequest.Needed != 4 {
		t.Fatalf("pedido = %+v", got.CancelRequest)
	}
	got, err := e.svc.RefuseCancel(ctx, p.ID, "bia")
	if err != nil || got.CancelRequest != nil || got.CancelRefused == nil || got.CancelRefused.By != "mugis" {
		t.Fatalf("recusa = %+v, %v", got, err)
	}
	if _, err := e.svc.Cancel(ctx, p.ID, "ana"); !errors.Is(err, ErrCancelWait) {
		t.Fatalf("pedir logo de novo: %v", err)
	}
	if _, err := e.svc.AcceptCancel(ctx, p.ID, "caio"); !errors.Is(err, ErrNoRequest) {
		t.Fatalf("sem pedido: %v", err)
	}
	e.advance(CancelWait)
	if got, err := e.svc.Cancel(ctx, p.ID, "ana"); err != nil || got.CancelRequest == nil {
		t.Fatalf("depois de 2 min = %+v, %v", got, err)
	}
}

// Quem faltava aceitar saiu (conta apagada): o tick cancela.
func TestTickCancelaQuandoQuemFaltavaSaiu(t *testing.T) {
	ctx := context.Background()
	e, p := lockedEnv(t)
	e.svc.Cancel(ctx, p.ID, "bia")
	e.svc.AcceptCancel(ctx, p.ID, "caio")
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status != StatusLocked {
		t.Fatal("cancelou faltando a duda")
	}
	e.st.dropBet(p.ID, "duda")
	e.svc.tick(ctx)
	if e.status(t, p.ID).Status != StatusCancelled {
		t.Fatal("não cancelou depois que a duda saiu")
	}
}
