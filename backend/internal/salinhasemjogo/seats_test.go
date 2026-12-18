package salinhasemjogo

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"
)

func TestClaimVagaGivesAccessAndDM(t *testing.T) {
	w := newWorld()
	v := w.publish(KindVagas, 3, 0)
	if err := w.seat("bia", v.ID, ""); err != nil {
		t.Fatal(err)
	}
	if len(w.access.issued) != 1 {
		t.Fatalf("acessos = %v", w.access.issued)
	}
	in := w.access.issued[0]
	if in.ServerID != "toca" || in.ChannelID != "toca:voz" || in.IssuedBy != "ana" || !in.ExpiresAt.Equal(w.now.Add(4*time.Hour)) {
		t.Fatalf("acesso = %+v (até o horário + 3h)", in)
	}
	dm := w.notify.sent["bia"][0]
	for _, want := range []string{"**Valorant**", "call voz da Toca do Mugis", "https://salinha.app/salinhas/" + v.ID} {
		if !strings.Contains(dm, want) {
			t.Errorf("DM sem %q: %q", want, dm)
		}
	}
	if err := w.seat("bia", v.ID, ""); !errors.Is(err, ErrAlreadyIn) {
		t.Fatalf("de novo: %v", err)
	}
	if err := w.seat("duda", v.ID, ""); err != nil {
		t.Fatal(err)
	}
	if err := w.seat("edu", v.ID, ""); !errors.Is(err, ErrFull) {
		t.Fatalf("time completo: %v", err)
	}
}

func TestClaimVagaMemberAndBanned(t *testing.T) {
	w := newWorld()
	v := w.publish(KindVagas, 3, 0)
	if err := w.seat("caio", v.ID, ""); err != nil {
		t.Fatal(err)
	}
	if len(w.access.issued) != 0 {
		t.Fatal("membro do servidor não precisa de acesso de visitante")
	}
	if len(w.notify.sent["caio"]) != 1 {
		t.Fatal("membro também recebe a DM com o link")
	}
	if err := w.seat("mau", v.ID, ""); !errors.Is(err, ErrBanned) {
		t.Fatalf("banido: %v", err)
	}
}

func TestClaimClosedOrStarted(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	v := w.publish(KindVagas, 3, 0)
	w.now = w.now.Add(time.Hour)
	if err := w.seat("bia", v.ID, ""); !errors.Is(err, ErrGone) {
		t.Fatalf("depois do horário: %v", err)
	}
	if err := w.seat("bia", "nao-existe", ""); !errors.Is(err, ErrNotFound) {
		t.Fatalf("sem partida: %v", err)
	}
	if err := w.svc.Release(ctx, "bia", v.ID); !errors.Is(err, ErrGone) {
		t.Fatalf("soltar depois do horário: %v", err)
	}
}

func TestReleaseEndsAccessButNotForCaptains(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	v := w.publish(KindVagas, 3, 0)
	if err := w.seat("bia", v.ID, ""); err != nil {
		t.Fatal(err)
	}
	if err := w.svc.Release(ctx, "ana", v.ID); !errors.Is(err, ErrForbidden) {
		t.Fatalf("quem publicou cancela, não solta: %v", err)
	}
	if err := w.svc.Release(ctx, "bia", v.ID); err != nil {
		t.Fatal(err)
	}
	if len(w.access.ended) != 1 || w.access.ended[0] != "pass-bia" {
		t.Fatalf("acesso da bia encerrado: %v", w.access.ended)
	}
	if err := w.svc.Release(ctx, "bia", v.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("sem lugar: %v", err)
	}
	if err := w.seat("bia", v.ID, ""); err != nil {
		t.Fatalf("a vaga volta: %v", err)
	}
}

func TestDuelFlow(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	v := w.publish(KindDuelo, 2, 0)
	accept := func(user, server string) error {
		_, err := w.svc.AcceptChallenge(ctx, SeatInput{UserID: user, MatchID: v.ID, ServerID: server, Origin: "https://salinha.app"})
		return err
	}
	if err := w.seat("bia", v.ID, SideB); !errors.Is(err, ErrNoChallenger) {
		t.Fatalf("lado B antes do aceite: %v", err)
	}
	if err := accept("caio", "toca"); !errors.Is(err, ErrSameServer) {
		t.Fatalf("o próprio servidor: %v", err)
	}
	if err := accept("edu", "fora"); !errors.Is(err, ErrNotParticipating) {
		t.Fatalf("servidor fora: %v", err)
	}
	if err := accept("zeca", "cla"); !errors.Is(err, ErrNotMember) {
		t.Fatalf("não membro do clã: %v", err)
	}
	if err := accept("mau", "cla"); !errors.Is(err, ErrBanned) {
		t.Fatalf("banido da toca: %v", err)
	}
	if err := accept("bia", "cla"); err != nil {
		t.Fatal(err)
	}
	if err := accept("duda", "cla"); !errors.Is(err, ErrAlreadyAccepted) {
		t.Fatalf("segundo aceite: %v", err)
	}
	if err := w.seat("caio", v.ID, SideB); !errors.Is(err, ErrNotMember) {
		t.Fatalf("lado B só do clã: %v", err)
	}
	if err := w.seat("caio", v.ID, SideA); err != nil {
		t.Fatal(err)
	}
	if err := w.seat("duda", v.ID, SideB); err != nil {
		t.Fatal(err)
	}
	if err := w.svc.Release(ctx, "bia", v.ID); !errors.Is(err, ErrForbidden) {
		t.Fatalf("quem aceitou desfaz, não solta: %v", err)
	}
	if err := w.svc.UndoChallenge(ctx, "caio", v.ID); !errors.Is(err, ErrForbidden) {
		t.Fatalf("quem é do outro lado não desfaz: %v", err)
	}
	if err := w.svc.UndoChallenge(ctx, "bia", v.ID); err != nil {
		t.Fatal(err)
	}
	if len(w.access.ended) != 2 {
		t.Fatalf("o lado B inteiro perde o acesso: %v", w.access.ended)
	}
	sent := w.notify.sent["duda"]
	if last := sent[len(sent)-1]; !strings.Contains(last, "A Clã do Pão desfez o aceite do duelo de **Valorant**") {
		t.Fatalf("DM da duda: %q", last)
	}
	if err := accept("duda", "cla"); err != nil {
		t.Fatalf("o desafio volta a ficar aberto: %v", err)
	}
}

func TestAcceptRollsBackWhenTheCaptainCannotSit(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	v := w.publish(KindDuelo, 2, 0)
	w.access.fail = errors.New("banco fora")
	if _, err := w.svc.AcceptChallenge(ctx, SeatInput{UserID: "duda", MatchID: v.ID, ServerID: "cla"}); err == nil {
		t.Fatal("o acesso falhou, o aceite também")
	}
	m, seats, _ := w.store.Get(ctx, v.ID)
	if m.ChallengerServerID != nil || holds(seats, SideB, 0, "duda") {
		t.Fatal("sem capitão o desafio continua aberto e o lugar volta")
	}
}
