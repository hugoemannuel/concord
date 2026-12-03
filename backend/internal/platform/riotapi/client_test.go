package riotapi

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

const testKey = "RGAPI-segredo-de-teste"

// fakeRiot responde cada caminho com status e corpo dados e guarda o que
// recebeu.
type fakeRiot struct {
	srv      *httptest.Server
	routes   map[string]func(w http.ResponseWriter)
	hosts    []string
	paths    []string
	tokens   []string
	requests atomic.Int32
}

func newFakeRiot(t *testing.T) *fakeRiot {
	f := &fakeRiot{routes: map[string]func(w http.ResponseWriter){}}
	f.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		f.requests.Add(1)
		// A base de cada rota é <servidor>/<rota>: o 1º pedaço é a rota.
		route, path, _ := strings.Cut(strings.TrimPrefix(r.URL.EscapedPath(), "/"), "/")
		f.hosts = append(f.hosts, route)
		f.paths = append(f.paths, "/"+path)
		f.tokens = append(f.tokens, r.Header.Get("X-Riot-Token"))
		if h, ok := f.routes["/"+path]; ok {
			h(w)
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	t.Cleanup(f.srv.Close)
	return f
}

func (f *fakeRiot) client() *Client {
	return NewWithBase(testKey, func(route string) string { return f.srv.URL + "/" + route }, f.srv.Client())
}

func body(status int, json string) func(w http.ResponseWriter) {
	return func(w http.ResponseWriter) {
		w.WriteHeader(status)
		w.Write([]byte(json))
	}
}

func TestAccountByRiotID(t *testing.T) {
	f := newFakeRiot(t)
	f.routes["/riot/account/v1/accounts/by-riot-id/Mugis%20Ok/BR1"] = body(200, `{"puuid":"p-1","gameName":"Mugis Ok","tagLine":"BR1"}`)
	acc, err := f.client().AccountByRiotID(context.Background(), "americas", "Mugis Ok", "BR1")
	if err != nil || acc != (Account{PUUID: "p-1", GameName: "Mugis Ok", TagLine: "BR1"}) {
		t.Fatalf("conta = %+v, %v", acc, err)
	}
	if f.hosts[0] != "americas" || f.tokens[0] != testKey {
		t.Fatalf("rota = %q, chave = %q", f.hosts[0], f.tokens[0])
	}
	// Barra e # no nome não escapam do caminho.
	if _, err := f.client().AccountByRiotID(context.Background(), "americas", "a/../b", "x#y"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("404: %v", err)
	}
	if got := f.paths[1]; got != "/riot/account/v1/accounts/by-riot-id/a%2F..%2Fb/x%23y" {
		t.Fatalf("caminho = %q", got)
	}
}

func TestActiveGame(t *testing.T) {
	f := newFakeRiot(t)
	f.routes["/lol/spectator/v5/active-games/by-summoner/p-1"] = body(200, `{"gameId":123,"platformId":"BR1","gameType":"MATCHED_GAME","gameQueueConfigId":420,"gameStartTime":1764775200000,"gameLength":95}`)
	f.routes["/lol/spectator/v5/active-games/by-summoner/p-2"] = body(200, `{"gameId":124,"platformId":"BR1","gameStartTime":0,"gameLength":0}`)
	c := f.client()
	g, ok, err := c.ActiveGame(context.Background(), "br1", "p-1")
	if err != nil || !ok || g.ID != 123 || g.PlatformID != "BR1" || g.LengthSeconds != 95 || !g.StartedAt.Equal(time.UnixMilli(1764775200000)) ||
		g.QueueID != 420 || g.GameType != "MATCHED_GAME" {
		t.Fatalf("partida = %+v, %v, %v", g, ok, err)
	}
	if f.hosts[0] != "br1" {
		t.Fatalf("rota = %q", f.hosts[0])
	}
	if g, ok, err := c.ActiveGame(context.Background(), "br1", "p-2"); err != nil || !ok || !g.StartedAt.IsZero() {
		t.Fatalf("carregando = %+v, %v, %v", g, ok, err)
	}
	if _, ok, err := c.ActiveGame(context.Background(), "br1", "p-3"); err != nil || ok {
		t.Fatalf("sem partida = %v, %v", ok, err)
	}
}

func TestMatch(t *testing.T) {
	f := newFakeRiot(t)
	f.routes["/lol/match/v5/matches/BR1_123"] = body(200, `{"metadata":{},"info":{"gameDuration":1840,"participants":[
		{"puuid":"p-1","win":true,"gameEndedInEarlySurrender":false},{"puuid":"p-2","win":false,"gameEndedInEarlySurrender":true}]}}`)
	m, ok, err := f.client().Match(context.Background(), "americas", "BR1_123")
	if err != nil || !ok || m.DurationSeconds != 1840 || len(m.Participants) != 2 ||
		m.Participants[0] != (Participant{PUUID: "p-1", Win: true}) || !m.Participants[1].EarlySurrender {
		t.Fatalf("partida = %+v, %v, %v", m, ok, err)
	}
	if _, ok, err := f.client().Match(context.Background(), "americas", "BR1_999"); err != nil || ok {
		t.Fatalf("não publicada = %v, %v", ok, err)
	}
}

func TestErrosNuncaTrazemAChave(t *testing.T) {
	f := newFakeRiot(t)
	f.routes["/lol/match/v5/matches/A"] = body(401, `{}`)
	f.routes["/lol/match/v5/matches/B"] = body(403, `{}`)
	f.routes["/lol/match/v5/matches/C"] = body(503, `{}`)
	f.routes["/lol/match/v5/matches/D"] = body(200, `{nada`)
	c := f.client()
	for id, want := range map[string]error{"A": ErrUnauthorized, "B": ErrUnauthorized} {
		if _, _, err := c.Match(context.Background(), "americas", id); !errors.Is(err, want) {
			t.Fatalf("%s: %v", id, err)
		}
	}
	for _, id := range []string{"C", "D"} {
		_, _, err := c.Match(context.Background(), "americas", id)
		if err == nil || strings.Contains(err.Error(), testKey) {
			t.Fatalf("%s: %v", id, err)
		}
	}
	// Rede fora do ar: o erro não traz a URL (nem a chave).
	dead := NewWithBase(testKey, func(string) string { return "http://127.0.0.1:1" }, &http.Client{Timeout: time.Second})
	_, err := dead.AccountByRiotID(context.Background(), "americas", "Fulano", "BR1")
	if err == nil || strings.Contains(err.Error(), testKey) || strings.Contains(err.Error(), "Fulano") {
		t.Fatalf("rede: %v", err)
	}
}

// Riot com 5xx ou fora da rede (inclusive o tempo esgotado) é ErrUnavailable;
// chave recusada, 404 e resposta inválida não são.
func TestRiotForaDoArEErrUnavailable(t *testing.T) {
	f := newFakeRiot(t)
	f.routes["/lol/match/v5/matches/A"] = body(500, `{}`)
	f.routes["/lol/match/v5/matches/B"] = body(503, `{}`)
	f.routes["/lol/match/v5/matches/C"] = body(401, `{}`)
	f.routes["/lol/match/v5/matches/D"] = body(200, `{nada`)
	c := f.client()
	for id, want := range map[string]bool{"A": true, "B": true, "C": false, "D": false, "E": false} {
		if _, _, err := c.Match(context.Background(), "americas", id); errors.Is(err, ErrUnavailable) != want {
			t.Errorf("%s: %v", id, err)
		}
	}
	dead := NewWithBase(testKey, func(string) string { return "http://127.0.0.1:1" }, &http.Client{Timeout: time.Second})
	if _, err := dead.AccountByRiotID(context.Background(), "americas", "Fulano", "BR1"); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("rede: %v", err)
	}
	slow := newFakeRiot(t)
	slow.routes["/lol/match/v5/matches/X"] = func(w http.ResponseWriter) { time.Sleep(200 * time.Millisecond) }
	sc := NewWithBase(testKey, func(route string) string { return slow.srv.URL + "/" + route }, &http.Client{Timeout: 50 * time.Millisecond})
	if _, _, err := sc.Match(context.Background(), "americas", "X"); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("tempo esgotado: %v", err)
	}
}

// Review Focus 4: 429 devolve a espera do Retry-After e o cliente não pede
// nada à Riot até ela passar.
func TestRateLimitedRespeitaRetryAfter(t *testing.T) {
	f := newFakeRiot(t)
	f.routes["/lol/match/v5/matches/X"] = func(w http.ResponseWriter) {
		w.Header().Set("Retry-After", "7")
		w.WriteHeader(http.StatusTooManyRequests)
	}
	c := f.client()
	now := time.Date(2026, 12, 3, 12, 0, 0, 0, time.UTC)
	c.lim.now = func() time.Time { return now }
	_, _, err := c.Match(context.Background(), "americas", "X")
	if !errors.Is(err, ErrRateLimited) || RetryAfter(err) != 7*time.Second {
		t.Fatalf("429: %v (%s)", err, RetryAfter(err))
	}
	before := f.requests.Load()
	_, _, err = c.Match(context.Background(), "americas", "Y")
	if !errors.Is(err, ErrRateLimited) || f.requests.Load() != before || RetryAfter(err) != 7*time.Second {
		t.Fatalf("durante a espera: %v, pedidos %d", err, f.requests.Load()-before)
	}
	now = now.Add(7 * time.Second)
	if _, ok, err := c.Match(context.Background(), "americas", "Y"); err != nil || ok {
		t.Fatalf("depois da espera: %v, %v", ok, err)
	}
	if retryAfter("") != defaultRetryAfter || retryAfter("abc") != defaultRetryAfter || RetryAfter(errors.New("x")) != 0 {
		t.Fatal("Retry-After ausente")
	}
}

func TestLimiterJanelas(t *testing.T) {
	now := time.Date(2026, 12, 3, 12, 0, 0, 0, time.UTC)
	l := newLimiter([]Limit{{N: 2, Per: time.Second}, {N: 3, Per: time.Minute}})
	l.now = func() time.Time { return now }
	var slept []time.Duration
	l.sleep = func(_ context.Context, d time.Duration) error {
		slept = append(slept, d)
		now = now.Add(d)
		return nil
	}
	ctx := context.Background()
	for i := 0; i < 3; i++ {
		if err := l.wait(ctx); err != nil {
			t.Fatal(i, err)
		}
	}
	// O 3º esperou o segundo virar (vaga em até 2 s).
	if len(slept) != 1 || slept[0] != time.Second {
		t.Fatalf("esperas = %v", slept)
	}
	// O 4º só cabe daqui a quase um minuto: não espera, devolve o limite.
	err := l.wait(ctx)
	if !errors.Is(err, ErrRateLimited) || RetryAfter(err) < 50*time.Second {
		t.Fatalf("4º: %v", err)
	}
	if !strings.Contains(err.Error(), "espere") {
		t.Fatalf("mensagem: %v", err)
	}
}

func TestLimiterRespeitaOContexto(t *testing.T) {
	l := newLimiter([]Limit{{N: 1, Per: time.Second}})
	ctx, cancel := context.WithCancel(context.Background())
	l.wait(ctx)
	cancel()
	if err := l.wait(ctx); !errors.Is(err, context.Canceled) {
		t.Fatalf("cancelado: %v", err)
	}
}

func TestWithLimitsENew(t *testing.T) {
	c := New(testKey).WithLimits(Limit{N: 1, Per: time.Hour})
	c.lim.wait(context.Background())
	if _, _, err := c.Match(context.Background(), "americas", "X"); !errors.Is(err, ErrRateLimited) {
		t.Fatalf("limite próprio: %v", err)
	}
}
