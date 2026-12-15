package dota

import (
	"context"
	"errors"
	"reflect"
	"testing"
	"time"

	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/opendota"
)

var t0 = time.Date(2026, 12, 15, 20, 0, 0, 0, time.UTC)

func yes() *bool { b := true; return &b }
func no() *bool  { b := false; return &b }

func TestAccountELinked(t *testing.T) {
	s, st, _ := newTestService()
	st.accounts["u1"] = Account{UserID: "u1", AccountID: 86745912, Name: "Tenacious"}
	ctx := context.Background()
	acc, ok, err := s.Account(ctx, "u1")
	if err != nil || !ok || acc != (palpite.GameAccount{Label: "Tenacious", PUUID: "86745912"}) {
		t.Fatalf("conta = %+v, %v, %v", acc, ok, err)
	}
	if _, ok, err := s.Account(ctx, "u2"); ok || err != nil {
		t.Fatalf("sem conta = %v, %v", ok, err)
	}
	if got, err := s.Linked(ctx, []string{"u1", "u2"}); err != nil || !reflect.DeepEqual(got, []string{"u1"}) {
		t.Fatalf("linked = %v, %v", got, err)
	}
}

// A primeira partida que começou em from ou depois (a lista vem da mais
// nova para a mais velha); vitória pelo lado (slot < 128 é Radiant).
func TestFinishedPrimeiraPartidaDepoisDeFrom(t *testing.T) {
	s, _, api := newTestService()
	api.matches[1] = []opendota.Match{
		{ID: 30, PlayerSlot: 130, RadiantWin: yes(), StartedAt: t0.Add(2 * time.Hour), LobbyType: 7},
		{ID: 20, PlayerSlot: 130, RadiantWin: no(), StartedAt: t0.Add(time.Hour), DurationSeconds: 1800, LobbyType: 7},
		{ID: 10, PlayerSlot: 0, RadiantWin: yes(), StartedAt: t0.Add(-time.Second), LobbyType: 0},
	}
	m, ok, err := s.Finished(context.Background(), palpite.GameAccount{PUUID: "1"}, t0)
	if err != nil || !ok || m.Ref != "20" || !m.StartedAt.Equal(t0.Add(time.Hour)) || m.Outcome != palpite.OutcomeWin || !m.EndedAt.Equal(t0.Add(90*time.Minute)) {
		t.Fatalf("partida = %+v, %v, %v", m, ok, err)
	}
	if _, ok, err := s.Finished(context.Background(), palpite.GameAccount{PUUID: "1"}, t0.Add(3*time.Hour)); ok || err != nil {
		t.Fatalf("nenhuma depois = %v, %v", ok, err)
	}
}

func TestOutcomeDaPartida(t *testing.T) {
	cases := []struct {
		name string
		m    opendota.Match
		want palpite.Outcome
	}{
		{"radiant vence", opendota.Match{PlayerSlot: 4, RadiantWin: yes(), LobbyType: 7}, palpite.OutcomeWin},
		{"radiant perde", opendota.Match{PlayerSlot: 4, RadiantWin: no(), LobbyType: 0}, palpite.OutcomeLoss},
		{"dire vence", opendota.Match{PlayerSlot: 128, RadiantWin: no(), LobbyType: 7}, palpite.OutcomeWin},
		{"dire perde", opendota.Match{PlayerSlot: 132, RadiantWin: yes(), LobbyType: 7}, palpite.OutcomeLoss},
		{"sem resultado", opendota.Match{PlayerSlot: 0, LobbyType: 7}, palpite.OutcomeVoid},
		{"prática", opendota.Match{PlayerSlot: 0, RadiantWin: yes(), LobbyType: 1}, palpite.OutcomeVoid},
		{"bots", opendota.Match{PlayerSlot: 0, RadiantWin: yes(), LobbyType: 4}, palpite.OutcomeVoid},
		{"evento", opendota.Match{PlayerSlot: 0, RadiantWin: yes(), LobbyType: 12}, palpite.OutcomeVoid},
		{"torneio", opendota.Match{PlayerSlot: 0, RadiantWin: yes(), LobbyType: 2}, palpite.OutcomeVoid},
	}
	for _, c := range cases {
		if got := outcomeOf(c.m); got != c.want {
			t.Errorf("%s = %v, quer %v", c.name, got, c.want)
		}
	}
}

func TestFinishedErros(t *testing.T) {
	s, _, api := newTestService()
	ctx := context.Background()
	if _, ok, err := s.Finished(ctx, palpite.GameAccount{PUUID: "x"}, t0); ok || err != nil {
		t.Fatalf("conta inválida = %v, %v", ok, err)
	}
	api.err = &opendota.RateLimitError{RetryAfter: 7 * time.Second}
	_, _, err := s.Finished(ctx, palpite.GameAccount{PUUID: "1"}, t0)
	var rl *palpite.RateLimitedError
	if !errors.As(err, &rl) || rl.RetryAfter != 7*time.Second {
		t.Fatalf("429 = %v", err)
	}
	api.err = opendota.ErrUnavailable
	if _, _, err := s.Finished(ctx, palpite.GameAccount{PUUID: "1"}, t0); !errors.Is(err, opendota.ErrUnavailable) {
		t.Fatalf("fora do ar = %v", err)
	}
	if _, _, err := NewService(newFakeStore(), nil).Finished(ctx, palpite.GameAccount{PUUID: "1"}, t0); !errors.Is(err, ErrDisabled) {
		t.Fatalf("desligado = %v", err)
	}
}

// Ao abrir o palpite, pede à OpenDota para atualizar o histórico; falha só
// vai para o log.
func TestWatchPedeAtualizacao(t *testing.T) {
	s, _, api := newTestService()
	s.Watch(context.Background(), palpite.GameAccount{PUUID: "86745912"})
	api.err = errors.New("fora")
	s.Watch(context.Background(), palpite.GameAccount{PUUID: "1"})
	s.Watch(context.Background(), palpite.GameAccount{PUUID: "x"})
	NewService(newFakeStore(), nil).Watch(context.Background(), palpite.GameAccount{PUUID: "1"})
	if !reflect.DeepEqual(api.refreshed, []int64{86745912, 1}) {
		t.Fatalf("atualizou = %v", api.refreshed)
	}
}

var (
	_ palpite.HistoryResolver = (*Service)(nil)
	_ palpite.HistoryWatcher  = (*Service)(nil)
)
