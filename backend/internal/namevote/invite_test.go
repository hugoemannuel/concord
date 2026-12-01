package namevote

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"
)

// fakeInvites: quem já recebeu o convite (como name_vote_invites).
type fakeInvites map[string]bool

func (f fakeInvites) MarkInvited(_ context.Context, userID string) (bool, error) {
	if f[userID] {
		return false, nil
	}
	f[userID] = true
	return true, nil
}

func newInviteService(t *testing.T) (*Service, *fakeStore, *fakeNotifier, fakeInvites) {
	t.Helper()
	s, st, _, n := newTestService(before)
	inv := fakeInvites{}
	s.WithInvites(inv)
	return s, st, n, inv
}

const link = "https://salinha.exemplo/votacao-nome"

func TestInviteMandaUmaVezSo(t *testing.T) {
	s, _, n, _ := newInviteService(t)
	sent, err := s.Invite(ctx, "u1", link)
	if err != nil || !sent {
		t.Fatalf("primeira: %v %v", sent, err)
	}
	if !strings.HasSuffix(n.sent["u1"], "\n\n"+link) {
		t.Fatalf("DM sem o link no fim: %q", n.sent["u1"])
	}
	delete(n.sent, "u1")
	if sent, err := s.Invite(ctx, "u1", link); err != nil || sent || n.sent["u1"] != "" {
		t.Fatalf("segunda mandou de novo: %v %v", sent, err)
	}
}

func TestInviteNaoMandaParaQuemJaParticipou(t *testing.T) {
	s, st, n, inv := newInviteService(t)
	if _, err := s.Suggest(ctx, "autor", "Resenha"); err != nil {
		t.Fatal(err)
	}
	st.votes["eleitor"] = st.options[0].ID
	for _, u := range []string{"autor", "eleitor"} {
		if sent, err := s.Invite(ctx, u, link); err != nil || sent || n.sent[u] != "" || inv[u] {
			t.Fatalf("%s recebeu (ou ficou marcado): %v %v", u, sent, err)
		}
	}
}

func TestInviteFechadaOuDesligada(t *testing.T) {
	s, _, _, _ := newTestService(endAt)
	s.WithInvites(fakeInvites{})
	if _, err := s.Invite(ctx, "u1", link); !errors.Is(err, ErrClosed) {
		t.Fatalf("fechada: %v", err)
	}
	off := NewService(newFakeStore(), &fakePublisher{}, nil, nil)
	if _, err := off.Invite(ctx, "u1", link); !errors.Is(err, ErrDisabled) {
		t.Fatalf("desligada: %v", err)
	}
}

func TestInviteSemBotOuSemTabelaNaoFazNada(t *testing.T) {
	end := endAt
	s := NewService(newFakeStore(), &fakePublisher{}, &end, nil).WithInvites(fakeInvites{})
	s.now = func() time.Time { return before }
	if sent, err := s.Invite(ctx, "u1", link); err != nil || sent {
		t.Fatalf("sem notifier: %v %v", sent, err)
	}
	s2, _, _, n := newTestService(before)
	if sent, err := s2.Invite(ctx, "u1", link); err != nil || sent || len(n.sent) != 0 {
		t.Fatalf("sem tabela: %v %v", sent, err)
	}
}

func TestInviteFalhaDaDMVoltaErro(t *testing.T) {
	s, _, _, _ := newInviteService(t)
	if _, err := s.Invite(ctx, "falha", link); err == nil {
		t.Fatal("erro da DM sumiu")
	}
}

func TestInviteMessage(t *testing.T) {
	got := inviteMessage(endAt, link)
	want := "Oi! Vamos lançar o Salinha oficialmente e, como já existe um app com esse nome, estamos chamando todo mundo para ajudar a escolher o novo nome. Sugira um nome ou vote nos da galera até 15 de dezembro.\n\n" + link
	if got != want {
		t.Fatalf("\n%q\n%q", got, want)
	}
}

func TestDeadlineDayNoHorarioDeBrasilia(t *testing.T) {
	// 16/12 às 02:59 UTC ainda é 15/12 em Brasília.
	if got := deadlineDay(endAt.Add(3 * time.Hour)); got != "15 de dezembro" {
		t.Fatalf("%q", got)
	}
	if got := deadlineDay(time.Date(2027, 1, 2, 12, 0, 0, 0, time.UTC)); got != "2 de janeiro" {
		t.Fatalf("%q", got)
	}
}
