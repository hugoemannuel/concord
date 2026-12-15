package riotapi

import (
	"context"
	"errors"
	"testing"
	"time"
)

// Contrato do spectator-tft-v5 e do tft-match-v1 conforme o reference da
// Riot; sem chave com acesso ao TFT, conferido só contra este servidor falso.

func TestTFTActiveGame(t *testing.T) {
	f := newFakeRiot(t)
	f.routes["/lol/spectator/tft/v5/active-games/by-puuid/p-1"] = body(200, `{"gameId":555,"platformId":"BR1","gameMode":"TFT","gameType":"MATCHED","gameQueueConfigId":1100,"gameStartTime":1764775200000,"gameLength":40}`)
	f.routes["/lol/spectator/tft/v5/active-games/by-puuid/p-2"] = body(200, `{"gameId":556,"platformId":"BR1","gameQueueConfigId":1090,"gameStartTime":0,"gameLength":0}`)
	c := f.client()
	g, ok, err := c.TFTActiveGame(context.Background(), "br1", "p-1")
	if err != nil || !ok || g.ID != 555 || g.PlatformID != "BR1" || g.QueueID != 1100 || g.GameType != "MATCHED" ||
		g.LengthSeconds != 40 || !g.StartedAt.Equal(time.UnixMilli(1764775200000)) {
		t.Fatalf("partida = %+v, %v, %v", g, ok, err)
	}
	if f.hosts[0] != "br1" || f.tokens[0] != testKey {
		t.Fatalf("rota = %q, chave = %q", f.hosts[0], f.tokens[0])
	}
	if g, ok, err := c.TFTActiveGame(context.Background(), "br1", "p-2"); err != nil || !ok || !g.StartedAt.IsZero() {
		t.Fatalf("carregando = %+v, %v, %v", g, ok, err)
	}
	if _, ok, err := c.TFTActiveGame(context.Background(), "br1", "p-3"); err != nil || ok {
		t.Fatalf("sem partida = %v, %v", ok, err)
	}
	// O PUUID não escapa do caminho.
	c.TFTActiveGame(context.Background(), "br1", "a/../b")
	if got := f.paths[len(f.paths)-1]; got != "/lol/spectator/tft/v5/active-games/by-puuid/a%2F..%2Fb" {
		t.Fatalf("caminho = %q", got)
	}
}

func TestTFTMatch(t *testing.T) {
	f := newFakeRiot(t)
	f.routes["/tft/match/v1/matches/BR1_555"] = body(200, `{"metadata":{"match_id":"BR1_555"},"info":{"game_length":2011.4,"queue_id":1100,"queueId":1100,"tft_game_type":"standard","participants":[
		{"puuid":"p-1","placement":3,"win":true,"partner_group_id":0},{"puuid":"p-2","placement":8,"win":false}]}}`)
	m, ok, err := f.client().TFTMatch(context.Background(), "americas", "BR1_555")
	if err != nil || !ok || m.QueueID != 1100 || len(m.Participants) != 2 ||
		m.Participants[0] != (TFTParticipant{PUUID: "p-1", Placement: 3}) || m.Participants[1] != (TFTParticipant{PUUID: "p-2", Placement: 8}) {
		t.Fatalf("partida = %+v, %v, %v", m, ok, err)
	}
	if f.hosts[0] != "americas" {
		t.Fatalf("rota = %q", f.hosts[0])
	}
	if _, ok, err := f.client().TFTMatch(context.Background(), "americas", "BR1_999"); err != nil || ok {
		t.Fatalf("não publicada = %v, %v", ok, err)
	}
}

// Só queueId (sem queue_id) também serve: a Riot manda os dois.
func TestTFTMatchFilaPeloQueueId(t *testing.T) {
	f := newFakeRiot(t)
	f.routes["/tft/match/v1/matches/BR1_1"] = body(200, `{"info":{"queueId":1160,"participants":[]}}`)
	if m, ok, err := f.client().TFTMatch(context.Background(), "americas", "BR1_1"); err != nil || !ok || m.QueueID != 1160 {
		t.Fatalf("partida = %+v, %v, %v", m, ok, err)
	}
}

func TestTFTErrosComoNoLoL(t *testing.T) {
	f := newFakeRiot(t)
	f.routes["/tft/match/v1/matches/A"] = body(403, `{}`)
	f.routes["/lol/spectator/tft/v5/active-games/by-puuid/p-1"] = body(503, `{}`)
	c := f.client()
	if _, _, err := c.TFTMatch(context.Background(), "americas", "A"); !errors.Is(err, ErrUnauthorized) {
		t.Fatalf("403: %v", err)
	}
	if _, _, err := c.TFTActiveGame(context.Background(), "br1", "p-1"); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("503: %v", err)
	}
}
