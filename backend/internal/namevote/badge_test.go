package namevote

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"
)

type fakeGranter struct {
	granted []string
	fail    bool
}

func (g *fakeGranter) GrantBatismo(_ context.Context, userID string) error {
	g.granted = append(g.granted, userID)
	if g.fail {
		return errors.New("banco caiu")
	}
	return nil
}

func TestWinnerSoComUmUnicoMaisVotado(t *testing.T) {
	cases := []struct {
		name string
		t    Tally
		want string
	}{
		{"vencedor", Tally{Options: []Option{opt("1", "Toca", 3), opt("2", "Roda", 5)}, Total: 8}, "2"},
		{"empate", Tally{Options: []Option{opt("1", "Toca", 5), opt("2", "Roda", 5)}, Total: 10}, ""},
		{"sem votos", Tally{Options: []Option{opt("1", "Toca", 0)}}, ""},
		{"sem nomes", Tally{}, ""},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			w, ok := winner(c.t)
			if ok != (c.want != "") || w.ID != c.want {
				t.Fatalf("winner = %+v, %v; want %q", w, ok, c.want)
			}
		})
	}
}

// closeWith fecha a votação com os nomes e votos dados (autor de cada nome:
// "autor-<nome>") e devolve o que o granter recebeu e a DM de um tech.
func closeWith(t *testing.T, g *fakeGranter, votes map[string]string, names ...string) string {
	t.Helper()
	s, st, _, n := newTestService(before)
	if g != nil {
		s.WithBadge(g)
	}
	ids := map[string]string{}
	for _, name := range names {
		res, err := s.Suggest(ctx, "autor-"+name, name)
		if err != nil {
			t.Fatal(err)
		}
		ids[name] = res.OptionID
	}
	for i := range st.options {
		st.options[i].AuthorUsername = strings.ToLower(st.options[i].Name) + "_autor"
	}
	for user, name := range votes {
		st.votes[user] = ids[name]
	}
	s.now = func() time.Time { return endAt.Add(time.Minute) }
	if err := s.CloseDue(ctx); err != nil {
		t.Fatal(err)
	}
	if err := s.CloseDue(ctx); err != nil {
		t.Fatal(err)
	}
	return n.sent["tech"]
}

func TestCloseDueDaOBadgeAoAutorDoUnicoMaisVotado(t *testing.T) {
	g := &fakeGranter{}
	dm := closeWith(t, g, map[string]string{"a": "Resenha", "b": "Resenha", "c": "Toca"}, "Resenha", "Toca")
	// Uma vez só, mesmo com CloseDue rodando de novo.
	if len(g.granted) != 1 || g.granted[0] != "autor-Resenha" {
		t.Fatalf("concedido = %v, want só autor-Resenha", g.granted)
	}
	if !strings.HasSuffix(dm, "\n"+badgeGrantedLine("resenha_autor")) {
		t.Fatalf("DM sem a frase do badge:\n%s", dm)
	}
}

func TestCloseDueEmpateNinguemGanha(t *testing.T) {
	g := &fakeGranter{}
	dm := closeWith(t, g, map[string]string{"a": "Resenha", "b": "Toca"}, "Resenha", "Toca")
	if len(g.granted) != 0 {
		t.Fatalf("concedido no empate: %v", g.granted)
	}
	if !strings.HasSuffix(dm, "\n"+badgeNoWinnerLine) {
		t.Fatalf("DM sem a frase do empate:\n%s", dm)
	}
}

func TestCloseDueSemVotosNinguemGanha(t *testing.T) {
	g := &fakeGranter{}
	dm := closeWith(t, g, nil, "Resenha")
	if len(g.granted) != 0 || dm != resultMessage(Tally{})+"\n"+badgeNoWinnerLine {
		t.Fatalf("concedido = %v, DM:\n%s", g.granted, dm)
	}
}

// Falha ao conceder não impede a DM: ela diz para conceder à mão.
func TestCloseDueFalhaAoConcederSegueComADM(t *testing.T) {
	g := &fakeGranter{fail: true}
	dm := closeWith(t, g, map[string]string{"a": "Resenha"}, "Resenha")
	if !strings.HasPrefix(dm, "**A votação do nome terminou.**") || !strings.HasSuffix(dm, "\n"+badgeFailedLine("resenha_autor")) {
		t.Fatalf("DM:\n%s", dm)
	}
}

// Sem o badge ligado, a DM fica como era.
func TestCloseDueSemBadgeNaoMudaADM(t *testing.T) {
	dm := closeWith(t, nil, map[string]string{"a": "Resenha"}, "Resenha")
	if strings.Contains(dm, "badge") {
		t.Fatalf("DM falou do badge sem ele estar ligado:\n%s", dm)
	}
}
