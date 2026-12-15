package opendota

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

const testKey = "chave-secreta-de-teste"

// fakeOpenDota responde cada "MÉTODO caminho" com o handler dado e guarda
// o que recebeu.
type fakeOpenDota struct {
	mu      sync.Mutex
	srv     *httptest.Server
	routes  map[string]http.HandlerFunc
	queries []string
	calls   []string
}

func newFake(t *testing.T) *fakeOpenDota {
	f := &fakeOpenDota{routes: map[string]http.HandlerFunc{}}
	f.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		key := r.Method + " " + r.URL.EscapedPath()
		f.mu.Lock()
		f.calls = append(f.calls, key)
		f.queries = append(f.queries, r.URL.RawQuery)
		h, ok := f.routes[key]
		f.mu.Unlock()
		if !ok {
			w.WriteHeader(http.StatusNotFound)
			w.Write([]byte(`{"error":"Not Found"}`))
			return
		}
		h(w, r)
	}))
	t.Cleanup(f.srv.Close)
	return f
}

func (f *fakeOpenDota) client(key string) *Client {
	return NewWithBase(f.srv.URL+"/api", key, f.srv.Client())
}

func reply(status int, body string) http.HandlerFunc {
	return func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(status)
		w.Write([]byte(body))
	}
}

// Formato conferido na API de verdade (account_id 86745912, 15/12/2026).
const recentJSON = `[
 {"match_id":9139362131,"player_slot":0,"radiant_win":true,"hero_id":35,"start_time":1797125943,"duration":2737,"game_mode":19,"lobby_type":12,"leaver_status":0,"party_size":1},
 {"match_id":9070284784,"player_slot":132,"radiant_win":false,"start_time":1793463494,"duration":2519,"game_mode":22,"lobby_type":7,"leaver_status":0},
 {"match_id":9025128045,"player_slot":0,"radiant_win":null,"start_time":1790000000,"duration":10,"game_mode":22,"lobby_type":0,"leaver_status":1}
]`

func TestRecentMatches(t *testing.T) {
	f := newFake(t)
	f.routes["GET /api/players/86745912/recentMatches"] = reply(200, recentJSON)
	got, err := f.client("").RecentMatches(context.Background(), 86745912)
	if err != nil || len(got) != 3 {
		t.Fatalf("partidas = %+v, %v", got, err)
	}
	first := got[0]
	if first.ID != 9139362131 || first.PlayerSlot != 0 || first.RadiantWin == nil || !*first.RadiantWin ||
		!first.StartedAt.Equal(time.Unix(1797125943, 0)) || first.DurationSeconds != 2737 || first.LobbyType != 12 || first.GameMode != 19 {
		t.Fatalf("1ª = %+v", first)
	}
	if got[1].PlayerSlot != 132 || got[1].RadiantWin == nil || *got[1].RadiantWin || got[1].LobbyType != 7 {
		t.Fatalf("2ª = %+v", got[1])
	}
	if got[2].RadiantWin != nil || got[2].LeaverStatus != 1 {
		t.Fatalf("3ª sem resultado = %+v", got[2])
	}
	if f.queries[0] != "" {
		t.Fatalf("sem chave mandou %q", f.queries[0])
	}
}

func TestPlayer(t *testing.T) {
	f := newFake(t)
	f.routes["GET /api/players/86745912"] = reply(200, `{"profile":{"account_id":86745912,"personaname":"Tenacious Cosmopolitan","steamid":"76561198047011640"},"rank_tier":null}`)
	f.routes["GET /api/players/5"] = reply(200, `{"rank_tier":null}`)
	f.routes["GET /api/players/6"] = reply(200, `{"profile":{"account_id":6,"personaname":null,"fh_unavailable":true}}`)
	c := f.client("")
	p, err := c.Player(context.Background(), 86745912)
	if err != nil || p != (Player{AccountID: 86745912, Name: "Tenacious Cosmopolitan"}) {
		t.Fatalf("jogador = %+v, %v", p, err)
	}
	// Sem perfil, sem nome ou 404: não encontrado.
	for _, id := range []int64{5, 6, 7} {
		if _, err := c.Player(context.Background(), id); !errors.Is(err, ErrNotFound) {
			t.Fatalf("%d: %v", id, err)
		}
	}
}

func TestRefreshEChaveOpcional(t *testing.T) {
	f := newFake(t)
	f.routes["POST /api/players/86745912/refresh"] = reply(200, `{"length":1}`)
	if err := f.client(testKey).Refresh(context.Background(), 86745912); err != nil {
		t.Fatal(err)
	}
	if f.calls[0] != "POST /api/players/86745912/refresh" || f.queries[0] != "api_key="+testKey {
		t.Fatalf("pedido = %v %v", f.calls, f.queries)
	}
}

func TestErrosSemAChave(t *testing.T) {
	f := newFake(t)
	f.routes["GET /api/players/1/recentMatches"] = reply(500, `oops`)
	f.routes["GET /api/players/2/recentMatches"] = reply(401, `{"error":"bad key"}`)
	f.routes["GET /api/players/3/recentMatches"] = reply(200, `{nada`)
	f.routes["GET /api/players/4/recentMatches"] = reply(418, ``)
	c := f.client(testKey)
	cases := map[int64]error{1: ErrUnavailable, 2: ErrUnauthorized, 3: nil, 4: nil}
	for id, want := range cases {
		_, err := c.RecentMatches(context.Background(), id)
		if err == nil || (want != nil && !errors.Is(err, want)) || strings.Contains(err.Error(), testKey) {
			t.Fatalf("%d: %v", id, err)
		}
	}
	// Rede fora: o erro não traz a URL (que tem a chave).
	dead := NewWithBase("http://127.0.0.1:1/api", testKey, &http.Client{Timeout: time.Second})
	_, err := dead.RecentMatches(context.Background(), 1)
	if !errors.Is(err, ErrUnavailable) || strings.Contains(err.Error(), testKey) {
		t.Fatalf("rede: %v", err)
	}
}

// 429 devolve a espera do Retry-After (ou 60 s sem ele) e o cliente não
// pede nada até ela passar.
func TestLimiteDeTaxa(t *testing.T) {
	f := newFake(t)
	f.routes["GET /api/players/1/recentMatches"] = func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Retry-After", "7")
		w.WriteHeader(http.StatusTooManyRequests)
	}
	f.routes["GET /api/players/2/recentMatches"] = reply(429, ``)
	now := time.Date(2026, 12, 15, 12, 0, 0, 0, time.UTC)
	c := f.client("")
	c.lim.WithClock(func() time.Time { return now }, nil)
	_, err := c.RecentMatches(context.Background(), 1)
	if !errors.Is(err, ErrRateLimited) || RetryAfter(err) != 7*time.Second {
		t.Fatalf("429: %v", err)
	}
	before := len(f.calls)
	if _, err := c.RecentMatches(context.Background(), 1); RetryAfter(err) != 7*time.Second || len(f.calls) != before {
		t.Fatalf("durante a espera: %v", err)
	}
	now = now.Add(7 * time.Second)
	if _, err := c.RecentMatches(context.Background(), 2); RetryAfter(err) != time.Minute {
		t.Fatalf("429 sem Retry-After: %v", err)
	}
	if RetryAfter(errors.New("x")) != 0 || !strings.Contains(err.Error(), "espere") {
		t.Fatalf("mensagem: %v", err)
	}
}

// A cota do dia acabou (x-rate-limit-remaining-day: 0): segura os pedidos
// por uma hora, sem esperar o 429.
func TestCotaDoDiaAcabou(t *testing.T) {
	f := newFake(t)
	f.routes["GET /api/players/1/recentMatches"] = func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("x-rate-limit-remaining-day", "0")
		w.Write([]byte(`[]`))
	}
	now := time.Date(2026, 12, 15, 12, 0, 0, 0, time.UTC)
	c := f.client("")
	c.lim.WithClock(func() time.Time { return now }, nil)
	if _, err := c.RecentMatches(context.Background(), 1); err != nil {
		t.Fatal(err)
	}
	if _, err := c.RecentMatches(context.Background(), 1); RetryAfter(err) != time.Hour {
		t.Fatalf("depois da cota: %v", err)
	}
}

// Os limites do plano grátis: 60 por minuto.
func TestNewUsaOPlanoGratis(t *testing.T) {
	c := New("")
	now := time.Date(2026, 12, 15, 12, 0, 0, 0, time.UTC)
	c.lim.WithClock(func() time.Time { return now }, nil)
	for i := 0; i < 60; i++ {
		if d, _ := c.lim.Wait(context.Background()); d != 0 {
			t.Fatalf("%dº: %s", i, d)
		}
	}
	if d, _ := c.lim.Wait(context.Background()); d != time.Minute {
		t.Fatalf("61º: %s", d)
	}
	if c.base != DefaultBase {
		t.Fatalf("base = %q", c.base)
	}
}
