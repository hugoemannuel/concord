package cs2

import (
	"context"
	"errors"
	"reflect"
	"testing"
	"time"

	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/faceit"
)

var t0 = time.Date(2026, 12, 15, 20, 0, 0, 0, time.UTC)

func teams() map[string][]string {
	return map[string][]string{"faction1": {"p-1", "p-2"}, "faction2": {"p-9"}}
}

func TestAccountELinked(t *testing.T) {
	s, st, _ := newTestService()
	st.accounts["u1"] = Account{UserID: "u1", Nickname: "s1mple", PlayerID: "p-1"}
	ctx := context.Background()
	acc, ok, err := s.Account(ctx, "u1")
	if err != nil || !ok || acc != (palpite.GameAccount{Label: "s1mple", PUUID: "p-1"}) {
		t.Fatalf("conta = %+v, %v, %v", acc, ok, err)
	}
	if got, err := s.Linked(ctx, []string{"u1", "u2"}); err != nil || !reflect.DeepEqual(got, []string{"u1"}) {
		t.Fatalf("linked = %v, %v", got, err)
	}
}

// A primeira partida terminada que começou em from ou depois; a que não
// terminou fica de fora.
func TestFinishedPrimeiraPartidaTerminada(t *testing.T) {
	s, _, api := newTestService()
	api.history["p-1"] = []faceit.Match{
		{ID: "c", StartedAt: t0.Add(3 * time.Hour), Winner: "faction1", Teams: teams()},
		{ID: "b", StartedAt: t0.Add(time.Hour), FinishedAt: t0.Add(2 * time.Hour), Winner: "faction2", Teams: teams()},
		{ID: "z", StartedAt: t0.Add(2 * time.Hour), FinishedAt: t0.Add(3 * time.Hour), Winner: "faction1", Teams: teams()},
		{ID: "a", StartedAt: t0.Add(-time.Second), FinishedAt: t0.Add(time.Hour), Winner: "faction1", Teams: teams()},
	}
	m, ok, err := s.Finished(context.Background(), palpite.GameAccount{PUUID: "p-1"}, t0)
	if err != nil || !ok || m.Ref != "b" || !m.StartedAt.Equal(t0.Add(time.Hour)) || m.Outcome != palpite.OutcomeLoss || !m.EndedAt.Equal(t0.Add(2*time.Hour)) {
		t.Fatalf("partida = %+v, %v, %v", m, ok, err)
	}
	if !api.froms[0].Equal(t0) {
		t.Fatalf("from = %v", api.froms)
	}
	if _, ok, err := s.Finished(context.Background(), palpite.GameAccount{PUUID: "p-1"}, t0.Add(4*time.Hour)); ok || err != nil {
		t.Fatalf("nenhuma = %v, %v", ok, err)
	}
}

// Vitória: o vencedor é o time da conta; derrota: o outro time; vencedor
// que não é time nenhum (cancelada, empate) ou conta fora da partida anula.
func TestOutcome(t *testing.T) {
	cases := []struct {
		name   string
		winner string
		player string
		want   palpite.Outcome
	}{
		{"vence", "faction1", "p-2", palpite.OutcomeWin},
		{"perde", "faction2", "p-1", palpite.OutcomeLoss},
		{"sem vencedor", "", "p-1", palpite.OutcomeVoid},
		{"vencedor desconhecido", "faction3", "p-1", palpite.OutcomeVoid},
		{"fora da partida", "faction1", "p-7", palpite.OutcomeVoid},
	}
	for _, c := range cases {
		if got := outcomeOf(faceit.Match{Winner: c.winner, Teams: teams()}, c.player); got != c.want {
			t.Errorf("%s = %v, quer %v", c.name, got, c.want)
		}
	}
}

func TestFinishedErros(t *testing.T) {
	s, _, api := newTestService()
	ctx := context.Background()
	if _, ok, err := s.Finished(ctx, palpite.GameAccount{}, t0); ok || err != nil {
		t.Fatalf("sem conta = %v, %v", ok, err)
	}
	api.err = &faceit.RateLimitError{RetryAfter: 7 * time.Second}
	_, _, err := s.Finished(ctx, palpite.GameAccount{PUUID: "p-1"}, t0)
	var rl *palpite.RateLimitedError
	if !errors.As(err, &rl) || rl.RetryAfter != 7*time.Second {
		t.Fatalf("429 = %v", err)
	}
	api.err = faceit.ErrUnavailable
	if _, _, err := s.Finished(ctx, palpite.GameAccount{PUUID: "p-1"}, t0); !errors.Is(err, faceit.ErrUnavailable) {
		t.Fatalf("fora do ar = %v", err)
	}
	if _, _, err := NewService(newFakeStore(), nil).Finished(ctx, palpite.GameAccount{PUUID: "p-1"}, t0); !errors.Is(err, ErrDisabled) {
		t.Fatalf("desligado = %v", err)
	}
}

var _ palpite.HistoryResolver = (*Service)(nil)
