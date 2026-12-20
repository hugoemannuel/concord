package salinhasemjogo

import (
	"context"
	"strings"
	"testing"
	"time"
)

func TestKickRules(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	v := w.publish(KindDuelo, 3, 0)
	if err := w.seat("caio", v.ID, SideA); err != nil {
		t.Fatal(err)
	}
	if _, err := w.svc.AcceptChallenge(ctx, SeatInput{UserID: "duda", MatchID: v.ID, ServerID: "cla", Origin: "https://salinha.app"}); err != nil {
		t.Fatal(err)
	}
	if err := w.seat("bia", v.ID, SideB); err != nil {
		t.Fatal(err)
	}

	cases := []struct {
		actor, target string
		want          error
	}{
		{"caio", "ana", ErrForbidden},  // ninguém tira o capitão
		{"ana", "duda", ErrForbidden},  // nem o capitão do outro lado
		{"duda", "caio", ErrForbidden}, // quem aceitou só mexe no lado B
		{"caio", "zeca", ErrNotFound},  // sem lugar
	}
	for _, c := range cases {
		if err := w.svc.Kick(ctx, c.actor, v.ID, c.target); err != c.want {
			t.Fatalf("%s tira %s: err = %v, quero %v", c.actor, c.target, err, c.want)
		}
	}
	if err := w.svc.Kick(ctx, "duda", v.ID, "bia"); err != nil {
		t.Fatal(err)
	}
	if err := w.svc.Kick(ctx, "ana", v.ID, "caio"); err != nil {
		t.Fatal(err)
	}
	got, _ := w.svc.Get(ctx, "ana", v.ID)
	for _, s := range got.Seats {
		if s.UserID != nil && (*s.UserID == "bia" || *s.UserID == "caio") {
			t.Fatalf("%s continua no time", *s.UserID)
		}
	}
	dms := w.notify.sent["caio"]
	if len(dms) == 0 || !strings.Contains(dms[len(dms)-1], "tirou você do time") {
		t.Fatalf("DM de quem saiu = %v", dms)
	}
}

func TestReminderTenMinutesBeforeGoesOnceToEveryoneSeated(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	v := w.publish(KindVagas, 5, 0)
	if err := w.seat("bia", v.ID, ""); err != nil {
		t.Fatal(err)
	}

	w.now = w.now.Add(40 * time.Minute) // faltam 20 min
	w.svc.Sweep(ctx)
	if n := countContaining(w.notify.sent["bia"], "começa em 10 minutos"); n != 0 {
		t.Fatalf("lembrete cedo demais: %d", n)
	}

	w.now = w.now.Add(11 * time.Minute) // faltam 9 min
	w.svc.Sweep(ctx)
	w.svc.Sweep(ctx)
	for _, u := range []string{"ana", "bia"} {
		if n := countContaining(w.notify.sent[u], "começa em 10 minutos"); n != 1 {
			t.Fatalf("%s recebeu %d lembretes, quero 1", u, n)
		}
		if n := len(w.pub.noticesTo(u)); n == 0 {
			t.Fatalf("%s sem aviso na tela", u)
		}
	}
}

func countContaining(list []string, part string) int {
	n := 0
	for _, s := range list {
		if strings.Contains(s, part) {
			n++
		}
	}
	return n
}
