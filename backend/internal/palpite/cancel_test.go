package palpite

import (
	"reflect"
	"testing"
	"time"
)

var cancelBets = []Bet{
	{UserID: "a1", Option: OptionA, Points: 100},
	{UserID: "a2", Option: OptionA, Points: 50},
	{UserID: "b1", Option: OptionB, Points: 80},
	{UserID: "b2", Option: OptionB, Points: 0}, // saiu com tudo de volta na trava
}

// Quem precisa aceitar: quem tem pontos no lado contrário ao de quem pediu;
// sem lado (quem pediu não palpitou), todo mundo que palpitou.
func TestCancelAsked(t *testing.T) {
	cases := []struct {
		by, side string
		want     []string
	}{
		{"a1", OptionA, []string{"b1"}},
		{"b1", OptionB, []string{"a1", "a2"}},
		{"ana", "", []string{"a1", "a2", "b1"}},
		{"a1", "", []string{"a2", "b1"}},
	}
	for _, c := range cases {
		if got := cancelAsked(cancelBets, c.by, c.side); !reflect.DeepEqual(got, c.want) {
			t.Fatalf("%s/%q = %v, quer %v", c.by, c.side, got, c.want)
		}
	}
	if got := cancelAsked([]Bet{{UserID: "a1", Option: OptionA, Points: 10}}, "a1", OptionA); len(got) != 0 {
		t.Fatalf("outro lado vazio = %v", got)
	}
}

func TestCancelAgreement(t *testing.T) {
	rec := CancelRecord{By: "b1", Side: OptionB, Status: CancelPending, Answers: map[string]bool{"a1": true, "x": true, "b1": true}}
	if acc, need := agreement(cancelBets, rec); acc != 1 || need != 2 {
		t.Fatalf("aceitos %d de %d", acc, need)
	}
	rec.Answers["a2"] = true
	if acc, need := agreement(cancelBets, rec); acc != 2 || need != 2 {
		t.Fatalf("aceitos %d de %d", acc, need)
	}
}

func TestWithCancelVisaoDeCadaUm(t *testing.T) {
	locked := Palpite{Status: StatusLocked}
	rec := &CancelRecord{By: "b1", Side: OptionB, Status: CancelPending, Answers: map[string]bool{"a1": true}}
	cases := []struct {
		user, mine string
	}{
		{"b1", MineRequested},
		{"a1", MineAccepted},
		{"a2", MinePending},
		{"ana", MineNone},
		{"", ""},
	}
	for _, c := range cases {
		got := withCancel(locked, cancelBets, rec, c.user)
		want := &CancelRequestView{By: "b1", Accepted: 1, Needed: 2, Mine: c.mine}
		if !reflect.DeepEqual(got.CancelRequest, want) || got.CancelRefused != nil {
			t.Fatalf("%q = %+v", c.user, got.CancelRequest)
		}
	}
	// Recusado: o pedido some e fica quem pediu e quando dá para pedir de novo.
	closed := time.Date(2026, 12, 4, 12, 0, 0, 0, time.UTC)
	got := withCancel(locked, cancelBets, &CancelRecord{By: "b1", Status: CancelRefused, ClosedAt: &closed}, "b1")
	if got.CancelRequest != nil || got.CancelRefused == nil || got.CancelRefused.By != "b1" || !got.CancelRefused.RetryAt.Equal(closed.Add(CancelWait)) {
		t.Fatalf("recusado = %+v / %+v", got.CancelRequest, got.CancelRefused)
	}
	// Sem pedido, ou o palpite já acabou: nada.
	for _, p := range []Palpite{locked, {Status: StatusCancelled}} {
		r := rec
		if p.Status == StatusLocked {
			r = nil
		}
		if got := withCancel(p, cancelBets, r, "a1"); got.CancelRequest != nil || got.CancelRefused != nil {
			t.Fatalf("%s = %+v", p.Status, got)
		}
	}
}

func TestCancelWaitDepoisDaRecusa(t *testing.T) {
	closed := time.Date(2026, 12, 4, 12, 0, 0, 0, time.UTC)
	rec := &CancelRecord{Status: CancelRefused, ClosedAt: &closed}
	if !mustWait(rec, closed.Add(CancelWait-time.Second)) || mustWait(rec, closed.Add(CancelWait)) {
		t.Fatal("espera de 2 min depois da recusa")
	}
	if mustWait(nil, closed) || mustWait(&CancelRecord{Status: CancelClosed, ClosedAt: &closed}, closed) {
		t.Fatal("só a recusa faz esperar")
	}
}
