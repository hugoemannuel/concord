package palpite

import (
	"context"
	"errors"
	"reflect"
	"testing"
)

func TestListSoParticipante(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana")
	e.live("mugis", "ana")
	if _, err := e.svc.List(ctx, "call-1", "fora"); !errors.Is(err, ErrNotParticipant) {
		t.Fatalf("fora: %v", err)
	}
	view, err := e.svc.List(ctx, "call-1", "ana")
	if err != nil || view.Palpites == nil || len(view.Palpites) != 0 {
		t.Fatalf("vazia = %#v, %v", view, err)
	}
	// Sem o Resolver (Riot desligada), ninguém tem o modo LoL; lista vazia, não nil.
	if view.LoLSharers == nil || len(view.LoLSharers) != 0 || view.CanModerate {
		t.Fatalf("sem Riot = %#v", view)
	}
	p := e.open(t, "ana")
	if view, _ := e.svc.List(ctx, "call-1", "ana"); len(view.Palpites) != 1 || view.Palpites[0].ID != p.ID || view.Palpites[0].My != nil {
		t.Fatalf("lista = %+v", view)
	}
}

// A lista diz quem transmite com conta da Riot (modo LoL) e se quem pede
// modera a call (pode cancelar).
func TestListDizQuemTemLoLEQuemModera(t *testing.T) {
	e, r := newAutoEnv(t)
	ctx := context.Background()
	r.set(func(r *fakeResolver) { r.labels["mugis"] = "Mugis#BR1"; r.labels["ana"] = "Ana#BR1" })
	e.calls.share("call-1", "bia", true)
	view, err := e.svc.List(ctx, "call-1", "ana")
	if err != nil || !reflect.DeepEqual(view.LoLSharers, []string{"mugis"}) || view.CanModerate {
		t.Fatalf("lista = %#v, %v", view, err)
	}
	if r.finds != 0 {
		t.Fatalf("a lista procurou partida na Riot: %d", r.finds)
	}
	e.calls.moderators["call-1|ana"] = true
	if view, _ := e.svc.List(ctx, "call-1", "ana"); !view.CanModerate {
		t.Fatalf("moderador = %#v", view)
	}
	r.set(func(r *fakeResolver) { r.linkedErr = errors.New("banco fora") })
	if _, err := e.svc.List(ctx, "call-1", "ana"); err == nil {
		t.Fatal("erro do banco sumiu")
	}
}
